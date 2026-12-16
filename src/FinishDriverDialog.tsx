import {useEffect,useRef,useState,type FormEvent} from "react";
import {findAvailableDrivers,hasMatchingName,type DirectoryDriver,type RegisterDriverInput,type RegisteredDriver} from "./driver-registration";
export function FinishDriverDialog({directory,registered,disabled,position,onRegister,onClose}:{directory:DirectoryDriver[];registered:ReadonlySet<string>;disabled:boolean;position:number|null;onRegister:(input:RegisterDriverInput)=>Promise<RegisteredDriver>;onClose:(entryId?:string)=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [name,setName]=useState(""),[kart,setKart]=useState(""),[driverId,setDriverId]=useState(""),[duplicate,setDuplicate]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 useEffect(()=>{const node=dialog.current;if(node&&!node.open)node.showModal();return()=>{node?.close()}},[]);
 const matches=findAvailableDrivers(directory,registered,name),sameName=hasMatchingName(directory,name);
 function close(entryId?:string){dialog.current?.close();onClose(entryId)}
 async function submit(e:FormEvent){
  e.preventDefault();if(busy||disabled)return;setBusy(true);setError("");
  try{const result=await onRegister({driver_id:driverId||undefined,name,kart_number:kart,confirm_duplicate:duplicate});close(result.id)}catch(e){setError(e instanceof Error?e.message:"Could not add driver")}finally{setBusy(false)}
 }
 return <dialog ref={dialog} className="event-popup finish-driver-popup" aria-labelledby="finish-driver-heading" onCancel={e=>{e.preventDefault();if(!busy)close()}}>
 <div className="event-popup-heading"><div><h2 id="finish-driver-heading">Add driver</h2><p className="muted">{position===null?"Register a driver for this class":"Register and assign to finish "+position}</p></div><button type="button" aria-label="Close driver editor" disabled={busy} onClick={()=>close()}>✕</button></div>
 {error&&<p role="alert" className="admin-error">{error}</p>}
 <form onSubmit={submit}><fieldset disabled={busy||disabled}><label>Driver name<input required maxLength={120} value={name} onChange={e=>{setName(e.target.value);setDriverId("");setDuplicate(false)}}/></label>
 {matches.length>0&&<div className="driver-matches">{matches.map(d=><button key={d.id} type="button" className={driverId===d.id?"primary":""} aria-pressed={driverId===d.id} onClick={()=>{setName(d.name);setDriverId(d.id);setDuplicate(false)}}>{d.name} · last raced {d.last_year??"—"}</button>)}</div>}
 {!driverId&&<p className="muted">Select an existing driver above to reuse their record, or enter a new driver's name.</p>}
 {!driverId&&sameName&&<label className="double-points-option"><input type="checkbox" checked={duplicate} onChange={e=>setDuplicate(e.target.checked)}/> This is a different person with the same name</label>}
 <label>Kart number<input maxLength={30} value={kart} onChange={e=>setKart(e.target.value)}/></label></fieldset>
 <div className="event-popup-actions"><button className="primary" disabled={busy||disabled||!name.trim()||(!driverId&&sameName&&!duplicate)}>{busy?"Adding…":"Add driver"}</button><button type="button" disabled={busy} onClick={()=>close()}>Cancel</button></div></form></dialog>;
}
