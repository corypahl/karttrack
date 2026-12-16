import Results from "./Results";
import {OwnerResults,DriverDirectory,type Session} from "./OwnerAdmin";
import { useEffect, useState, type FormEvent } from "react";
import { eventLabels, eventTypes, type RaceEvent, type EventType } from "./domain";
const APP_NAME = "East Lansing Kart Track";
const today = new Intl.DateTimeFormat("en-CA",{timeZone:"America/Detroit",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const currentYear = Number(today.slice(0,4));
const dateLabel = (date: string) => new Date(date+"T12:00:00").toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"});
const links = [["/","Home"],["/schedule","Schedule"],["/results","Results"],["/racing","Racing"],["/track","Track"],["/contact","Contact"]];
async function api<T>(path:string, init?:RequestInit):Promise<T> {
  const response = await fetch(path,init);
  if (!response.ok) throw new Error("Request failed ("+response.status+")");
  return response.json() as Promise<T>;
}
function useEvents(year:number, revision=0) {
  const [events,setEvents]=useState<RaceEvent[]>([]);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(true);
  useEffect(()=>{
    let active=true; setLoading(true); setError(""); setEvents([]);
    api<RaceEvent[]>("/api/events?year="+year).then(data=>{if(active)setEvents(data)}).catch(()=>{if(active)setError("The schedule is temporarily unavailable.")}).finally(()=>{if(active)setLoading(false)});
    return ()=>{active=false};
  },[year,revision]);
  return {events,error,loading};
}
function EventList({events}:{events:RaceEvent[]}) {
  if(!events.length)return <p className="muted">No events scheduled for this selection.</p>;
  return <div className="events">{events.map(e=><article key={e.id} className={"event "+e.type}><div className="event-date">{dateLabel(e.date)}</div><div><span className="tag">{eventLabels[e.type]}</span><h3>{e.title}</h3>{e.status==="cancelled"&&<strong>Cancelled</strong>}{e.start_time&&<p>{e.start_time}{e.end_time?" – "+e.end_time:""}</p>}{e.notes&&<p>{e.notes}</p>}</div>{e.points_multiplier===2&&<span className="tag">2× points</span>}</article>)}</div>;
}
function Schedule() {
  const [year,setYear]=useState(currentYear);
  const [years,setYears]=useState<number[]>([currentYear,currentYear-1]);
  const [type,setType]=useState("all");
  const [view,setView]=useState("list");
  const [month,setMonth]=useState(new Date().getMonth());
  const {events,error,loading}=useEvents(year);
  useEffect(()=>{api<number[]>("/api/seasons").then(data=>setYears([...new Set([currentYear,...data])].sort((a,b)=>b-a))).catch(()=>{})},[]);
  const filtered=events.filter(e=>type==="all"||e.type===type);
  const start=(new Date(year,month,1).getDay()+6)%7, days=new Date(year,month+1,0).getDate();
  return <section><div className="section-head"><div><p className="eyebrow">PLAN YOUR WEEKEND</p><h1>Race schedule</h1></div><div className="controls"><select aria-label="Season" value={year} onChange={e=>{setYear(+e.target.value);setMonth(3)}}>{years.map(y=><option key={y}>{y}</option>)}</select><select aria-label="Event type" value={type} onChange={e=>setType(e.target.value)}><option value="all">All events</option>{eventTypes.map(t=><option value={t} key={t}>{eventLabels[t]}</option>)}</select><button onClick={()=>setView(view==="list"?"calendar":"list")}>{view==="list"?"Calendar view":"List view"}</button></div></div>{loading?<p>Loading schedule…</p>:error?<p role="alert">{error}</p>:view==="list"?<EventList events={filtered}/>:<><div className="controls"><button aria-label="Previous month" disabled={month===0} onClick={()=>setMonth(m=>m-1)}>←</button><h2>{new Date(year,month).toLocaleDateString("en-US",{month:"long",year:"numeric"})}</h2><button aria-label="Next month" disabled={month===11} onClick={()=>setMonth(m=>m+1)}>→</button></div><div className="calendar">{["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(d=><div key={d} className="weekday">{d}</div>)}{Array.from({length:start},(_,i)=><div key={"blank"+i}/>)}{Array.from({length:days},(_,i)=>{const date=year+"-"+String(month+1).padStart(2,"0")+"-"+String(i+1).padStart(2,"0");return <div className="day" key={date}><strong>{i+1}</strong>{filtered.filter(e=>e.date===date).map(e=><div className={"calendar-event "+e.type} key={e.id}>{e.title}{e.status==="cancelled"?" (cancelled)":""}</div>)}</div>})}</div></>}<aside><h2>Race day schedule</h2><p>Saturday practice: 10 AM – 5 PM. Sunday: track opens at 8 AM, practice at 9 AM, registration closes at 11 AM, drivers meeting at 11:30 AM, racing at noon. Schedule subject to change.</p></aside></section>;
}
const blank = (year:number):Omit<RaceEvent,"id">=>({date:year+"-04-01",title:"",type:"practice",start_time:null,end_time:null,notes:"",status:"scheduled",points_multiplier:1});
function ScheduleAdmin() {
  const [year,setYear]=useState(currentYear+1),[revision,setRevision]=useState(0);
  const {events,loading,error}=useEvents(year,revision);
  const [draft,setDraft]=useState<Omit<RaceEvent,"id">>(blank(currentYear+1)),[id,setId]=useState<string|null>(null),[message,setMessage]=useState(""),[saving,setSaving]=useState(false);
  function reset(y=year){setId(null);setDraft(blank(y));setMessage("")}
  async function save(e:FormEvent){e.preventDefault();setSaving(true);setMessage("");try{const data=await api<RaceEvent>("/api/admin/events"+(id?"/"+encodeURIComponent(id):""),{method:id?"PUT":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(draft)});setYear(Number(data.date.slice(0,4)));reset(Number(data.date.slice(0,4)));setRevision(r=>r+1);setMessage("Event saved and published.");}catch(err){setMessage(err instanceof Error?err.message:"Save failed")}finally{setSaving(false)}}
  return <section className="admin-panel"><h2>Manage schedule</h2><div className="admin-grid"><div><div className="controls"><label>Season <input type="number" min="2000" max="2099" value={year} onChange={e=>{setYear(+e.target.value);reset(+e.target.value)}}/></label><button onClick={()=>reset()}>New event</button></div>{loading?<p>Loading…</p>:error?<p>{error}</p>:events.map(e=><button className="edit-event" key={e.id} onClick={()=>{setId(e.id);setDraft(e);setMessage("")}}>{dateLabel(e.date)} · {e.title}{e.status==="cancelled"?" (cancelled)":""}</button>)}</div><form onSubmit={save}><h2>{id?"Edit event":"New event"}</h2><label>Title<input required maxLength={160} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label><label>Date<input required type="date" value={draft.date} onChange={e=>setDraft({...draft,date:e.target.value})}/></label><label>Type<select value={draft.type} onChange={e=>setDraft({...draft,type:e.target.value as EventType,points_multiplier:e.target.value==="points"?draft.points_multiplier:1})}>{eventTypes.map(t=><option key={t} value={t}>{eventLabels[t]}</option>)}</select></label><div className="controls"><label>Start<input type="time" value={draft.start_time||""} onChange={e=>setDraft({...draft,start_time:e.target.value||null})}/></label><label>End<input type="time" value={draft.end_time||""} onChange={e=>setDraft({...draft,end_time:e.target.value||null})}/></label></div><label>Notes<textarea maxLength={2000} value={draft.notes} onChange={e=>setDraft({...draft,notes:e.target.value})}/></label><label>Status<select value={draft.status} onChange={e=>setDraft({...draft,status:e.target.value as RaceEvent["status"]})}><option value="scheduled">Scheduled</option><option value="cancelled">Cancelled</option></select></label>{draft.type==="points"&&<label>Points multiplier<select value={draft.points_multiplier} onChange={e=>setDraft({...draft,points_multiplier:+e.target.value})}><option value="1">Normal</option><option value="2">Double points</option></select></label>}<button className="primary" disabled={saving}>{saving?"Saving…":"Save and publish"}</button><p role="status">{message}</p></form></div></section>;
}
function Admin(){
 const [session,setSession]=useState<Session|null>(null),[error,setError]=useState(""),[tab,setTab]=useState("Results");
 const [revision,setRevision]=useState(0);
 useEffect(()=>{api<Session>("/api/admin/session").then(setSession).catch(()=>setError("Admin access is unavailable. Sign in through Cloudflare Access."))},[]);
 if(!session)return <section><h1>Admin</h1><p role="status">{error||"Verifying access…"}</p></section>;
 return <section className="owner-admin"><h1>KartTrack Admin</h1><p className="muted">Signed in as {session.email} · <a href="/cdn-cgi/access/logout">Sign out</a></p><div className="owner-tabs" aria-label="Admin sections">{["Results","Schedule","Drivers"].map(t=><button key={t} className={tab===t?"primary":""} aria-pressed={tab===t} onClick={()=>{setTab(t);setRevision(r=>r+1)}}>{t}</button>)}</div><div hidden={tab!=="Results"}><OwnerResults session={session} refresh={revision} onDriverChange={()=>setRevision(r=>r+1)}/></div><div hidden={tab!=="Schedule"}><ScheduleAdmin/></div><div hidden={tab!=="Drivers"}><DriverDirectory session={session} refresh={revision} onChange={()=>setRevision(r=>r+1)}/></div></section>;
}
function Home() {
  const {events,error,loading}=useEvents(currentYear);
  const upcoming=events.filter(e=>e.date>=today&&e.status==="scheduled").slice(0,3);
  return <><div className="hero"><p className="eyebrow">EAST LANSING • MICHIGAN</p><h1>Real racing for<br/>the whole family.</h1><p>Race. Practice. Compete. Experience kart racing at ELKT.</p><div className="controls"><a className="primary" href="/schedule">Race schedule →</a><a className="secondary" href="/results">Championship results</a></div></div><section><p className="eyebrow">AT THE TRACK</p><h2>Upcoming events</h2>{loading?<p>Loading…</p>:error?<p>{error}</p>:<EventList events={upcoming}/>}<a href="/schedule">View full schedule →</a><div className="cards">{[["/racing","Get racing","Classes, racing school and forms"],["/track","Visit the track","Layout and visitor information"],["/results","Race results","Championship standings and past seasons"]].map(([url,title,body])=><a key={url} href={url}><h3>{title} →</h3><p>{body}</p></a>)}</div></section></>;
}
function Legacy({path}:{path:string}) {
  const content:Record<string,{title:string;body:string;links:string[][]}>={"/results":{title:"Race results",body:"Native results and historical standings are being migrated. Official results remain available on the existing site during development.",links:[["results.html","Official race results"]]},"/racing":{title:"Get racing",body:"Learn about racing classes, getting started and required forms.",links:[["class.html","Racing classes"],["school.html","Racing school"],["forms.html","Forms"],["motorcycles.html","Motorcycles"]]},"/track":{title:"Track information",body:"Explore the track layout and plan your visit.",links:[["track.html","Track layout"],["directions.html","Directions"],["photogallery.html","Photos"],["video.html","Videos"]]},"/contact":{title:"Contact",body:"For track or sponsorship inquiries, email info@karttrack.com.",links:[]}};
  const item=content[path]; if(!item)return <section><h1>Page not found</h1><a href="/">Return home</a></section>;
  return <section><h1>{item.title}</h1><p>{item.body}</p><div className="cards">{item.links.map(([url,label])=><a key={url} href={"https://karttrack.com/"+url}><h3>{label} ↗</h3><p>Existing website</p></a>)}</div>{path==="/contact"&&<a href="mailto:info@karttrack.com">Email ELKT</a>}</section>;
}
export default function App() {
  const old:Record<string,string>={"/default.html":"/","/schedule.html":"/schedule","/results.html":"/results","/class.html":"/racing","/school.html":"/racing","/track.html":"/track","/directions.html":"/track","/contact.html":"/contact"};
  const path=old[window.location.pathname]||window.location.pathname.replace(/\/$/,"")||"/";
  return <><header><a className="brand" href="/"><span className="flag">◆</span><span><small>EAST LANSING</small><strong>KART TRACK</strong></span></a><nav aria-label="Main navigation">{links.map(([url,label])=><a key={url} href={url} aria-current={path===url?"page":undefined}>{label}</a>)}</nav></header><main>{path==="/"?<Home/>:path==="/schedule"?<Schedule/>:path==="/results"?<Results/>:path.startsWith("/admin")?<Admin/>:<Legacy path={path}/>}</main><footer><strong>{APP_NAME}</strong><p>Real racing for the whole family.</p><a href="mailto:info@karttrack.com">info@karttrack.com</a> · <a href="/admin">Admin</a></footer></>;
}
