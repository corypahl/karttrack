import type { Hono } from "hono";
import type { Bindings } from "./worker";

export type MediaBucket = {
  put(key: string, value: ArrayBuffer): Promise<unknown>;
  get(key: string): Promise<{body: ReadableStream<Uint8Array>} | null>;
  delete(keys: string | string[]): Promise<void>;
};
type App = Hono<{Bindings: Bindings; Variables: {email: string}}>;
export type Album = {id:string; title:string; date:string; description:string; published:number; cover_photo_id:string|null; photo_count:number};
export type AlbumPhoto = {id:string; album_id:string; caption:string; position:number};
const variants = ["original","display","thumb"] as const;
const key = (id:string, variant:string) => "photos/"+id+"/"+variant;
const keys = (id:string) => variants.map(v=>key(id,v));
const albumSelect = "SELECT a.id,a.title,a.date,a.description,a.published,COALESCE((SELECT p.id FROM album_photos p WHERE p.album_id=a.id AND p.id=a.cover_photo_id),(SELECT p.id FROM album_photos p WHERE p.album_id=a.id ORDER BY p.position,p.id LIMIT 1)) AS cover_photo_id,(SELECT COUNT(*) FROM album_photos p WHERE p.album_id=a.id) AS photo_count FROM photo_albums a";
const audit = (db:NonNullable<Bindings["DB"]>,email:string,action:string,id:string) => db.prepare("INSERT INTO audit_log(actor,action,entity_id) VALUES(?,?,?)").bind(email,action,id);
export function validateAlbum(value:unknown) {
  if (!value || typeof value!=="object") return null;
  const v=value as Record<string,unknown>;
  if(typeof v.title!=="string" || !v.title.trim() || v.title.trim().length>120 || typeof v.date!=="string" || !/^\d{4}-\d{2}-\d{2}$/.test(v.date) || typeof v.description!=="string" || v.description.length>2000 || typeof v.published!=="boolean") return null;
  const date=new Date(v.date+"T00:00:00Z");
  if(!Number.isFinite(date.getTime()) || date.toISOString().slice(0,10)!==v.date) return null;
  return {title:v.title.trim(),date:v.date,description:v.description.trim(),published:v.published?1:0};
}
export function imageType(buffer:ArrayBuffer): string|null {
  const b=new Uint8Array(buffer);
  if(b.length>=4 && b[0]===255 && b[1]===216 && b[2]===255) return "image/jpeg";
  if(b.length>=8 && [137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v)) return "image/png";
  if(b.length>=12 && String.fromCharCode(...b.slice(0,4))==="RIFF" && String.fromCharCode(...b.slice(8,12))==="WEBP") return "image/webp";
  return null;
}
async function cleanup(bucket:MediaBucket,ids:string[]) {
  for(const id of ids) {
    try { await bucket.delete(keys(id)); } catch { console.warn("KartTrack photo object cleanup failed"); }
  }
}
export function registerGallery(app:App) {
  for(const admin of [false,true]) {
    const prefix=admin?"/api/admin/gallery":"/api/gallery";
    app.get(prefix+"/albums",async c=>{
      const db=c.env.DB;
      if(!db) return c.json({error:"Database not configured"},503);
      const rows=await db.prepare(albumSelect+(admin?"":" WHERE a.published=1")+" ORDER BY a.date DESC,a.id").all<Album>();
      return c.json(rows.results);
    });
    app.get(prefix+"/albums/:id",async c=>{
      const db=c.env.DB;
      if(!db) return c.json({error:"Database not configured"},503);
      const album=await db.prepare(albumSelect+" WHERE a.id=?"+(admin?"":" AND a.published=1")).bind(c.req.param("id")??"").first<Album>();
      if(!album) return c.json({error:"Album not found"},404);
      const photos=await db.prepare("SELECT id,album_id,caption,position FROM album_photos WHERE album_id=? ORDER BY position,id").bind(album.id).all<AlbumPhoto>();
      return c.json({album,photos:photos.results});
    });
    app.get(prefix+"/photos/:id/:variant",async c=>{
      const db=c.env.DB,bucket=c.env.MEDIA,variant=c.req.param("variant");
      if(!db||!bucket) return c.json({error:"Gallery storage not configured"},503);
      if(variant!=="thumb"&&variant!=="display"&&!(admin&&variant==="original")) return c.json({error:"Not found"},404);
      const photo=await db.prepare("SELECT p.id,p.original_type FROM album_photos p JOIN photo_albums a ON a.id=p.album_id WHERE p.id=?"+(admin?"":" AND a.published=1")).bind(c.req.param("id")??"").first<{id:string;original_type:string}>();
      if(!photo) return c.json({error:"Not found"},404);
      const object=await bucket.get(key(photo.id,variant));
      if(!object) return c.json({error:"Not found"},404);
      return new Response(object.body,{headers:{"Content-Type":variant==="original"?photo.original_type:"image/jpeg","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'"}});
    });
  }
  app.post("/api/admin/gallery/albums",async c=>{
    const db=c.env.DB;
    if(!db) return c.json({error:"Database not configured"},503);
    const data=validateAlbum(await c.req.json().catch(()=>null));
    if(!data) return c.json({error:"Invalid album"},400);
    const id=crypto.randomUUID();
    await db.batch([db.prepare("INSERT INTO photo_albums(id,title,date,description,published) VALUES(?,?,?,?,?)").bind(id,data.title,data.date,data.description,data.published),audit(db,c.get("email"),"album.create",id)]);
    return c.json({id,...data},201);
  });
  app.put("/api/admin/gallery/albums/:id",async c=>{
    const db=c.env.DB,id=c.req.param("id");
    if(!db) return c.json({error:"Database not configured"},503);
    const raw=await c.req.json().catch(()=>null);
    const data=validateAlbum(raw);
    if(!data) return c.json({error:"Invalid album"},400);
    if(!await db.prepare("SELECT id FROM photo_albums WHERE id=?").bind(id).first()) return c.json({error:"Album not found"},404);
    const cover=raw.cover_photo_id;
    if(cover!==undefined && cover!==null && (typeof cover!=="string" || !await db.prepare("SELECT id FROM album_photos WHERE id=? AND album_id=?").bind(cover,id).first())) return c.json({error:"Invalid cover photo"},400);
    const update=cover===undefined?db.prepare("UPDATE photo_albums SET title=?,date=?,description=?,published=? WHERE id=?").bind(data.title,data.date,data.description,data.published,id):db.prepare("UPDATE photo_albums SET title=?,date=?,description=?,published=?,cover_photo_id=? WHERE id=?").bind(data.title,data.date,data.description,data.published,cover,id);
    await db.batch([update,audit(db,c.get("email"),"album.update",id)]);
    return c.json({id,...data});
  });
  app.post("/api/admin/gallery/albums/:id/photos",async c=>{
    const db=c.env.DB,bucket=c.env.MEDIA,album=c.req.param("id");
    if(!db||!bucket) return c.json({error:"Gallery storage not configured"},503);
    if(!await db.prepare("SELECT id FROM photo_albums WHERE id=?").bind(album).first()) return c.json({error:"Album not found"},404);
    const length=Number(c.req.header("Content-Length")??0);
    if(length>25*1024*1024) return c.json({error:"Upload exceeds 25 MB"},413);
    const form=await c.req.raw.formData().catch(()=>null);
    if(!form) return c.json({error:"Invalid upload"},400);
    const original=form.get("original"),display=form.get("display"),thumb=form.get("thumb");
    if(!(original instanceof File)||!(display instanceof File)||!(thumb instanceof File)||original.size>20*1024*1024||display.size>3*1024*1024||thumb.size>1024*1024) return c.json({error:"Invalid photo sizes or missing image versions"},400);
    const [o,d,t]=await Promise.all([original.arrayBuffer(),display.arrayBuffer(),thumb.arrayBuffer()]);
    const type=imageType(o);
    if(!type||imageType(d)!=="image/jpeg"||imageType(t)!=="image/jpeg") return c.json({error:"Unsupported photo format"},400);
    const id=crypto.randomUUID();
    try {
      await bucket.put(key(id,"original"),o);
      await bucket.put(key(id,"display"),d);
      await bucket.put(key(id,"thumb"),t);
      await db.batch([db.prepare("INSERT INTO album_photos(id,album_id,original_type,position) VALUES(?,?,?,(SELECT COALESCE(MAX(position),0)+1 FROM album_photos WHERE album_id=?))").bind(id,album,type,album),audit(db,c.get("email"),"photo.create",id)]);
    } catch {
      await cleanup(bucket,[id]);
      return c.json({error:"Photo upload failed"},500);
    }
    return c.json({id},201);
  });
  app.put("/api/admin/gallery/photos/:id",async c=>{
    const db=c.env.DB,id=c.req.param("id");
    if(!db) return c.json({error:"Database not configured"},503);
    const data=await c.req.json().catch(()=>null);
    if(typeof data?.caption!=="string"||data.caption.length>500||!Number.isSafeInteger(data.position)||data.position<0) return c.json({error:"Invalid photo details"},400);
    if(!await db.prepare("SELECT id FROM album_photos WHERE id=?").bind(id).first()) return c.json({error:"Photo not found"},404);
    await db.batch([db.prepare("UPDATE album_photos SET caption=?,position=? WHERE id=?").bind(data.caption.trim(),data.position,id),audit(db,c.get("email"),"photo.update",id)]);
    return c.json({ok:true});
  });
  app.delete("/api/admin/gallery/photos/:id",async c=>{
    const db=c.env.DB,bucket=c.env.MEDIA,id=c.req.param("id");
    if(!db||!bucket) return c.json({error:"Gallery storage not configured"},503);
    if(!await db.prepare("SELECT id FROM album_photos WHERE id=?").bind(id).first()) return c.json({error:"Photo not found"},404);
    await db.batch([db.prepare("UPDATE photo_albums SET cover_photo_id=NULL WHERE cover_photo_id=?").bind(id),db.prepare("DELETE FROM album_photos WHERE id=?").bind(id),audit(db,c.get("email"),"photo.delete",id)]);
    await cleanup(bucket,[id]);
    return c.json({ok:true});
  });
  app.delete("/api/admin/gallery/albums/:id",async c=>{
    const db=c.env.DB,bucket=c.env.MEDIA,id=c.req.param("id");
    if(!db||!bucket) return c.json({error:"Gallery storage not configured"},503);
    if(!await db.prepare("SELECT id FROM photo_albums WHERE id=?").bind(id).first()) return c.json({error:"Album not found"},404);
    // Require individual photo removal before deleting an album to prevent accidental bulk loss.
    if(await db.prepare("SELECT id FROM album_photos WHERE album_id=? LIMIT 1").bind(id).first()) return c.json({error:"Remove photos before deleting this album"},409);
    await db.batch([db.prepare("DELETE FROM photo_albums WHERE id=?").bind(id),audit(db,c.get("email"),"album.delete",id)]);
    return c.json({ok:true});
  });
}
