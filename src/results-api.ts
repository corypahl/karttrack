import type { Hono } from "hono";
import type { Bindings } from "./worker";
import { standings,parseScore,type Group,type Round,type Entry,type Cell } from "./scoring";
type App=Hono<{Bindings:Bindings;Variables:{email:string}}>;
const yearOK=(v:unknown):v is number=>typeof v==="number"&&Number.isInteger(v)&&v>=2000&&v<=2099;
const labelOK=(v:unknown):v is string=>typeof v==="string"&&v.trim().length>0&&v.trim().length<=120;
const groupSql="SELECT sc.year,sc.class_id,c.name,sc.scores_counted,sc.published,sc.historical FROM season_classes sc JOIN classes c ON c.id=sc.class_id WHERE sc.scores_counted IS NOT NULL";
export function registerResults(app:App){
  for(const admin of [false,true]){
    const prefix=admin?"/api/admin/results":"/api/results";
    app.get(prefix,async c=>{
      const db=c.env.DB;if(!db)return c.json({error:"Database not configured"},503);
      const rows=await db.prepare(groupSql+(admin?"":" AND sc.published=1")+" ORDER BY sc.year DESC,c.name").all<Group>();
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
        db.prepare("SELECT id,ordinal,label FROM scoring_rounds WHERE year=? AND class_id=? ORDER BY ordinal").bind(year,classId).all<Round>(),
        db.prepare("SELECT e.id,d.name,e.kart_number,e.source_row,e.published_total,e.published_total_raw FROM season_entries e JOIN drivers d ON d.id=e.driver_id WHERE e.year=? AND e.class_id=?").bind(year,classId).all<Entry>(),
        db.prepare("SELECT s.round_id,s.entry_id,s.points,s.raw FROM scoring_cells s JOIN scoring_rounds r ON r.id=s.round_id JOIN season_entries e ON e.id=s.entry_id AND e.year=r.year AND e.class_id=r.class_id WHERE r.year=? AND r.class_id=?").bind(year,classId).all<Cell>()
      ]);
      return c.json({group,rounds:rounds.results,entries:standings(entries.results,rounds.results,cells.results,group.scores_counted,!!group.historical)});
    });
  }
  app.post("/api/admin/results/classes",async c=>{
    const x=await c.req.json().catch(()=>null),db=c.env.DB;
    if(!x||!yearOK(x.year)||!labelOK(x.name)||!Number.isInteger(x.count)||x.count<1||x.count>100)return c.json({error:"Invalid season or class"},400);
    if(!db)return c.json({error:"Database not configured"},503);
    const existing=await db.prepare("SELECT id FROM classes WHERE name=?").bind(x.name.trim()).first<{id:string}>();
    const id=existing?.id??crypto.randomUUID();
    if(await db.prepare("SELECT class_id FROM season_classes WHERE year=? AND class_id=?").bind(x.year,id).first())return c.json({error:"Class already exists"},409);
    await db.batch([db.prepare("INSERT OR IGNORE INTO seasons(year) VALUES(?)").bind(x.year),db.prepare("INSERT OR IGNORE INTO classes(id,name) VALUES(?,?)").bind(id,x.name.trim()),db.prepare("INSERT INTO season_classes(year,class_id,scores_counted) VALUES(?,?,?)").bind(x.year,id,x.count),db.prepare("INSERT INTO audit_log(actor,action,entity_id) VALUES(?,?,?)").bind(c.get("email"),"scoring.class.create",x.year+":"+id)]);
    return c.json({class_id:id},201);
  });
  app.put("/api/admin/results/:year/:classId/settings",async c=>{
    const year=Number(c.req.param("year")),id=c.req.param("classId"),x=await c.req.json().catch(()=>null),db=c.env.DB;
    if(!yearOK(year)||!x||!Number.isInteger(x.count)||x.count<1||x.count>100||typeof x.published!=="boolean")return c.json({error:"Invalid settings"},400);
    if(!db)return c.json({error:"Database not configured"},503);
    const group=await db.prepare(groupSql+" AND sc.year=? AND sc.class_id=?").bind(year,id).first<Group>();
    if(!group)return c.json({error:"Class not found"},404);
    if(group.historical&&group.scores_counted!==x.count)return c.json({error:"Historical scoring rules are locked"},409);
    await db.batch([db.prepare("UPDATE season_classes SET scores_counted=?,published=? WHERE year=? AND class_id=?").bind(x.count,x.published?1:0,year,id),db.prepare("INSERT INTO audit_log(actor,action,entity_id) VALUES(?,?,?)").bind(c.get("email"),"scoring.settings",year+":"+id)]);
    return c.json({ok:true});
  });
  app.post("/api/admin/results/:year/:classId/:kind",async c=>{
    const year=Number(c.req.param("year")),id=c.req.param("classId"),kind=c.req.param("kind"),x=await c.req.json().catch(()=>null),db=c.env.DB;
    if(!yearOK(year)||!x||!["entries","rounds"].includes(kind))return c.json({error:"Invalid request"},400);
    if(!db)return c.json({error:"Database not configured"},503);
    const group=await db.prepare(groupSql+" AND sc.year=? AND sc.class_id=?").bind(year,id).first<Group>();
    if(!group)return c.json({error:"Class not found"},404);
    if(group.historical)return c.json({error:"Historical records are read-only"},409);
    const key=crypto.randomUUID(),audit=db.prepare("INSERT INTO audit_log(actor,action,entity_id) VALUES(?,?,?)").bind(c.get("email"),"scoring."+kind+".create",key);
    if(kind==="entries"){
      if(!labelOK(x.name)||typeof x.kart_number!=="string"||x.kart_number.trim().length>30)return c.json({error:"Invalid driver"},400);
      await db.batch([db.prepare("INSERT INTO drivers(id,name) VALUES(?,?)").bind(key,x.name.trim()),db.prepare("INSERT INTO season_entries(id,year,class_id,driver_id,kart_number) VALUES(?,?,?,?,?)").bind(key,year,id,key,x.kart_number.trim()),audit]);
    }else{
      if(!labelOK(x.label)||!Number.isInteger(x.ordinal)||x.ordinal<1||x.ordinal>100)return c.json({error:"Invalid round"},400);
      if(await db.prepare("SELECT id FROM scoring_rounds WHERE year=? AND class_id=? AND ordinal=?").bind(year,id,x.ordinal).first())return c.json({error:"Round already exists"},409);
      await db.batch([db.prepare("INSERT INTO scoring_rounds(id,year,class_id,ordinal,label) VALUES(?,?,?,?,?)").bind(key,year,id,x.ordinal,x.label.trim()),audit]);
    }
    return c.json({id:key},201);
  });
  app.put("/api/admin/results/:year/:classId/score",async c=>{
    const year=Number(c.req.param("year")),id=c.req.param("classId"),x=await c.req.json().catch(()=>null),db=c.env.DB;
    if(!yearOK(year)||!x||typeof x.round_id!=="string"||typeof x.entry_id!=="string")return c.json({error:"Invalid request"},400);
    const score=x.value===null?null:parseScore(x.value);
    if(x.value!==null&&!score)return c.json({error:"Invalid score"},400);
    if(!db)return c.json({error:"Database not configured"},503);
    const group=await db.prepare(groupSql+" AND sc.year=? AND sc.class_id=?").bind(year,id).first<Group>();
    if(!group)return c.json({error:"Class not found"},404);
    if(group.historical)return c.json({error:"Historical records are read-only"},409);
    const valid=await db.prepare("SELECT r.id FROM scoring_rounds r JOIN season_entries e ON e.year=r.year AND e.class_id=r.class_id WHERE r.id=? AND e.id=? AND r.year=? AND r.class_id=?").bind(x.round_id,x.entry_id,year,id).first();
    if(!valid)return c.json({error:"Invalid round or entry"},400);
    const stmt=score?db.prepare("INSERT INTO scoring_cells(round_id,entry_id,points,raw) VALUES(?,?,?,?) ON CONFLICT(round_id,entry_id) DO UPDATE SET points=excluded.points,raw=excluded.raw").bind(x.round_id,x.entry_id,score.points,score.raw):db.prepare("DELETE FROM scoring_cells WHERE round_id=? AND entry_id=?").bind(x.round_id,x.entry_id);
    await db.batch([stmt,db.prepare("INSERT INTO audit_log(actor,action,entity_id) VALUES(?,?,?)").bind(c.get("email"),"scoring.score.update",x.round_id+":"+x.entry_id)]);
    return c.json({ok:true});
  });
}
