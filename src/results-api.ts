import type { Hono } from "hono";
import { parseGrid, validYear } from "./results-input";
import type { Bindings } from "./worker";
import { standings,type Group,type Round,type Entry,type Cell } from "./scoring";
import { DEFAULT_FINISH_RULES,validateFinishRules } from "./finish-scoring";
import {emptyClassSpecs,validateClassSpecs,readClassSpecs,type RacingClass} from "./class-specs";
type App=Hono<{Bindings:Bindings;Variables:{email:string}}>;
const yearOK=validYear;
const labelOK=(v:unknown):v is string=>typeof v==="string"&&v.trim().length>0&&v.trim().length<=120;
const archivedSql="(s.year<CAST(strftime('%Y','now','-5 hours') AS INTEGER) OR EXISTS(SELECT 1 FROM season_classes h WHERE h.year=s.year AND h.historical=1))";
const groupSql="SELECT sc.year,sc.class_id,COALESCE(sc.display_name,c.name) AS name,sc.scores_counted,sc.published,sc.historical,CASE WHEN "+archivedSql+" THEN 1 ELSE 0 END AS archived,CASE WHEN "+archivedSql+" AND s.edits_unlocked=0 THEN 1 ELSE 0 END AS locked FROM season_classes sc JOIN classes c ON c.id=sc.class_id JOIN seasons s ON s.year=sc.year WHERE sc.scores_counted IS NOT NULL";
const hasResults=" AND EXISTS(SELECT 1 FROM season_entries e WHERE e.year=sc.year AND e.class_id=sc.class_id AND (e.published_total IS NOT NULL OR (e.published_total_raw IS NOT NULL AND trim(e.published_total_raw)!='') OR EXISTS(SELECT 1 FROM race_results rr WHERE rr.entry_id=e.id)))";
type DB=NonNullable<Bindings["DB"]>;
async function editStatus(db:DB,year:number){
 const row=await db.prepare("SELECT s.edits_unlocked,CASE WHEN "+archivedSql+" THEN 1 ELSE 0 END AS archived FROM seasons s WHERE s.year=?").bind(year).first<{edits_unlocked:number;archived:number}>();
 const archived=row?!!row.archived:year<Number(new Intl.DateTimeFormat("en",{year:"numeric",timeZone:"America/Detroit"}).format(new Date()));
 return {archived,locked:archived&&!row?.edits_unlocked};
}
export function registerResults(app:App){
  // Public class directory is independent of score publication; classes can be announced before racing begins.
  app.get("/api/classes",async c=>{
    const db=c.env.DB;
    if(!db)return c.json({error:"Database not configured"},503);
    const rows=await db.prepare("SELECT sc.year,sc.class_id,COALESCE(sc.display_name,c.name) AS name,sc.technical_specs FROM season_classes sc JOIN classes c ON c.id=sc.class_id WHERE sc.scores_counted IS NOT NULL ORDER BY sc.year DESC,name COLLATE NOCASE").all<Omit<RacingClass,"specs">&{technical_specs:string}>();
    return c.json(rows.results.map(({year,class_id,name,technical_specs}):RacingClass=>({year,class_id,name,specs:readClassSpecs(technical_specs)})));
  });
  app.get("/api/admin/scoring/:year/finish-points",async c=>{
    const year=Number(c.req.param("year")),db=c.env.DB;
    if(!yearOK(year))return c.json({error:"Invalid season"},400);
    if(!db)return c.json({error:"Database not configured"},503);
    const row=await db.prepare("SELECT base_points,entry_bonus FROM finish_scoring_rules WHERE year=?").bind(year).first<{base_points:string;entry_bonus:number}>();
    if(!row)return c.json(DEFAULT_FINISH_RULES);
    let rules=null;
    try{rules=validateFinishRules({basePoints:JSON.parse(row.base_points),entryBonus:row.entry_bonus})}catch{/* Invalid persisted rules must not silently calculate scores. */}
    if(!rules)return c.json({error:"Saved finishing points are invalid"},500);
    return c.json(rules);
  });
  app.put("/api/admin/scoring/:year/finish-points",async c=>{
    const year=Number(c.req.param("year")),rules=validateFinishRules(await c.req.json().catch(()=>null)),db=c.env.DB;
    if(!yearOK(year)||!rules)return c.json({error:"Enter whole nonnegative base points and an entry bonus from 0 to 1000"},400);
    if(!db)return c.json({error:"Database not configured"},503);
    if((await editStatus(db,year)).locked)return c.json({error:"Unlock this season before changing scoring"},409);
    await db.batch([db.prepare("INSERT OR IGNORE INTO seasons(year) VALUES(?)").bind(year),db.prepare("INSERT INTO finish_scoring_rules(year,base_points,entry_bonus) VALUES(?,?,?) ON CONFLICT(year) DO UPDATE SET base_points=excluded.base_points,entry_bonus=excluded.entry_bonus").bind(year,JSON.stringify(rules.basePoints),rules.entryBonus),db.prepare("INSERT INTO audit_log(actor,action,entity_id) VALUES(?,?,?)").bind(c.get("email"),"scoring.finish_rules",String(year))]);
    return c.json(rules);
  });
  app.get("/api/admin/seasons/:year/edit-lock",async c=>{
    const year=Number(c.req.param("year")),db=c.env.DB;
    if(!yearOK(year))return c.json({error:"Invalid season"},400);
    if(!db)return c.json({error:"Database not configured"},503);
    return c.json(await editStatus(db,year));
  });
  app.put("/api/admin/seasons/:year/edit-lock",async c=>{
    const year=Number(c.req.param("year")),x=await c.req.json().catch(()=>null),db=c.env.DB;
    if(!yearOK(year)||!x||typeof x.unlocked!=="boolean")return c.json({error:"Invalid season or lock setting"},400);
    if(!db)return c.json({error:"Database not configured"},503);
    if(!(await editStatus(db,year)).archived)return c.json({error:"This season is not archived"},409);
    await db.batch([db.prepare("INSERT INTO seasons(year,edits_unlocked) VALUES(?,?) ON CONFLICT(year) DO UPDATE SET edits_unlocked=excluded.edits_unlocked").bind(year,x.unlocked?1:0),db.prepare("INSERT INTO audit_log(actor,action,entity_id) VALUES(?,?,?)").bind(c.get("email"),x.unlocked?"season.unlock":"season.lock",String(year))]);
    return c.json(await editStatus(db,year));
  });
  for(const admin of [false,true]){
    const prefix=admin?"/api/admin/results":"/api/results";
    app.get(prefix,async c=>{
      const db=c.env.DB;if(!db)return c.json({error:"Database not configured"},503);
      const rows=await db.prepare(groupSql+(admin?"":" AND sc.published=1"+hasResults)+" ORDER BY sc.year DESC,name COLLATE NOCASE").all<Group>();
      return c.json(rows.results);
    });
    app.get(prefix+"/:year/:classId",async c=>{
      const year=Number(c.req.param("year")),classId=c.req.param("classId"),db=c.env.DB;
      if(!yearOK(year))return c.json({error:"Invalid year"},400);
      if(!classId)return c.json({error:"Class is required"},400);
      if(!db)return c.json({error:"Database not configured"},503);
      const group=await db.prepare(groupSql+" AND sc.year=? AND sc.class_id=?"+(admin?"":" AND sc.published=1")).bind(year,classId).first<Group>();
      if(!group)return c.json({error:"Results not found"},404);
      const [rounds,entries,cells]=await Promise.all([
        db.prepare("SELECT r.id,r.ordinal,CASE WHEN r.event_id IS NOT NULL AND sc.historical=0 THEN e.date ELSE r.label END AS label,r.event_id FROM scoring_rounds r JOIN season_classes sc ON sc.year=r.year AND sc.class_id=r.class_id LEFT JOIN events e ON e.id=r.event_id WHERE r.year=? AND r.class_id=? ORDER BY CASE WHEN sc.historical=0 THEN e.date END,r.ordinal").bind(year,classId).all<Round>(),
        db.prepare("SELECT e.id,e.driver_id,COALESCE(e.source_name,d.name) AS name,e.kart_number,e.source_row,CASE WHEN e.totals_recalculated=0 THEN e.published_total END AS published_total,CASE WHEN e.totals_recalculated=0 THEN e.published_total_raw END AS published_total_raw FROM season_entries e JOIN drivers d ON d.id=e.driver_id WHERE e.year=? AND e.class_id=?").bind(year,classId).all<Entry>(),
        db.prepare("SELECT s.round_id,s.entry_id,s.points,s.raw FROM race_results s JOIN scoring_rounds r ON r.id=s.round_id JOIN season_entries e ON e.id=s.entry_id AND e.year=r.year AND e.class_id=r.class_id WHERE r.year=? AND r.class_id=?").bind(year,classId).all<Cell>()
      ]);
      return c.json({group,rounds:rounds.results,entries:standings(entries.results,rounds.results,cells.results,group.scores_counted,!!group.historical)});
    });
  }
  app.post("/api/admin/results/classes",async c=>{
    const x=await c.req.json().catch(()=>null),db=c.env.DB;
    if(!x||!yearOK(x.year)||!labelOK(x.name))return c.json({error:"Enter a valid season and class name"},400);
    const specs=x.specs===undefined?emptyClassSpecs():validateClassSpecs(x.specs);
    if(!specs)return c.json({error:"Invalid class specifications"},400);
    if(!db)return c.json({error:"Database not configured"},503);
    if((await editStatus(db,x.year)).locked)return c.json({error:"Unlock this season before adding classes"},409);
    const name=x.name.trim().replace(/\s+/g," ");
    if(await db.prepare("SELECT sc.class_id FROM season_classes sc JOIN classes c ON c.id=sc.class_id WHERE sc.year=? AND lower(COALESCE(sc.display_name,c.name))=lower(?)").bind(x.year,name).first())return c.json({error:"Class already exists in this season"},409);
    const existing=await db.prepare("SELECT id FROM classes WHERE lower(name)=lower(?) ORDER BY id LIMIT 1").bind(name).first<{id:string}>();
    const used=existing&&await db.prepare("SELECT class_id FROM season_classes WHERE year=? AND class_id=?").bind(x.year,existing.id).first();
    if(used)return c.json({error:"This class already exists under another name in this season"},409);
    const id=existing?.id??crypto.randomUUID();
    const season=await db.prepare("SELECT scores_counted FROM seasons WHERE year=?").bind(x.year).first<{scores_counted:number|null}>();
    const previousRules=await db.prepare("SELECT DISTINCT scores_counted FROM season_classes WHERE year=? AND scores_counted IS NOT NULL").bind(x.year).all<{scores_counted:number}>();
    const defaultCount=season?.scores_counted??(previousRules.results.length===1?previousRules.results[0].scores_counted:0);
    await db.batch([db.prepare("INSERT OR IGNORE INTO seasons(year,scores_counted) VALUES(?,?)").bind(x.year,defaultCount),db.prepare("INSERT OR IGNORE INTO classes(id,name) VALUES(?,?)").bind(id,name),db.prepare("INSERT INTO season_classes(year,class_id,scores_counted,display_name,technical_specs) VALUES(?,?,?,?,?)").bind(x.year,id,defaultCount,name,JSON.stringify(specs)),db.prepare("INSERT INTO audit_log(actor,action,entity_id) VALUES(?,?,?)").bind(c.get("email"),"scoring.class.create",x.year+":"+id)]);
    return c.json({class_id:id},201);
  });
  app.put("/api/admin/classes/:year/:classId",async c=>{
    const year=Number(c.req.param("year")),id=c.req.param("classId"),x=await c.req.json().catch(()=>null),db=c.env.DB;
    if(!yearOK(year)||!x||!labelOK(x.name))return c.json({error:"Enter a valid class name"},400);
    const specs=x.specs===undefined?undefined:validateClassSpecs(x.specs);
    if(specs===null)return c.json({error:"Invalid class specifications"},400);
    if(!db)return c.json({error:"Database not configured"},503);
    const group=await db.prepare(groupSql+" AND sc.year=? AND sc.class_id=?").bind(year,id).first<Group>();
    if(!group)return c.json({error:"Class not found"},404);
    if(group.locked)return c.json({error:"Unlock this season before editing classes"},409);
    const name=x.name.trim().replace(/\s+/g," ");
    if(await db.prepare("SELECT sc.class_id FROM season_classes sc JOIN classes c ON c.id=sc.class_id WHERE sc.year=? AND sc.class_id<>? AND lower(COALESCE(sc.display_name,c.name))=lower(?)").bind(year,id,name).first())return c.json({error:"Class already exists in this season"},409);
    await db.batch([db.prepare("UPDATE season_classes SET display_name=?,technical_specs=COALESCE(?,technical_specs) WHERE year=? AND class_id=?").bind(name,specs===undefined?null:JSON.stringify(specs),year,id),db.prepare("INSERT INTO audit_log(actor,action,entity_id) VALUES(?,?,?)").bind(c.get("email"),"scoring.class.update",year+":"+id)]);
    return c.json({ok:true});
  });
  app.delete("/api/admin/classes/:year/:classId",async c=>{
    const year=Number(c.req.param("year")),id=c.req.param("classId"),db=c.env.DB;
    if(!yearOK(year))return c.json({error:"Invalid season"},400);
    if(!db)return c.json({error:"Database not configured"},503);
    const group=await db.prepare(groupSql+" AND sc.year=? AND sc.class_id=?").bind(year,id).first<Group>();
    if(!group)return c.json({error:"Class not found"},404);
    if(group.locked)return c.json({error:"Unlock this season before deleting classes"},409);
    if(await db.prepare("SELECT id FROM season_entries WHERE year=? AND class_id=? LIMIT 1").bind(year,id).first())return c.json({error:"Cannot delete a class with registered drivers or race results"},409);
    await db.batch([db.prepare("DELETE FROM scoring_rounds WHERE year=? AND class_id=?").bind(year,id),db.prepare("DELETE FROM season_classes WHERE year=? AND class_id=?").bind(year,id),db.prepare("INSERT INTO audit_log(actor,action,entity_id) VALUES(?,?,?)").bind(c.get("email"),"scoring.class.delete",year+":"+id)]);
    return c.json({ok:true});
  });
  app.get("/api/admin/scoring/:year",async c=>{
    const year=Number(c.req.param("year")),db=c.env.DB;
    if(!yearOK(year))return c.json({error:"Invalid season"},400);
    if(!db)return c.json({error:"Database not configured"},503);
    const season=await db.prepare("SELECT scores_counted FROM seasons WHERE year=?").bind(year).first<{scores_counted:number|null}>();
    const groups=await db.prepare(groupSql+" AND sc.year=? ORDER BY name").bind(year).all<Group>();
    const rules=[...new Set(groups.results.map(g=>g.scores_counted))];
    return c.json({count:rules.length===1?rules[0]:season?.scores_counted??0,mixed:rules.length>1,historical:groups.results.some(g=>!!g.historical),...(await editStatus(db,year)),groups:groups.results});
  });
  app.put("/api/admin/scoring/:year",async c=>{
    const year=Number(c.req.param("year")),x=await c.req.json().catch(()=>null),db=c.env.DB;
    if(!yearOK(year)||!x||!Number.isInteger(x.count)||x.count<0||x.count>100)return c.json({error:"Select all races or enter a number from 1 to 100"},400);
    if(!db)return c.json({error:"Database not configured"},503);
    if((await editStatus(db,year)).locked)return c.json({error:"Unlock this season before changing scoring"},409);
    await db.batch([db.prepare("INSERT INTO seasons(year,scores_counted) VALUES(?,?) ON CONFLICT(year) DO UPDATE SET scores_counted=excluded.scores_counted").bind(year,x.count),db.prepare("UPDATE season_entries SET totals_recalculated=1 WHERE year=? AND class_id IN (SELECT class_id FROM season_classes WHERE year=? AND historical=1 AND scores_counted<>?)").bind(year,year,x.count),db.prepare("UPDATE season_classes SET scores_counted=? WHERE year=? AND scores_counted IS NOT NULL").bind(x.count,year),db.prepare("INSERT INTO audit_log(actor,action,entity_id) VALUES(?,?,?)").bind(c.get("email"),"scoring.season.update",String(year))]);
    return c.json({ok:true});
  });
  app.put("/api/admin/results/:year/:classId/settings",async c=>{
    const year=Number(c.req.param("year")),id=c.req.param("classId"),x=await c.req.json().catch(()=>null),db=c.env.DB;
    if(!yearOK(year)||!x||!Number.isInteger(x.count)||x.count<0||x.count>100||typeof x.published!=="boolean")return c.json({error:"Invalid settings"},400);
    if(!db)return c.json({error:"Database not configured"},503);
    const group=await db.prepare(groupSql+" AND sc.year=? AND sc.class_id=?").bind(year,id).first<Group>();
    if(!group)return c.json({error:"Class not found"},404);
    if(group.scores_counted!==x.count)return c.json({error:"Change scoring on the Scoring tab"},409);
    await db.batch([db.prepare("UPDATE season_classes SET scores_counted=?,published=? WHERE year=? AND class_id=?").bind(x.count,x.published?1:0,year,id),db.prepare("INSERT INTO audit_log(actor,action,entity_id) VALUES(?,?,?)").bind(c.get("email"),"scoring.settings",year+":"+id)]);
    return c.json({ok:true});
  });
  app.get("/api/admin/drivers",async c=>{
    const db=c.env.DB;if(!db)return c.json({error:"Database not configured"},503);
    const rows=await db.prepare("SELECT d.id,d.name,COUNT(e.id) AS entries,MAX(e.year) AS last_year FROM drivers d LEFT JOIN season_entries e ON e.driver_id=d.id GROUP BY d.id ORDER BY d.name COLLATE NOCASE").all<{id:string;name:string;entries:number;last_year:number|null}>();
    const aliases=await db.prepare("SELECT driver_id,alias FROM driver_aliases ORDER BY alias").all<{driver_id:string;alias:string}>();
    return c.json(rows.results.map(d=>({...d,aliases:aliases.results.filter(a=>a.driver_id===d.id).map(a=>a.alias)})));
  });
  app.post("/api/admin/classes/copy",async c=>{
    const x=await c.req.json().catch(()=>null),db=c.env.DB;
    if(!x||!yearOK(x.year)||!yearOK(x.from)||x.from>=x.year)return c.json({error:"Select an earlier season"},400);
    if(!db)return c.json({error:"Database not configured"},503);
    if((await editStatus(db,x.year)).locked)return c.json({error:"Unlock this season before copying classes"},409);
    const source=await db.prepare(groupSql+" AND sc.year=?").bind(x.from).all<Group>();
    if(!source.results.length)return c.json({error:"No classes in the source season"},400);
    const target=await db.prepare(groupSql+" AND sc.year=?").bind(x.year).all<Group>();
    const season=await db.prepare("SELECT scores_counted FROM seasons WHERE year=?").bind(x.year).first<{scores_counted:number|null}>();
    const targetRules=[...new Set(target.results.map(g=>g.scores_counted))];
    const sourceRules=[...new Set(source.results.map(g=>g.scores_counted))];
    const count=season?.scores_counted??(targetRules.length===1?targetRules[0]:sourceRules.length===1?sourceRules[0]:0);
    const nameKey=(name:string)=>name.trim().toLowerCase();
    const existingIds=new Set(target.results.map(g=>g.class_id)),existingNames=new Set(target.results.map(g=>nameKey(g.name)));
    const missing=source.results.filter(g=>!existingIds.has(g.class_id)&&!existingNames.has(nameKey(g.name)));
    if(!missing.length)return c.json({ok:true,copied:0});
    const stmts=[db.prepare("INSERT OR IGNORE INTO seasons(year,scores_counted) VALUES(?,?)").bind(x.year,count)];
    for(const g of missing)stmts.push(db.prepare("INSERT OR IGNORE INTO season_classes(year,class_id,scores_counted,display_name,technical_specs) SELECT ?,?,?,?,technical_specs FROM season_classes WHERE year=? AND class_id=? AND NOT EXISTS(SELECT 1 FROM season_classes sc JOIN classes c ON c.id=sc.class_id WHERE sc.year=? AND lower(trim(COALESCE(sc.display_name,c.name)))=lower(trim(?)))").bind(x.year,g.class_id,count,g.name,x.from,g.class_id,x.year,g.name));
    stmts.push(db.prepare("INSERT INTO audit_log(actor,action,entity_id) VALUES(?,?,?)").bind(c.get("email"),"scoring.classes.copy",x.from+":"+x.year));
    await db.batch(stmts);
    return c.json({ok:true,copied:missing.length});
  });
  app.post("/api/admin/results/start-season",async c=>{
    const x=await c.req.json().catch(()=>null),db=c.env.DB;
    if(!x||!yearOK(x.year)||!yearOK(x.from)||x.year<=x.from||typeof x.copy_drivers!=="boolean")return c.json({error:"Invalid season"},400);
    if(!db)return c.json({error:"Database not configured"},503);
    if((await editStatus(db,x.year)).locked)return c.json({error:"Unlock this season before copying classes"},409);
    if(await db.prepare("SELECT class_id FROM season_classes WHERE year=? LIMIT 1").bind(x.year).first())return c.json({error:"Season already started"},409);
    if(!await db.prepare("SELECT class_id FROM season_classes WHERE year=? AND scores_counted IS NOT NULL LIMIT 1").bind(x.from).first())return c.json({error:"No classes in previous season"},400);
    const stmts=[db.prepare("INSERT OR IGNORE INTO seasons(year) VALUES(?)").bind(x.year),db.prepare("INSERT INTO season_classes(year,class_id,scores_counted,display_name,technical_specs) SELECT ?,class_id,COALESCE((SELECT scores_counted FROM seasons WHERE year=?),scores_counted),display_name,technical_specs FROM season_classes WHERE year=? AND scores_counted IS NOT NULL").bind(x.year,x.year,x.from)];
    if(x.copy_drivers)stmts.push(db.prepare("INSERT INTO season_entries(id,year,class_id,driver_id,kart_number) SELECT lower(hex(randomblob(16))),?,e.class_id,e.driver_id,e.kart_number FROM season_entries e JOIN season_classes sc ON sc.year=e.year AND sc.class_id=e.class_id WHERE e.year=? AND sc.scores_counted IS NOT NULL").bind(x.year,x.from));
    stmts.push(db.prepare("INSERT INTO audit_log(actor,action,entity_id) VALUES(?,?,?)").bind(c.get("email"),"scoring.season.start",String(x.year)));
    await db.batch(stmts);return c.json({ok:true});
  });
  app.post("/api/admin/results/:year/:classId/entries",async c=>{
    const year=Number(c.req.param("year")),id=c.req.param("classId"),x=await c.req.json().catch(()=>null),db=c.env.DB;
    if(!yearOK(year)||!x||typeof x.kart_number!=="string"||x.kart_number.trim().length>30)return c.json({error:"Invalid driver or kart number"},400);
    if(!db)return c.json({error:"Database not configured"},503);
    const group=await db.prepare(groupSql+" AND sc.year=? AND sc.class_id=?").bind(year,id).first<Group>();
    if(!group)return c.json({error:"Class not found"},404);
    if(group.locked)return c.json({error:"Unlock this season before editing results"},409);
    const eid=crypto.randomUUID();let driverId:string,driverName:string;
    const stmts:ReturnType<typeof db.prepare>[]=[];
    if(typeof x.driver_id==="string"&&x.driver_id){
      const driver=await db.prepare("SELECT id,name FROM drivers WHERE id=?").bind(x.driver_id).first<{id:string;name:string}>();
      if(!driver)return c.json({error:"Driver not found"},404);
      driverId=driver.id;driverName=driver.name;
    }else{
      if(!labelOK(x.name))return c.json({error:"Enter a driver name"},400);
      const name=x.name.trim().replace(/\s+/g," ");
      const duplicate=await db.prepare("SELECT id FROM drivers WHERE lower(name)=lower(?) UNION SELECT driver_id FROM driver_aliases WHERE lower(alias)=lower(?) LIMIT 1").bind(name,name).first();
      if(duplicate&&x.confirm_duplicate!==true)return c.json({error:"A driver with this name already exists. Select the existing driver or confirm this is a different person."},409);
      driverId=crypto.randomUUID();driverName=name;stmts.push(db.prepare("INSERT INTO drivers(id,name) VALUES(?,?)").bind(driverId,name));
    }
    if(await db.prepare("SELECT id FROM season_entries WHERE year=? AND class_id=? AND driver_id=?").bind(year,id,driverId).first())return c.json({error:"This driver is already in the class"},409);
    stmts.push(db.prepare("INSERT INTO season_entries(id,year,class_id,driver_id,kart_number) VALUES(?,?,?,?,?)").bind(eid,year,id,driverId,x.kart_number.trim()),db.prepare("INSERT INTO audit_log(actor,action,entity_id) VALUES(?,?,?)").bind(c.get("email"),"scoring.entry.create",eid));
    await db.batch(stmts);return c.json({id:eid,driver_id:driverId,name:driverName,kart_number:x.kart_number.trim()},201);
  });
  app.put("/api/admin/results/:year/:classId/entries/:entryId/kart",async c=>{
    const year=Number(c.req.param("year")),id=c.req.param("classId"),entry=c.req.param("entryId"),x=await c.req.json().catch(()=>null),db=c.env.DB;
    if(!yearOK(year)||!x||typeof x.kart_number!=="string"||x.kart_number.trim().length>30)return c.json({error:"Invalid kart number"},400);
    if(!db)return c.json({error:"Database not configured"},503);
    if((await editStatus(db,year)).locked)return c.json({error:"Unlock this season before editing kart numbers"},409);
    const match=await db.prepare("SELECT e.id FROM season_entries e JOIN season_classes sc ON sc.year=e.year AND sc.class_id=e.class_id WHERE e.id=? AND e.year=? AND e.class_id=?").bind(entry,year,id).first();
    if(!match)return c.json({error:"Editable entry not found"},404);
    await db.batch([db.prepare("UPDATE season_entries SET kart_number=? WHERE id=?").bind(x.kart_number.trim(),entry),db.prepare("INSERT INTO audit_log(actor,action,entity_id) VALUES(?,?,?)").bind(c.get("email"),"scoring.entry.kart",entry)]);
    return c.json({ok:true});
  });
  app.put("/api/admin/results/:year/:classId/grid",async c=>{
    const year=Number(c.req.param("year")),id=c.req.param("classId"),x=parseGrid(await c.req.json().catch(()=>null)),db=c.env.DB;
    if(!yearOK(year)||!x)return c.json({error:"Invalid scores. Enter whole nonnegative points or a status such as DNF, DNS or DQ."},400);
    if(!db)return c.json({error:"Database not configured"},503);
    const group=await db.prepare(groupSql+" AND sc.year=? AND sc.class_id=?").bind(year,id).first<Group>();
    if(!group)return c.json({error:"Class not found"},404);
    if(group.historical)return c.json({error:"Historical records are read-only"},409);
    if(group.historical)return c.json({error:"Edit imported results using their original round columns"},409);
    const roster=await db.prepare("SELECT id FROM season_entries WHERE year=? AND class_id=?").bind(year,id).all<{id:string}>();
    const ids=new Set(roster.results.map(e=>e.id));
    if(x.changes.some(change=>!ids.has(change.entry_id)))return c.json({error:"A driver is not registered in this class"},400);
    const events=await db.prepare("SELECT id,date FROM events WHERE substr(date,1,4)=? AND type='points' AND status='scheduled'").bind(String(year)).all<{id:string;date:string}>();
    const dates=new Map(events.results.map(e=>[e.id,e.date]));
    if(x.changes.some(change=>!dates.has(change.event_id)))return c.json({error:"Select a scheduled points race in this season"},400);
    const rounds=await db.prepare("SELECT id,event_id FROM scoring_rounds WHERE year=? AND class_id=? AND event_id IS NOT NULL").bind(year,id).all<{id:string;event_id:string}>();
    const byEvent=new Map(rounds.results.map(r=>[r.event_id,r.id]));
    const stmts:ReturnType<typeof db.prepare>[]=[];
    for(const event of new Set(x.changes.filter(v=>v.score!==null).map(v=>v.event_id))){
      if(byEvent.has(event))continue;
      const rid="event:"+event+":"+id;
      byEvent.set(event,rid);
      stmts.push(db.prepare("INSERT OR IGNORE INTO scoring_rounds(id,year,class_id,ordinal,label,event_id) SELECT ?,?,?,COALESCE(MAX(ordinal),0)+1,?,? FROM scoring_rounds WHERE year=? AND class_id=?").bind(rid,year,id,dates.get(event)!,event,year,id));
    }
    for(const change of x.changes){
      const rid=byEvent.get(change.event_id);if(!rid)continue;
      stmts.push(change.score?db.prepare("INSERT INTO race_results(round_id,entry_id,points,raw) VALUES(?,?,?,?) ON CONFLICT(round_id,entry_id) DO UPDATE SET points=excluded.points,raw=excluded.raw").bind(rid,change.entry_id,change.score.points,change.score.raw):db.prepare("DELETE FROM race_results WHERE round_id=? AND entry_id=?").bind(rid,change.entry_id));
    }
    stmts.push(db.prepare("UPDATE season_classes SET published=1 WHERE year=? AND class_id=? AND EXISTS(SELECT 1 FROM scoring_rounds r JOIN race_results rr ON rr.round_id=r.id WHERE r.year=? AND r.class_id=?)").bind(year,id,year,id),db.prepare("INSERT INTO audit_log(actor,action,entity_id) VALUES(?,?,?)").bind(c.get("email"),"scoring.grid.publish",year+":"+id));
    await db.batch(stmts);return c.json({ok:true});
  });
  app.put("/api/admin/results/:year/:classId/historical-grid",async c=>{
    const year=Number(c.req.param("year")),id=c.req.param("classId"),x=parseGrid(await c.req.json().catch(()=>null),"round_id"),db=c.env.DB;
    if(!yearOK(year)||!x)return c.json({error:"Enter whole nonnegative points, a blank, or DNF, DNS, DQ or DSQ"},400);
    if(!db)return c.json({error:"Database not configured"},503);
    const group=await db.prepare(groupSql+" AND sc.year=? AND sc.class_id=?").bind(year,id).first<Group>();
    if(!group)return c.json({error:"Class not found"},404);
    if(!group.historical||group.locked)return c.json({error:"Unlock the historical season before editing its rounds"},409);
    const roster=await db.prepare("SELECT id FROM season_entries WHERE year=? AND class_id=?").bind(year,id).all<{id:string}>();
    const rounds=await db.prepare("SELECT id FROM scoring_rounds WHERE year=? AND class_id=?").bind(year,id).all<{id:string}>();
    const entries=new Set(roster.results.map(e=>e.id)),roundIds=new Set(rounds.results.map(r=>r.id));
    if(x.changes.some(v=>!entries.has(v.entry_id)||!roundIds.has(v.event_id)))return c.json({error:"Every score must belong to this season and class"},400);
    const stmts:ReturnType<typeof db.prepare>[]=[];
    for(const v of x.changes){
      stmts.push(v.score?db.prepare("INSERT INTO race_results(round_id,entry_id,points,raw) VALUES(?,?,?,?) ON CONFLICT(round_id,entry_id) DO UPDATE SET points=excluded.points,raw=excluded.raw").bind(v.event_id,v.entry_id,v.score.points,v.score.raw):db.prepare("DELETE FROM race_results WHERE round_id=? AND entry_id=?").bind(v.event_id,v.entry_id));
    }
    // Keep the imported totals in storage; only edited rows switch to derived totals.
    for(const eid of new Set(x.changes.map(v=>v.entry_id)))stmts.push(db.prepare("UPDATE season_entries SET totals_recalculated=1 WHERE id=?").bind(eid));
    stmts.push(db.prepare("INSERT INTO audit_log(actor,action,entity_id) VALUES(?,?,?)").bind(c.get("email"),"scoring.historical.correct",year+":"+id));
    await db.batch(stmts);
    return c.json({ok:true});
  });
  app.post("/api/admin/drivers/merge",async c=>{
    const db=c.env.DB,x=await c.req.json().catch(()=>null);
    if(!x||typeof x.from!=="string"||typeof x.to!=="string"||x.from===x.to)return c.json({error:"Select two different drivers"},400);
    if(!db)return c.json({error:"Database not configured"},503);
    const from=await db.prepare("SELECT id,name FROM drivers WHERE id=?").bind(x.from).first<{id:string;name:string}>();
    const to=await db.prepare("SELECT id FROM drivers WHERE id=?").bind(x.to).first();
    if(!from||!to)return c.json({error:"Driver not found"},404);
    if(await db.prepare("SELECT a.id FROM season_entries a JOIN season_entries b ON a.year=b.year AND a.class_id=b.class_id WHERE a.driver_id=? AND b.driver_id=? LIMIT 1").bind(x.from,x.to).first())return c.json({error:"Both drivers have entries in the same season and class. Resolve these manually before merging."},409);
    await db.batch([db.prepare("INSERT OR IGNORE INTO driver_aliases(driver_id,alias) VALUES(?,?)").bind(x.to,from.name),db.prepare("INSERT OR IGNORE INTO driver_aliases(driver_id,alias) SELECT ?,alias FROM driver_aliases WHERE driver_id=?").bind(x.to,x.from),db.prepare("UPDATE season_entries SET source_name=CASE WHEN source_row IS NOT NULL THEN COALESCE(source_name,?) ELSE source_name END,driver_id=? WHERE driver_id=?").bind(from.name,x.to,x.from),db.prepare("DELETE FROM driver_aliases WHERE driver_id=?").bind(x.from),db.prepare("DELETE FROM drivers WHERE id=?").bind(x.from),db.prepare("INSERT INTO audit_log(actor,action,entity_id) VALUES(?,?,?)").bind(c.get("email"),"driver.merge",x.from+":"+x.to)]);
    return c.json({ok:true});
  });
}
