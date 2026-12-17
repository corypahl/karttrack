import { Hono } from "hono";
import {facebookPageUrl,type FacebookConfig} from "./facebook";
import {readFacebook,syncFacebook,facebookStatus} from "./facebook-cache";
import { registerGallery, type MediaBucket } from "./gallery-api";
import { registerResults } from "./results-api";
import { authenticate, type AccessConfig } from "./auth";
import { validateEvent, type RaceEvent } from "./domain";
type Statement = { bind(...values: (string | number | null)[]): Statement; all<T>(): Promise<{ results: T[] }>; run(): Promise<unknown>; first<T>(): Promise<T | null> };
export type Bindings = AccessConfig & FacebookConfig & { APP_TIMEZONE: string; MEDIA?: MediaBucket; DB?: { prepare(sql: string): Statement; batch(statements: Statement[]): Promise<unknown> }; ASSETS?: { fetch(request: Request): Promise<Response> } };
const app = new Hono<{ Bindings: Bindings; Variables: { email: string } }>();
app.get("/api/health", c => c.json({ status: "ok", timezone: c.env.APP_TIMEZONE }));
app.use("/api/admin/*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  const email = await authenticate(c.req.raw, c.env);
  if (!email) return c.json({ error: "Access denied" }, 403);
  if (!["GET","HEAD"].includes(c.req.method) && c.req.header("Origin") !== new URL(c.req.url).origin) return c.json({ error: "Invalid origin" }, 403);
  c.set("email", email);
  await next();
});
app.get("/api/admin/session", c => c.json({ email: c.get("email") }));
app.get("/api/events", async c => {
  const year = c.req.query("year");
  if (!year || !/^20\d{2}$/.test(year)) return c.json({ error: "A valid year is required" }, 400);
  if (!c.env.DB) return c.json({ error: "Database not configured" }, 503);
  const rows = await c.env.DB.prepare("SELECT id,date,title,type,start_time,end_time,notes,status,points_multiplier FROM events WHERE date >= ? AND date < ? ORDER BY date,start_time,title").bind(year+"-01-01",String(Number(year)+1)+"-01-01").all<RaceEvent>();
  return c.json(rows.results);
});
app.get("/api/seasons", async c => {
  if (!c.env.DB) return c.json({error:"Database not configured"},503);
  const rows = await c.env.DB.prepare("SELECT year FROM seasons UNION SELECT DISTINCT CAST(substr(date,1,4) AS INTEGER) AS year FROM events ORDER BY year DESC").all<{year:number}>();
  return c.json(rows.results.map(r=>r.year));
});
app.post("/api/admin/events", async c => {
  const data = validateEvent(await c.req.json().catch(()=>null));
  if (!data) return c.json({error:"Invalid event"},400);
  const db = c.env.DB;
  if (!db) return c.json({error:"Database not configured"},503);
  const id = crypto.randomUUID();
  await db.batch([db.prepare("INSERT INTO events(id,date,title,type,start_time,end_time,notes,status,points_multiplier) VALUES(?,?,?,?,?,?,?,?,?)").bind(id,data.date,data.title,data.type,data.start_time,data.end_time,data.notes,data.status,data.points_multiplier),db.prepare("INSERT INTO audit_log(actor,action,entity_id) VALUES(?,?,?)").bind(c.get("email"),"event.create",id)]);
  return c.json({id,...data},201);
});
app.put("/api/admin/events/:id", async c => {
  const data = validateEvent(await c.req.json().catch(()=>null));
  if (!data) return c.json({error:"Invalid event"},400);
  const db = c.env.DB, id = c.req.param("id");
  if (!db) return c.json({error:"Database not configured"},503);
  const existing = await db.prepare("SELECT id,date FROM events WHERE id=?").bind(id).first<{id:string;date:string}>();
  if (!existing) return c.json({error:"Event not found"},404);
  if((data.type!=="points"||data.status!=="scheduled"||data.date.slice(0,4)!==existing.date.slice(0,4))&&await db.prepare("SELECT id FROM scoring_rounds WHERE event_id=?").bind(id).first())return c.json({error:"This race already has results. Its season, type and status cannot be changed."},409);
  await db.batch([db.prepare("UPDATE events SET date=?,title=?,type=?,start_time=?,end_time=?,notes=?,status=?,points_multiplier=? WHERE id=?").bind(data.date,data.title,data.type,data.start_time,data.end_time,data.notes,data.status,data.points_multiplier,id),db.prepare("INSERT INTO audit_log(actor,action,entity_id) VALUES(?,?,?)").bind(c.get("email"),"event.update",id)]);
  return c.json({id,...data});
});
app.delete("/api/admin/events/:id", async c=>{
  const db=c.env.DB,id=c.req.param("id");
  if(!db)return c.json({error:"Database not configured"},503);
  if(!await db.prepare("SELECT id FROM events WHERE id=?").bind(id).first())return c.json({error:"Event not found"},404);
  if(await db.prepare("SELECT id FROM scoring_rounds WHERE event_id=? UNION ALL SELECT event_id FROM legacy_event_results WHERE event_id=? LIMIT 1").bind(id,id).first())return c.json({error:"Cannot delete a race with recorded results"},409);
  await db.batch([db.prepare("DELETE FROM events WHERE id=?").bind(id),db.prepare("INSERT INTO audit_log(actor,action,entity_id) VALUES(?,?,?)").bind(c.get("email"),"event.delete",id)]);
  return c.json({ok:true});
});
app.get("/api/facebook",async c=>{
 c.header("Cache-Control","no-store");
 const pageUrl=facebookPageUrl(c.env);
 try{return c.json({...await readFacebook(c.env),pageUrl})}catch{return c.json({posts:[],lastUpdated:null,stale:false,pageUrl})}
});
app.get("/api/admin/facebook/status",async c=>c.json(await facebookStatus(c.env)));
registerResults(app);
registerGallery(app);
const adminPage = async (request: Request, env: Bindings) => {
  if (!await authenticate(request, env)) return new Response("Access denied", {status:403,headers:{"Cache-Control":"no-store"}});
  if (!env.ASSETS) return new Response("Assets unavailable",{status:503});
  const asset = await env.ASSETS.fetch(new Request(new URL("/",request.url),request));
  const headers = new Headers(asset.headers); headers.set("Cache-Control","no-store");
  return new Response(asset.body,{status:asset.status,headers});
};
app.get("/admin", c=>adminPage(c.req.raw,c.env));
app.get("/admin/*", c=>adminPage(c.req.raw,c.env));
app.notFound(c=>c.json({error:"Not found"},404));
export default Object.assign(app,{scheduled:async (_controller:unknown,env:Bindings)=>{await syncFacebook(env)}});
