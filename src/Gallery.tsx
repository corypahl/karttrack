import {useEffect,useState,type FormEvent} from "react";
import type {Album,AlbumPhoto} from "./gallery-api";
import "./gallery.css";

type AlbumDetails={album:Album;photos:AlbumPhoto[]};
type Draft={title:string;date:string;description:string;published:boolean;cover_photo_id?:string|null};
const publicBase="/api/gallery",adminBase="/api/admin/gallery";
const photoUrl=(id:string,variant="thumb",admin=false)=>(admin?adminBase:publicBase)+"/photos/"+encodeURIComponent(id)+"/"+variant;
const initial=():Draft=>({title:"",date:new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Detroit"}).format(new Date()),description:"",published:false});
async function request<T>(path:string,init?:RequestInit):Promise<T>{
 const response=await fetch(path,init);
 if(!response.ok){const data=await response.json().catch(()=>null);throw new Error(data?.error??"Gallery request failed ("+response.status+")")}
 return response.json() as Promise<T>;
}
const json=(method:string,body:unknown):RequestInit=>({method,headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
const message=(e:unknown)=>e instanceof Error?e.message:"Gallery request failed";
const toDraft=(a:Album):Draft=>({title:a.title,date:a.date,description:a.description,published:a.published===1,cover_photo_id:a.cover_photo_id});
async function jpeg(bitmap:ImageBitmap,max:number):Promise<Blob>{
 const scale=Math.min(1,max/Math.max(bitmap.width,bitmap.height));
 const canvas=document.createElement("canvas");
 canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
 const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Photo processing is unavailable");
 ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
 return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("Photo processing failed")),"image/jpeg",0.82));
}
async function upload(id:string,file:File){
 if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>20*1024*1024)throw new Error("Use JPEG, PNG or WebP under 20 MB");
 const bitmap=await createImageBitmap(file);
 try{
  const display=await jpeg(bitmap,1920),thumb=await jpeg(bitmap,400),form=new FormData();
  form.append("original",file);form.append("display",display,"display.jpg");form.append("thumb",thumb,"thumb.jpg");
  await request(adminBase+"/albums/"+id+"/photos",{method:"POST",body:form});
 }finally{bitmap.close()}
}

export function GalleryAdmin(){
 const [albums,setAlbums]=useState<Album[]>([]),[selected,setSelected]=useState(""),[photos,setPhotos]=useState<AlbumPhoto[]>([]),[draft,setDraft]=useState<Draft>(initial),[busy,setBusy]=useState(false),[error,setError]=useState(""),[status,setStatus]=useState("");
 async function refresh(){setAlbums(await request<Album[]>(adminBase+"/albums"))}
 async function open(id:string){const data=await request<AlbumDetails>(adminBase+"/albums/"+id);setSelected(id);setDraft(toDraft(data.album));setPhotos(data.photos)}
 useEffect(()=>{let live=true;request<Album[]>(adminBase+"/albums").then(a=>{if(live)setAlbums(a)}).catch(e=>{if(live)setError(message(e))});return()=>{live=false}},[]);
 function start(){setSelected("new");setPhotos([]);setDraft(initial());setError("");setStatus("")}
 async function run(action:()=>Promise<void>){setBusy(true);setError("");setStatus("");try{await action()}catch(e){setError(message(e))}finally{setBusy(false)}}
 function save(event:FormEvent){event.preventDefault();void run(async()=>{
  const id=selected==="new"?(await request<{id:string}>(adminBase+"/albums",json("POST",draft))).id:selected;
  if(selected!=="new")await request(adminBase+"/albums/"+id,json("PUT",draft));
  await refresh();await open(id);setStatus("Album saved.");
 })}
 async function uploadFiles(files:File[]){
  if(!files.length)return;
  await run(async()=>{
   let done=0;const failures:string[]=[];
   for(const file of files){setStatus("Uploading "+(done+failures.length+1)+" of "+files.length+"…");try{await upload(selected,file);done++}catch(e){failures.push(file.name+": "+message(e))}}
   await refresh();await open(selected);setStatus(done+" of "+files.length+" photos uploaded.");
   if(failures.length)setError(failures.join("; "));
  })
 }
 return <section className="gallery-admin">
  <div className="controls"><h2>Photo albums</h2><button className="primary" disabled={busy} onClick={start}>Add album</button></div>
  {error&&<p role="alert" className="gallery-error">{error}</p>}{status&&<p role="status">{status}</p>}
  <div className="gallery-albums">{albums.map(a=><button key={a.id} className="gallery-album" disabled={busy} aria-pressed={selected===a.id} onClick={()=>void run(()=>open(a.id))}>{a.cover_photo_id&&<img src={photoUrl(a.cover_photo_id,"thumb",true)} alt="" loading="lazy"/>}<strong>{a.title}</strong><span>{a.date} · {a.photo_count} photos · {a.published?"Published":"Draft"}</span></button>)}</div>
  {selected&&<div className="content-card gallery-editor"><h3>{selected==="new"?"New album":"Edit album"}</h3>
   <form onSubmit={save} className="gallery-form">
    <label>Title<input required maxLength={120} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})} disabled={busy}/></label>
    <label>Date<input required type="date" value={draft.date} onChange={e=>setDraft({...draft,date:e.target.value})} disabled={busy}/></label>
    <label>Description (optional)<textarea maxLength={2000} value={draft.description} onChange={e=>setDraft({...draft,description:e.target.value})} disabled={busy}/></label>
    <label className="gallery-check"><input type="checkbox" checked={draft.published} onChange={e=>setDraft({...draft,published:e.target.checked})} disabled={busy}/> Published</label>
    <div className="controls"><button className="primary" disabled={busy}>Save album</button><button type="button" disabled={busy} onClick={()=>setSelected("")}>Close</button>{selected!=="new"&&!photos.length&&<button type="button" disabled={busy} onClick={()=>{if(window.confirm("Delete this empty album?"))void run(async()=>{await request(adminBase+"/albums/"+selected,{method:"DELETE"});setSelected("");await refresh()})}}>Delete album</button>}</div>
   </form>
   {selected!=="new"&&<><h3>Photos</h3><label className="gallery-upload">Select photos (JPEG, PNG, WebP; up to 20 MB each)<input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} onChange={e=>{const files=Array.from(e.target.files??[]);e.target.value="";void uploadFiles(files)}}/></label>
   <div className="gallery-albums">{photos.map(p=><div className="gallery-album" key={p.id}><img src={photoUrl(p.id,"thumb",true)} alt={p.caption||"Album photo"} loading="lazy"/><label>Caption<input defaultValue={p.caption} maxLength={500} disabled={busy} onBlur={e=>{const caption=e.target.value;if(caption!==p.caption)void run(async()=>{await request(adminBase+"/photos/"+p.id,json("PUT",{caption,position:p.position}));await open(selected)})}}/></label>
    <div className="controls"><button disabled={busy||draft.cover_photo_id===p.id} onClick={()=>void run(async()=>{await request(adminBase+"/albums/"+selected,json("PUT",{...draft,cover_photo_id:p.id}));await open(selected);await refresh()})}>{draft.cover_photo_id===p.id?"Cover":"Set cover"}</button><button disabled={busy} onClick={()=>{if(window.confirm("Permanently remove this photo?"))void run(async()=>{await request(adminBase+"/photos/"+p.id,{method:"DELETE"});await open(selected);await refresh()})}}>Remove</button></div></div>)}</div></>}
  </div>}
 </section>
}

export function ManagedGallery(){
 const [albums,setAlbums]=useState<Album[]>([]),[year,setYear]=useState(""),[detail,setDetail]=useState<AlbumDetails|null>(null),[view,setView]=useState<number|null>(null),[error,setError]=useState(""),[loading,setLoading]=useState(true);
 useEffect(()=>{let live=true;request<Album[]>(publicBase+"/albums").then(async a=>{if(!live)return;setAlbums(a);const id=new URLSearchParams(window.location.search).get("album");if(id&&a.some(album=>album.id===id)){const d=await request<AlbumDetails>(publicBase+"/albums/"+encodeURIComponent(id));if(live)setDetail(d)}}).catch(e=>{if(live)setError(message(e))}).finally(()=>{if(live)setLoading(false)});return()=>{live=false}},[]);
 function open(id:string){setError("");setView(null);setLoading(true);request<AlbumDetails>(publicBase+"/albums/"+encodeURIComponent(id)).then(d=>{setDetail(d);const url=new URL(window.location.href);url.searchParams.set("album",id);window.history.replaceState(null,"",url)}).catch(e=>setError(message(e))).finally(()=>setLoading(false))}
 function close(){setDetail(null);setView(null);const url=new URL(window.location.href);url.searchParams.delete("album");window.history.replaceState(null,"",url)}
 const years=Array.from(new Set(albums.map(a=>a.date.slice(0,4))));
 const current=view===null?null:detail?.photos[view];
 return <section className="managed-gallery" aria-label="Recent photo albums">
  <h2>Photo albums</h2>{loading&&<p role="status">Loading albums…</p>}{error&&<p role="alert">New albums are unavailable: {error}</p>}
  {detail?<><div className="controls"><button onClick={close}>All albums</button></div><h3>{detail.album.title}</h3><p>{detail.album.date} · {detail.album.photo_count} photos</p>{detail.album.description&&<p>{detail.album.description}</p>}<div className="photo-gallery">{detail.photos.map((p,i)=><button className="gallery-photo-button" key={p.id} onClick={()=>setView(i)} aria-label={"Open photo "+(i+1)}><img src={photoUrl(p.id)} alt={p.caption||detail.album.title+" photo "+(i+1)} loading="lazy"/></button>)}</div>{current&&<div className="gallery-lightbox" role="dialog" aria-modal="true" aria-label="Photo viewer" onKeyDown={e=>{if(e.key==="Escape")setView(null);if(e.key==="ArrowLeft")setView(v=>Math.max(0,(v??0)-1));if(e.key==="ArrowRight")setView(v=>Math.min(detail.photos.length-1,(v??0)+1))}}><button autoFocus onClick={()=>setView(null)}>Close</button><img src={photoUrl(current.id,"display")} alt={current.caption||"Album photo"}/><p>{current.caption}</p><div className="controls"><button disabled={view===0} onClick={()=>setView(v=>(v??0)-1)}>Previous</button><span>{(view??0)+1} / {detail.photos.length}</span><button disabled={view===detail.photos.length-1} onClick={()=>setView(v=>(v??0)+1)}>Next</button></div></div>}</>:<>{years.length>0&&<label>Year <select value={year} onChange={e=>setYear(e.target.value)}><option value="">All years</option>{years.map(y=><option key={y}>{y}</option>)}</select></label>}<div className="gallery-albums">{albums.filter(a=>!year||a.date.startsWith(year)).map(a=><button key={a.id} className="gallery-album" disabled={loading} onClick={()=>open(a.id)}>{a.cover_photo_id&&<img src={photoUrl(a.cover_photo_id)} alt="" loading="lazy"/>}<strong>{a.title}</strong><span>{a.date} · {a.photo_count} photos</span></button>)}</div>{!loading&&!error&&!albums.length&&<p>New albums will appear here when published.</p>}</>}
 </section>
}
