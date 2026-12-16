import Results from "./Results";
import {OwnerResults,type Session} from "./OwnerAdmin";
import {CalendarAdmin,ClassesAdmin,ScoringAdmin} from "./AdminSettings";
import { useEffect, useState } from "react";
import { eventLabels, eventTypes, type RaceEvent } from "./domain";
import {filterSchedule} from "./schedule-display";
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
function useEvents(year:number|number[], revision=0) {
  const yearKey=(Array.isArray(year)?year:[year]).join(",");
  const [events,setEvents]=useState<RaceEvent[]>([]);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(true);
  useEffect(()=>{
    let active=true; setLoading(true); setError(""); setEvents([]);
    Promise.all(yearKey.split(",").map(y=>api<RaceEvent[]>("/api/events?year="+y))).then(data=>{if(active)setEvents(data.flat())}).catch(()=>{if(active)setError("The schedule is temporarily unavailable.")}).finally(()=>{if(active)setLoading(false)});
    return ()=>{active=false};
  },[yearKey,revision]);
  return {events,error,loading};
}
function EventList({events}:{events:RaceEvent[]}) {
  if(!events.length)return <p className="muted">No events scheduled for this selection.</p>;
  return <div className="events">{events.map(e=><article key={e.id} className={"event "+e.type}><div className="event-date">{dateLabel(e.date)}{Number(e.date.slice(0,4))!==currentYear&&<small className="event-year">{e.date.slice(0,4)}</small>}</div><div><span className="tag">{eventLabels[e.type]}</span><h3>{e.title}</h3>{e.status==="cancelled"&&<strong>Cancelled</strong>}{e.start_time&&<p>{e.start_time}{e.end_time?" – "+e.end_time:""}</p>}{e.notes&&<p>{e.notes}</p>}</div>{e.points_multiplier===2&&<span className="tag">2× points</span>}</article>)}</div>;
}
function Schedule() {
  const [year,setYear]=useState(currentYear);
  const [years,setYears]=useState<number[]>([currentYear+1,currentYear,currentYear-1]);
  const [type,setType]=useState("all");
  const [view,setView]=useState("list");
  const [range,setRange]=useState("upcoming");
  const [month,setMonth]=useState(Number(today.slice(5,7))-1);
  const upcoming=view==="list"&&range==="upcoming";
  const {events,error,loading}=useEvents(upcoming?years.filter(y=>y>=currentYear):year);
  useEffect(()=>{api<number[]>("/api/seasons").then(data=>setYears([...new Set([currentYear,currentYear+1,...data])].sort((a,b)=>b-a))).catch(()=>{})},[]);
  const filtered=filterSchedule(events,type,upcoming?today:undefined);
  const start=(new Date(year,month,1).getDay()+6)%7, days=new Date(year,month+1,0).getDate();
  return <section className="public-schedule"><div className="section-head"><div><p className="eyebrow">PLAN YOUR WEEKEND</p><h1>Race schedule</h1></div><div className="schedule-view-toggle" role="group" aria-label="Schedule view"><button type="button" className={view==="list"?"primary":""} aria-pressed={view==="list"} onClick={()=>setView("list")}><span aria-hidden="true">☰</span> List view</button><button type="button" className={view==="calendar"?"primary":""} aria-pressed={view==="calendar"} onClick={()=>setView("calendar")}><span aria-hidden="true">▦</span> Calendar view</button></div></div><div className="schedule-filters">{view==="list"&&<label>Show<select value={range} onChange={e=>setRange(e.target.value)}><option value="upcoming">Upcoming events</option><option value="season">Full season</option></select></label>}{!upcoming&&<label>Season<select value={year} onChange={e=>{const y=+e.target.value;setYear(y);setMonth(y===currentYear?Number(today.slice(5,7))-1:3)}}>{years.map(y=><option key={y}>{y}</option>)}</select></label>}<label>Event type<select value={type} onChange={e=>setType(e.target.value)}><option value="all">All events</option>{eventTypes.map(t=><option value={t} key={t}>{eventLabels[t]}</option>)}</select></label></div>{view==="list"&&<h2>{upcoming?"Upcoming events":year+" schedule"}</h2>}{loading?<p>Loading schedule…</p>:error?<p role="alert">{error}</p>:view==="list"?(!filtered.length&&upcoming?<div className="schedule-empty"><p>No upcoming events are currently scheduled for this selection.</p><button onClick={()=>setRange("season")}>View full season</button></div>:<EventList events={filtered}/>):<><div className="controls"><button aria-label="Previous month" disabled={month===0} onClick={()=>setMonth(m=>m-1)}>←</button><h2>{new Date(year,month).toLocaleDateString("en-US",{month:"long",year:"numeric"})}</h2><button aria-label="Next month" disabled={month===11} onClick={()=>setMonth(m=>m+1)}>→</button></div><div className="calendar">{["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(d=><div key={d} className="weekday">{d}</div>)}{Array.from({length:start},(_,i)=><div key={"blank"+i}/>)}{Array.from({length:days},(_,i)=>{const date=year+"-"+String(month+1).padStart(2,"0")+"-"+String(i+1).padStart(2,"0");return <div className="day" key={date}><strong>{i+1}</strong>{filtered.filter(e=>e.date===date).map(e=><div className={"calendar-event "+e.type} key={e.id}>{e.title}{e.status==="cancelled"?" (cancelled)":""}</div>)}</div>})}</div></>}<aside><h2>Race day schedule</h2><p>Saturday practice: 10 AM – 5 PM. Sunday: track opens at 8 AM, practice at 9 AM, registration closes at 11 AM, drivers meeting at 11:30 AM, racing at noon. Schedule subject to change.</p></aside></section>;
}
function Admin(){
 const [session,setSession]=useState<Session|null>(null),[error,setError]=useState(""),[tab,setTab]=useState("Schedule");
 const [revision,setRevision]=useState(0);
 useEffect(()=>{api<Session>("/api/admin/session").then(setSession).catch(()=>setError("Admin access is unavailable. Sign in through Cloudflare Access."))},[]);
 if(!session)return <section><h1>Admin</h1><p role="status">{error||"Verifying access…"}</p></section>;
 return <section className="owner-admin"><div className="admin-page-heading"><h1>KartTrack Admin</h1><p className="muted">Signed in as {session.email} · <a href="/cdn-cgi/access/logout">Sign out</a></p></div><div className="owner-tabs" aria-label="Admin sections">{["Schedule","Results","Racing Classes","Scoring"].map(t=><button key={t} className={tab===t?"primary":""} aria-pressed={tab===t} onClick={()=>{setTab(t);setRevision(r=>r+1)}}>{t}</button>)}</div><div hidden={tab!=="Results"}><OwnerResults refresh={revision} onDriverChange={()=>setRevision(r=>r+1)}/></div><div hidden={tab!=="Schedule"}><CalendarAdmin refresh={revision} onChange={()=>setRevision(r=>r+1)}/></div><div hidden={tab!=="Racing Classes"}><ClassesAdmin refresh={revision} onChange={()=>setRevision(r=>r+1)}/></div><div hidden={tab!=="Scoring"}><ScoringAdmin refresh={revision} onChange={()=>setRevision(r=>r+1)}/></div></section>;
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
