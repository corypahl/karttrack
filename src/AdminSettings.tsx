import {useEffect,useRef,useState,type FormEvent} from "react";
import {eventLabels,eventTypes,type RaceEvent,type EventType} from "./domain";
import type {Group} from "./scoring";
const today=new Intl.DateTimeFormat("en-CA",{year:"numeric",month:"2-digit",day:"2-digit",timeZone:"America/Detroit"}).format(new Date());
const currentYear=Number(today.slice(0,4));
const dateOf=(y:number,m:number,d:number)=>String(y)+"-"+String(m+1).padStart(2,"0")+"-"+String(d).padStart(2,"0");
const dateLabel=(d:string)=>new Date(d+"T12:00:00").toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric",year:"numeric"});
type Props={refresh:number;onChange:()=>void};
async function request<T>(url:string,method="GET",body?:unknown):Promise<T>{
 const res=await fetch(url,{method,...(body===undefined?{}:{headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})});
 if(!res.ok){const err=await res.json().catch(()=>({error:"Request failed"}));throw Error(err.error||"Request failed")}
 return res.json() as Promise<T>;
}
const msg=(e:unknown)=>e instanceof Error?e.message:"Request failed";
const blank=(date:string):Omit<RaceEvent,"id">=>({date,type:"practice",title:"",start_time:null,end_time:null,notes:"",status:"scheduled",points_multiplier:1});
function Feedback({error,message}:{error:string;message:string}){return <>{error&&<p role="alert" className="admin-error">{error}</p>}{message&&<p role="status" className="admin-success">{message}</p>}</>}
function useYears(refresh:number){
 const [years,setYears]=useState([currentYear+1,currentYear]);
 useEffect(()=>{let active=true;request<number[]>("/api/seasons").then(v=>{if(active)setYears([...new Set([currentYear+1,currentYear,...v])].sort((a,b)=>b-a))}).catch(()=>{});return()=>{active=false}},[refresh]);
 return years;
}
export function CalendarAdmin({refresh,onChange}:Props){
 const [year,setYear]=useState(currentYear),[month,setMonth]=useState(Number(today.slice(5,7))-1),[selected,setSelected]=useState(today),[events,setEvents]=useState<RaceEvent[]>([]),[draft,setDraft]=useState<Omit<RaceEvent,"id">>(blank(today)),[id,setId]=useState<string|null>(null),[error,setError]=useState(""),[message,setMessage]=useState(""),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true);
 const dialog=useRef<HTMLDialogElement>(null);
 const [popupOpen,setPopupOpen]=useState(false);
 const years=useYears(refresh);
 useEffect(()=>{let active=true;setLoading(true);request<RaceEvent[]>("/api/events?year="+year).then(v=>{if(active)setEvents(v)}).catch(e=>{if(active)setError(msg(e))}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[year,refresh]);
 function pick(date:string){setSelected(date);setDraft(blank(date));setId(null);setMessage("");setError("")}
 function openDate(date:string){
  const existing=events.filter(e=>e.date===date);
  if(existing.length===1)edit(existing[0]);else pick(date);
  setPopupOpen(true);
  dialog.current?.showModal();
 }
 function closePopup(){dialog.current?.close();setPopupOpen(false)}
 function selectMonth(y:number,m:number){setYear(y);setMonth(m);pick(dateOf(y,m,1))}
 function move(delta:number){const d=new Date(year,month+delta,1);selectMonth(d.getFullYear(),d.getMonth())}
 function edit(e:RaceEvent){setSelected(e.date);setDraft(e);setId(e.id);setMessage("");setError("")}
 async function save(e:FormEvent){e.preventDefault();setBusy(true);setError("");setMessage("");try{const saved=await request<RaceEvent>("/api/admin/events"+(id?"/"+encodeURIComponent(id):""),id?"PUT":"POST",draft);setYear(Number(saved.date.slice(0,4)));setMonth(Number(saved.date.slice(5,7))-1);setSelected(saved.date);setDraft(saved);setId(saved.id);closePopup();onChange();setMessage("Event saved and published.")}catch(e){setError(msg(e))}finally{setBusy(false)}}
 async function remove(){if(!id||!window.confirm("Delete "+draft.title+" from the schedule?"))return;setBusy(true);setError("");setMessage("");try{await request("/api/admin/events/"+encodeURIComponent(id),"DELETE");setId(null);setDraft(blank(selected));closePopup();onChange();setMessage("Event deleted.")}catch(e){setError(msg(e))}finally{setBusy(false)}}
 const start=(new Date(year,month,1).getDay()+6)%7,days=new Date(year,month+1,0).getDate();
 return <div className="admin-panel"><div className="admin-section-heading"><div><h2>Schedule</h2><p>Select any date to add or edit an event.</p></div></div><div className="calendar-toolbar"><label>Season<select disabled={busy} value={year} onChange={e=>selectMonth(+e.target.value,month)}>{[...new Set([year,...years])].sort((a,b)=>b-a).map(y=><option key={y}>{y}</option>)}</select></label><div className="calendar-month-controls"><button disabled={busy||year===2000&&month===0} aria-label="Previous month" onClick={()=>move(-1)}>←</button><h2>{new Date(year,month).toLocaleDateString("en-US",{month:"long",year:"numeric"})}</h2><button disabled={busy||year===2099&&month===11} aria-label="Next month" onClick={()=>move(1)}>→</button></div><button className="calendar-today" disabled={busy} onClick={()=>{selectMonth(currentYear,Number(today.slice(5,7))-1);pick(today)}}>Today</button></div>
 {loading?<p>Loading calendar…</p>:<div className="calendar admin-calendar">{["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(d=><div key={d} className="weekday">{d}</div>)}{Array.from({length:start},(_,n)=><div key={"blank"+n}/>)}{Array.from({length:days},(_,n)=>{const date=dateOf(year,month,n+1);const dayEvents=events.filter(e=>e.date===date);return <button type="button" key={date} disabled={busy} className={"day admin-day"+(date===selected?" selected-day":"")} aria-pressed={date===selected} aria-label={dateLabel(date)+", "+dayEvents.length+" events"} onClick={()=>openDate(date)}><strong>{n+1}</strong>{dayEvents.map(e=><span className={"calendar-event "+e.type} key={e.id}>{e.title}{e.status==="cancelled"?" (cancelled)":""}</span>)}</button>})}</div>}
 <Feedback error={popupOpen?"":error} message={message}/>
 <dialog ref={dialog} className="event-popup" aria-labelledby="event-popup-heading" onCancel={e=>{if(busy)e.preventDefault()}} onClose={()=>{setPopupOpen(false);setError("")}}>
  <div className="event-popup-heading"><div><h2 id="event-popup-heading">{id?"Edit event":"Add event"}</h2><p className="muted">{dateLabel(selected)}</p></div><button type="button" aria-label="Close event editor" disabled={busy} onClick={closePopup}>✕</button></div>
  {events.some(e=>e.date===selected)&&<div className="event-popup-list"><p>Events on this date</p>{events.filter(e=>e.date===selected).map(e=><button className="edit-event" disabled={busy} key={e.id} aria-pressed={id===e.id} onClick={()=>edit(e)}>{e.title} · {eventLabels[e.type]}{e.status==="cancelled"?" (cancelled)":""} — Edit</button>)}<button type="button" disabled={busy} onClick={()=>pick(selected)}>+ Add another event</button></div>}
  <Feedback error={popupOpen?error:""} message=""/>
  <form onSubmit={save}><fieldset disabled={busy}><label>Date<input type="date" required min="2000-01-01" max="2099-12-31" value={draft.date} onChange={e=>setDraft({...draft,date:e.target.value})}/></label><label>Type<select value={draft.type} onChange={e=>{const type=e.target.value as EventType;setDraft({...draft,type,points_multiplier:type==="points"?draft.points_multiplier:1})}}>{eventTypes.map(t=><option key={t} value={t}>{eventLabels[t]}</option>)}</select></label><label>Title<input required maxLength={160} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label></fieldset><div className="event-popup-actions"><button className="primary" disabled={busy}>{busy?"Saving…":"Save event"}</button><button type="button" disabled={busy} onClick={closePopup}>Cancel</button>{id&&<button className="delete-button" type="button" disabled={busy} onClick={()=>void remove()}>Delete event</button>}</div></form>
 </dialog></div>;
}
export function ClassesAdmin({refresh,onChange}:Props){
 const [year,setYear]=useState(currentYear),[groups,setGroups]=useState<Group[]>([]),[name,setName]=useState(""),[editId,setEditId]=useState(""),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(""),[message,setMessage]=useState("");
 const years=useYears(refresh);
 useEffect(()=>{let active=true;setLoading(true);request<Group[]>("/api/admin/results").then(g=>{if(active)setGroups(g)}).catch(e=>{if(active)setError(msg(e))}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[refresh]);
 const classes=groups.filter(g=>g.year===year),previous=groups.filter(g=>g.year<year).map(g=>g.year).sort((a,b)=>b-a)[0];
 function reset(){setName("");setEditId("");setError("");setMessage("")}
 async function mutate(url:string,method:string,body:unknown,success:string){setBusy(true);setError("");setMessage("");try{await request(url,method,body);setName("");setEditId("");onChange();setMessage(success)}catch(e){setError(msg(e))}finally{setBusy(false)}}
 function save(e:FormEvent){e.preventDefault();void mutate(editId?"/api/admin/classes/"+year+"/"+encodeURIComponent(editId):"/api/admin/results/classes",editId?"PUT":"POST",{year,name},editId?"Class updated.":"Class added.")}
 return <div className="admin-panel"><div className="admin-section-heading"><div><h2>Racing Classes</h2><p>Manage the classes for each racing season.</p></div><label>Season<select value={year} disabled={busy} onChange={e=>{setYear(+e.target.value);reset()}}>{years.map(y=><option key={y}>{y}</option>)}</select></label></div><Feedback error={error} message={message}/><div className="admin-grid classes-grid"><div className="admin-surface"><h3>Season classes</h3>{loading?<p>Loading classes…</p>:!classes.length?<p className="admin-empty">No classes for this season. Add a class using the form.</p>:<div className="class-list">{classes.map(g=><div className="class-row" key={g.class_id}><strong>{g.name}</strong>{g.historical?<span className="muted">Historical</span>:<div className="controls"><button disabled={busy} onClick={()=>{setEditId(g.class_id);setName(g.name);setMessage("");setError("")}}>Edit</button><button disabled={busy} className="delete-button" onClick={()=>{if(window.confirm("Delete "+g.name+" from "+year+"?"))void mutate("/api/admin/classes/"+year+"/"+encodeURIComponent(g.class_id),"DELETE",undefined,"Class deleted.")}}>Delete</button></div>}</div>)}</div>}{!loading&&!classes.length&&previous&&<button disabled={busy} onClick={()=>{if(window.confirm("Copy classes from "+previous+" to "+year+"?"))void mutate("/api/admin/results/start-season","POST",{year,from:previous,copy_drivers:false},"Classes copied.")}}>Copy classes from {previous}</button>}</div><form onSubmit={save}><h3>{editId?"Edit racing class":"Add racing class"}</h3><label>Class name<input required maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></label><button className="primary" disabled={busy}>{editId?"Save class":"Add class"}</button>{editId&&<button type="button" onClick={reset}>Cancel</button>}</form></div></div>;
}
type Rules={count:number;mixed:boolean;historical:boolean;groups:Group[]};
export function ScoringAdmin({refresh,onChange}:Props){
 const [year,setYear]=useState(currentYear),[rules,setRules]=useState<Rules|null>(null),[mode,setMode]=useState("all"),[count,setCount]=useState(11),[busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
 const years=useYears(refresh);
 useEffect(()=>{let active=true;setRules(null);request<Rules>("/api/admin/scoring/"+year).then(r=>{if(active){setRules(r);setMode(r.count===0?"all":"top");setCount(r.count||11)}}).catch(e=>{if(active)setError(msg(e))});return()=>{active=false}},[year,refresh]);
 async function save(e:FormEvent){e.preventDefault();if(rules?.groups.some(g=>g.published)&&!window.confirm("Update scoring for all classes in "+year+"? Published standings will be recalculated."))return;setBusy(true);setError("");setMessage("");try{await request("/api/admin/scoring/"+year,"PUT",{count:mode==="all"?0:count});onChange();setMessage("Scoring saved. Standings updated.")}catch(e){setError(msg(e))}finally{setBusy(false)}}
 return <div className="admin-panel"><div className="admin-section-heading"><div><h2>Scoring</h2><p>Set the championship scoring rule for each season.</p></div><label>Season<select value={year} disabled={busy} onChange={e=>{setYear(+e.target.value);setError("");setMessage("")}}>{years.map(y=><option key={y}>{y}</option>)}</select></label></div><Feedback error={error} message={message}/>{!rules?<p>Loading scoring…</p>:<form className="scoring-form" onSubmit={save}><h3>Championship scoring</h3><p>Applies to all racing classes in the selected season.</p>{rules.historical&&<p>Historical scoring is locked to preserve published results.</p>}{rules.mixed&&<p>Classes currently have different rules. Saving will apply one rule to every class in this season.</p>}<fieldset disabled={busy||rules.historical}><legend>Which races count?</legend><label className="scoring-option"><input type="radio" name="scoring-mode" checked={mode==="all"} onChange={()=>setMode("all")}/> Count All Races</label><label className="scoring-option"><input type="radio" name="scoring-mode" checked={mode==="top"} onChange={()=>setMode("top")}/> Count Top X Races</label>{mode==="top"&&<label>Number of races<input type="number" required min="1" max="100" value={count} onChange={e=>setCount(+e.target.value)}/></label>}</fieldset><button className="primary" disabled={busy||rules.historical}>Save scoring</button>{rules.mixed&&<div>{rules.groups.map(g=><p key={g.class_id}>{g.name}: {g.scores_counted===0?"All races":"Top "+g.scores_counted+" races"}</p>)}</div>}</form>}</div>;
}
