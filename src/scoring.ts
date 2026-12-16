import { championshipTotal } from "./domain";
export type Group = {year:number; class_id:string; name:string; scores_counted:number; published:number; historical:number; locked?:number; archived?:number};
export type Round = {id:string; ordinal:number; label:string; event_id?:string|null};
export type Entry = {id:string; driver_id?:string; name:string; kart_number:string; source_row:number|null; published_total:number|null; published_total_raw:string|null};
export type Cell = {round_id:string; entry_id:string; points:number|null; raw:string};
export type Standing = Entry & {total:number; calculated:number; dropped:string[]; scores:Record<string,Cell>; rank:number};
export type ResultsData = {group:Group; rounds:Round[]; entries:Standing[]};
export function standings(entries:Entry[], rounds:Round[], cells:Cell[], count:number, historical:boolean):Standing[] {
  const ordered=entries.map(entry=>{
    const scores=Object.fromEntries(cells.filter(c=>c.entry_id===entry.id).map(c=>[c.round_id,c]));
    const numeric=rounds.filter(r=>scores[r.id]?.points!=null).sort((a,b)=>scores[b.id].points!-scores[a.id].points!||a.ordinal-b.ordinal);
    const effectiveCount=count===0?numeric.length:count;
    const calculated=championshipTotal(numeric.map(r=>scores[r.id].points),effectiveCount);
    return {...entry,scores,calculated,total:historical&&entry.published_total!==null?entry.published_total:calculated,dropped:numeric.slice(effectiveCount).map(r=>r.id),rank:0};
  }).sort((a,b)=>b.total-a.total||(a.source_row??Number.MAX_SAFE_INTEGER)-(b.source_row??Number.MAX_SAFE_INTEGER)||a.name.localeCompare(b.name));
  return ordered.map((entry,i)=>({...entry,rank:i>0&&ordered[i-1].total===entry.total?ordered.findIndex(x=>x.total===entry.total)+1:i+1}));
}
export function parseScore(value:unknown):{points:number|null;raw:string}|null {
  if(typeof value==="number"&&Number.isSafeInteger(value)&&value>=0&&value<=1000000)return {points:value,raw:String(value)};
  if(typeof value==="string"&&value.trim().length>0&&value.trim().length<=40&&!/^\d+$/.test(value.trim()))return {points:null,raw:value.trim()};
  return null;
}
