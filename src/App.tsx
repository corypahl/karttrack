import Results from "./Results";
import {FacebookFeedSection,FacebookFollow} from "./FacebookFeed";
import {GalleryAdmin} from "./Gallery";
import {ContentPage} from "./ContentPages";
import {contentPath} from "./content-routes";
import {PublicHero,PhotoLink} from "./PublicHero";
import {trackImages} from "./public-design";
import {OwnerResults,type Session} from "./OwnerAdmin";
import {CalendarAdmin,ClassesAdmin,ScoringAdmin} from "./AdminSettings";
import { useEffect, useState } from "react";
import { eventLabels, eventTypes, type RaceEvent } from "./domain";
import {filterSchedule} from "./schedule-display";
import {shiftCalendarMonth} from "./calendar-navigation";
import {ScheduleLegend,CalendarMarkers} from "./ScheduleColors";
const APP_NAME = "East Lansing Kart Track";
const today = new Intl.DateTimeFormat("en-CA",{timeZone:"America/Detroit",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const currentYear = Number(today.slice(0,4));
const dateLabel = (date: string) => new Date(date+"T12:00:00").toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"});
const links = [["/","Home"],["/schedule","Schedule"],["/results","Results"],["/info","Info"],["/contact","Contact"]];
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
  return <div className="events">{events.map(e=><article key={e.id} className={"event "+e.type}><div className="event-date">{dateLabel(e.date)}{Number(e.date.slice(0,4))!==currentYear&&<small className="event-year">{e.date.slice(0,4)}</small>}</div><div><span className="tag event-type-label"><span className="event-swatch" aria-hidden="true"/>{eventLabels[e.type]}</span><h3>{e.title}</h3>{e.status==="cancelled"&&<strong>Cancelled</strong>}{e.start_time&&<p>{e.start_time}{e.end_time?" – "+e.end_time:""}</p>}{e.notes&&<p>{e.notes}</p>}</div>{e.points_multiplier===2&&<span className="tag">2× points</span>}</article>)}</div>;
}
function RaceDaySchedule(){
 const sunday=[["8:00 AM","Track opens"],["9:00 AM","Practice begins"],["11:00 AM","Registration closes"],["11:30 AM","Drivers meeting"],["12:00 PM","Racing begins"]];
 return <aside className="race-day-schedule" aria-labelledby="race-day-heading"><p className="eyebrow">RACE WEEKEND</p><h2 id="race-day-heading">Race day schedule</h2><div className="race-day-grid"><div className="race-day-card"><div className="race-day-header"><h3>Saturday</h3><span>Practice day</span></div><ol className="race-day-timeline"><li><span className="race-day-time">10 AM – 5 PM</span><strong>Open practice</strong></li></ol></div><div className="race-day-card"><div className="race-day-header"><h3>Sunday</h3><span>Race day</span></div><ol className="race-day-timeline">{sunday.map(([time,activity],i)=><li key={time} className={i===sunday.length-1?"race-day-start":undefined}><span className="race-day-time">{time}</span><strong>{activity}</strong></li>)}</ol></div></div><p className="race-day-note">All times local (ET). Schedule subject to change.</p></aside>;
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
  function moveMonth(delta:number){const next=shiftCalendarMonth(year,month,delta);setYear(next.year);setMonth(next.month)}
  return <><PublicHero title="Race schedule" kicker="PLAN YOUR WEEKEND" description="Find your next race, practice day or special event." image={trackImages.race}/><section className="public-schedule"><div className="section-head"><h2 className="schedule-heading">Find an event</h2><div className="schedule-view-toggle" role="group" aria-label="Schedule view"><button type="button" className={view==="list"?"primary":""} aria-pressed={view==="list"} onClick={()=>setView("list")}><span aria-hidden="true">☰</span> List view</button><button type="button" className={view==="calendar"?"primary":""} aria-pressed={view==="calendar"} onClick={()=>setView("calendar")}><span aria-hidden="true">▦</span> Calendar view</button></div></div><div className="schedule-filters">{view==="list"&&<label>Show<select value={range} onChange={e=>setRange(e.target.value)}><option value="upcoming">Upcoming events</option><option value="season">Full season</option></select></label>}{view==="list"&&!upcoming&&<label>Season<select value={year} onChange={e=>{const y=+e.target.value;setYear(y);setMonth(y===currentYear?Number(today.slice(5,7))-1:3)}}>{[...new Set([year,...years])].sort((a,b)=>b-a).map(y=><option key={y}>{y}</option>)}</select></label>}<label>Event type<select value={type} onChange={e=>setType(e.target.value)}><option value="all">All events</option>{eventTypes.map(t=><option value={t} key={t}>{eventLabels[t]}</option>)}</select></label></div><ScheduleLegend events={events}/>{view==="list"&&<h2>{upcoming?"Upcoming events":year+" schedule"}</h2>}{loading?<p>Loading schedule…</p>:error?<p role="alert">{error}</p>:view==="list"?(!filtered.length&&upcoming?<div className="schedule-empty"><p>No upcoming events are currently scheduled for this selection.</p><button onClick={()=>setRange("season")}>View full season</button></div>:<EventList events={filtered}/>):<><div className="calendar-toolbar public-calendar-toolbar"><div className="calendar-month-controls"><button aria-label="Previous month" disabled={year===2000&&month===0} onClick={()=>moveMonth(-1)}>←</button><h2>{new Date(year,month).toLocaleDateString("en-US",{month:"long",year:"numeric"})}</h2><button aria-label="Next month" disabled={year===2099&&month===11} onClick={()=>moveMonth(1)}>→</button></div><button className="calendar-today" onClick={()=>{setYear(currentYear);setMonth(Number(today.slice(5,7))-1)}}>Today</button></div><div className="calendar public-calendar">{["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(d=><div key={d} className="weekday">{d}</div>)}{Array.from({length:start},(_,i)=><div key={"blank"+i}/>)}{Array.from({length:days},(_,i)=>{const date=year+"-"+String(month+1).padStart(2,"0")+"-"+String(i+1).padStart(2,"0");const dayEvents=filtered.filter(e=>e.date===date);return <div className="day" key={date}><strong>{i+1}</strong><CalendarMarkers events={dayEvents}/>{dayEvents.map(e=><div className={"calendar-event "+e.type} key={e.id}>{e.title}{e.status==="cancelled"?" (cancelled)":""}</div>)}</div>})}</div><div className="calendar-month-agenda"><h3>Events this month</h3><EventList events={filtered.filter(e=>e.date.startsWith(year+"-"+String(month+1).padStart(2,"0")+"-"))}/></div></>}<RaceDaySchedule/></section></>;
}
function Admin(){
 const [session,setSession]=useState<Session|null>(null),[error,setError]=useState(""),[tab,setTab]=useState("Schedule");
 const [revision,setRevision]=useState(0);
 useEffect(()=>{api<Session>("/api/admin/session").then(setSession).catch(()=>setError("Admin access is unavailable. Sign in through Cloudflare Access."))},[]);
 if(!session)return <section><h1>Admin</h1><p role="status">{error||"Verifying access…"}</p></section>;
 return <section className="owner-admin"><div className="admin-page-heading"><h1>KartTrack Admin</h1><p className="muted">Signed in as {session.email} · <a href="/cdn-cgi/access/logout">Sign out</a></p></div><div className="owner-tabs" aria-label="Admin sections">{["Schedule","Results","Racing Classes","Scoring","Gallery"].map(t=><button key={t} className={tab===t?"primary":""} aria-pressed={tab===t} onClick={()=>{setTab(t);setRevision(r=>r+1)}}>{t}</button>)}</div><div hidden={tab!=="Results"}><OwnerResults refresh={revision} onDriverChange={()=>setRevision(r=>r+1)}/></div><div hidden={tab!=="Schedule"}><CalendarAdmin refresh={revision} onChange={()=>setRevision(r=>r+1)}/></div><div hidden={tab!=="Racing Classes"}><ClassesAdmin refresh={revision} onChange={()=>setRevision(r=>r+1)}/></div><div hidden={tab!=="Scoring"}><ScoringAdmin refresh={revision} onChange={()=>setRevision(r=>r+1)}/></div>{tab==="Gallery"&&<GalleryAdmin/>}</section>;
}
function Home() {
 const {events,error,loading}=useEvents([currentYear,currentYear+1]);
 const upcoming=filterSchedule(events,"all",today).filter(e=>e.status==="scheduled").slice(0,3);
 return <><PublicHero home kicker="EAST LANSING • MICHIGAN" title={<>Real racing.<br/><span>Whole family.</span></>} description="Race. Practice. Compete. Experience real outdoor kart racing at East Lansing Kart Track." image={trackImages.race}><div className="hero-actions"><a className="primary" href="/schedule">Race schedule <span aria-hidden="true">→</span></a><a className="secondary" href="/info">Get racing <span aria-hidden="true">→</span></a></div></PublicHero>
 <div className="track-facts"><div><strong>0.45 MI</strong><span>Outdoor circuit</span></div><div><strong>2 LAYOUTS</strong><span>Standard &amp; S-track</span></div><div><strong>FAMILY RACING</strong><span>Junior &amp; adult classes</span></div></div>
 <section className="home-section"><p className="eyebrow">FIND YOUR NEXT RACE</p><div className="section-head"><h2>Upcoming events</h2><a className="text-action" href="/schedule">Full schedule →</a></div>{loading?<p>Loading events…</p>:error?<p role="alert">{error}</p>:<EventList events={upcoming}/>}</section>
 <FacebookFeedSection/>
 <section className="home-section"><p className="eyebrow">ON AND OFF THE TRACK</p><h2>Built for racing</h2><div className="photo-links"><PhotoLink title="Get racing" description="Classes, racing school and forms." href="/info/classes" image={trackImages.promo}/><PhotoLink title="Visit the track" description="Explore the circuit layouts and track details." href="/info/layout" image={trackImages.track}/><PhotoLink title="Race results" description="Championship standings and past seasons." href="/results" image={trackImages.lap}/></div></section>
 <div className="full-width-cta"><section><p className="eyebrow">YOUR NEXT LAP STARTS HERE</p><h2>See you at the track.</h2><p>15933 Chandler Rd · East Lansing, MI</p><a className="primary" href="/contact#directions">Get directions →</a></section></div></>;
}
export default function App() {
  const old:Record<string,string>={"/default.html":"/","/schedule.html":"/schedule","/results.html":"/results","/contact.html":"/contact"};
  const path=contentPath(old[window.location.pathname]||window.location.pathname.replace(/\/$/,"")||"/");
  const admin=path.startsWith("/admin");
  return <div className={admin?"site-shell admin-site":"site-shell public-site"}><header><a className="brand" href="/"><img className="brand-icon" src="/elkt-logo.webp" width={64} height={64} alt=""/><span><small>EAST LANSING</small><strong>KART TRACK</strong></span></a><nav aria-label="Main navigation">{links.map(([url,label])=><a key={url} href={url} aria-current={path===url?"page":url!=="/"&&path.startsWith(url+"/")?"location":undefined}>{label}</a>)}</nav>{!admin&&<a className="header-cta" href="/schedule">Race schedule →</a>}</header><a className="skip-link" href="#main-content">Skip to content</a><main id="main-content" tabIndex={-1}>{path==="/"?<Home/>:path==="/schedule"?<Schedule/>:path==="/results"?<Results/>:path.startsWith("/admin")?<Admin/>:<ContentPage path={path}/>}</main><footer><div className="footer-inner"><div><strong>{APP_NAME}</strong><p>Real racing for the whole family.</p></div><div><a href="/contact#directions">15933 Chandler Rd, East Lansing, MI</a><p><a href="mailto:info@karttrack.com">info@karttrack.com</a> · <a href="/admin">Admin</a> · <FacebookFollow/></p></div></div></footer></div>;
}
