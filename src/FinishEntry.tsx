import {useEffect,useState} from "react";
import type {RaceEvent} from "./domain";
import type {Standing} from "./scoring";
import {FinishDriverDialog} from "./FinishDriverDialog";
import type {DirectoryDriver,RegisterDriverInput,RegisteredDriver} from "./driver-registration";
import {displayKart} from "./results-display";
import {buildFinishChanges,finishPoints,validateFinishRules,type FinishRules,type FinishRow} from "./finish-scoring";
type Change={entry_id:string;event_id:string;value:string};
export function FinishEntry({year,event,drivers,directory,onRegister,disabled,onStage,onDirtyChange,refresh}:{year:number;event:RaceEvent;drivers:Standing[];directory:DirectoryDriver[];onRegister:(input:RegisterDriverInput)=>Promise<RegisteredDriver>;disabled:boolean;onStage:(changes:Change[])=>void;onDirtyChange:(dirty:boolean)=>void;refresh:number}){
 const [rules,setRules]=useState<FinishRules|null>(null),[error,setError]=useState(""),[entryCount,setEntryCount]=useState(""),[positions,setPositions]=useState<FinishRow[]>([]);
 const [addAt,setAddAt]=useState<number|null|undefined>(undefined);
 const registered=new Set(drivers.flatMap(d=>d.driver_id?[d.driver_id]:[]));
 const count=Number(entryCount);
 const validCount=Number.isInteger(count)&&count>=1&&count<=80;
 useEffect(()=>{let active=true;setRules(null);setError("");fetch("/api/admin/scoring/"+year+"/finish-points").then(async r=>{if(!r.ok)throw Error("Could not load finishing points. Check Scoring settings.");const rules=validateFinishRules(await r.json());if(!rules)throw Error("Invalid finishing points configuration.");return rules}).then(v=>{if(active)setRules(v)}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[year,refresh]);
 function updateCount(value:string){
  setEntryCount(value);onDirtyChange(true);
  const n=Number(value);if(!Number.isInteger(n)||n<1||n>80)return;
  setPositions(old=>Array.from({length:n},(_,i)=>old[i]??{entryId:"",override:""}));
 }
 function updateRow(i:number,row:FinishRow){setPositions(old=>old.map((v,j)=>j===i?row:v));onDirtyChange(true)}
 const changes=rules&&validCount?buildFinishChanges(positions,rules,count,event.points_multiplier,event.id):null;
 const selected=positions.filter(v=>v.entryId).length;
 return <div className="finish-entry admin-surface"><h3>Enter finishing order</h3><p>Confirm the total race entries, then select drivers in finishing order. Points include the entry bonus and the scheduled race multiplier.</p>{error&&<p role="alert" className="admin-error">{error}</p>}{!rules&&!error&&<p>Loading scoring rules…</p>}
 <div className="finish-controls"><label>Total entries<input type="number" min="1" max="80" step="1" placeholder="e.g. 10" value={entryCount} disabled={disabled} onChange={e=>updateCount(e.target.value)}/></label><div><strong>Race multiplier</strong><p>{event.points_multiplier===2?"Double points (2×)":"Normal points (1×)"}</p></div>{rules&&<div><strong>Entry bonus</strong><p>{rules.entryBonus} point(s) per entry</p></div>}</div>
 <p className="muted">The entry count may differ from the number of finishers. Leave unassigned positions blank. For DNS, DNF, DQ or special penalties, enter the official awarded points or status in manual points mode; no automatic exception rules are assumed.</p>
 <div className="controls"><button type="button" disabled={disabled} onClick={()=>setAddAt(null)}>+ Add driver</button>{!drivers.length&&<span className="muted">No drivers registered in this class yet.</span>}</div>
 {validCount&&rules&&positions.length===count&&<div className="finish-list"><div className="finish-list-heading" aria-hidden="true"><span>Finish</span><span>Driver</span><span>Calculated points</span><span>Override (optional)</span></div><ol className="finish-list-rows">{positions.map((row,i)=>{
  const calculated=finishPoints(rules,i+1,count,event.points_multiplier);
  return <li key={i} className="finish-row"><strong className="finish-rank"><span className="mobile-field-label">Finish </span>{i+1}</strong><label className="finish-driver"><span className="mobile-field-label">Driver</span><select aria-label={"Driver finishing "+(i+1)} value={row.entryId} disabled={disabled} onChange={e=>{if(e.target.value==="__add_driver__")setAddAt(i);else updateRow(i,{entryId:e.target.value,override:""})}}><option value="">Select driver</option>{drivers.filter(d=>d.id===row.entryId||!positions.some(v=>v.entryId===d.id)).map(d=><option key={d.id} value={d.id}>{displayKart(d.kart_number)?displayKart(d.kart_number)+" · ":""}{d.name}</option>)}<option value="__add_driver__">+ Add driver…</option></select></label><div className="finish-calculated"><span className="mobile-field-label">Calculated points</span><strong>{calculated??"Manual points needed"}</strong></div><label className="finish-override"><span className="mobile-field-label">Override (optional)</span><input aria-label={"Override points for finish "+(i+1)} type="number" step="1" min="0" max="1000000" value={row.override} disabled={disabled||!row.entryId} placeholder={calculated===null?"Required":"Optional"} onChange={e=>updateRow(i,{...row,override:e.target.value})}/></label></li>})}</ol></div>}
 <div className="controls finish-review"><button type="button" className="primary" disabled={disabled||!changes} onClick={()=>{if(!changes)return;if(selected<count&&!window.confirm("Only "+selected+" of "+count+" positions have drivers. Continue with selected drivers only?"))return;onStage(changes);onDirtyChange(false)}}>Review calculated points</button><span className="muted">{selected} drivers selected</span></div><p className="muted">Review and adjust in the points grid, then save and publish. Existing scores for unselected drivers are not changed.</p>
 {addAt!==undefined&&<FinishDriverDialog directory={directory} registered={registered} disabled={disabled} position={addAt===null?null:addAt+1} onRegister={onRegister} onClose={entryId=>{if(entryId&&addAt!==null&&addAt!==undefined)updateRow(addAt,{entryId,override:""});setAddAt(undefined)}}/>}
 </div>;
}
