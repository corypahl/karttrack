import {useEffect,useState} from "react";
type Status={archived:boolean;locked:boolean};
export function useSeasonLock(year:number,refresh:number){
 const [state,setState]=useState<{year:number;status:Status}|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const path="/api/admin/seasons/"+year+"/edit-lock";
 useEffect(()=>{let active=true;setError("");fetch(path).then(async r=>{if(!r.ok)throw Error("Could not load season lock");return r.json() as Promise<Status>}).then(status=>{if(active)setState({year,status})}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[year,refresh,path]);
 const status=state?.year===year?state.status:null;
 async function toggle(unlocked:boolean,onChange:()=>void){
   if(!window.confirm(unlocked?"Unlock "+year+" for editing? Corrections may change published standings.":"Lock "+year+" to prevent further edits?"))return;
   setBusy(true);setError("");
   try{const res=await fetch(path,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({unlocked})});const result=await res.json();if(!res.ok)throw Error(result.error||"Could not change season lock");setState({year,status:result});onChange()}catch(e){setError(e instanceof Error?e.message:"Could not change season lock")}finally{setBusy(false)}
 }
 return {status,busy,error,toggle};
}
export function SeasonLock({lock,year,onChange,disabled=false}:{lock:ReturnType<typeof useSeasonLock>;year:number;onChange:()=>void;disabled?:boolean}){
 return <>{lock.error&&<p role="alert" className="admin-error">{lock.error}</p>}{lock.status?.archived&&<div className="season-lock"><div><strong>{year} season — {lock.status.locked?"Locked":"Unlocked"}</strong><p>{lock.status.locked?"Unlock to make corrections to classes or results.":"Historical records can now be edited. Lock the season again when finished."}</p></div><button disabled={disabled||lock.busy} className={lock.status.locked?"primary":""} onClick={()=>void lock.toggle(lock.status!.locked,onChange)}>{lock.status.locked?"Unlock season":"Lock season"}</button></div>}</>;
}
