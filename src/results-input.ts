import {parseScore} from "./scoring";
export const validYear=(v:unknown):v is number=>typeof v==="number"&&Number.isInteger(v)&&v>=2000&&v<=2099;
type Change={entry_id:string;event_id:string;score:ReturnType<typeof parseScore>};
export function parseGrid(input:unknown, roundKey:"event_id"|"round_id"="event_id"):{changes:Change[]}|null {
 if(!input||typeof input!=="object")return null;
 const list=(input as Record<string,unknown>).changes;
 if(!Array.isArray(list)||list.length<1||list.length>80)return null;
 const changes:Change[]=[],seen=new Set<string>();
 for(const item of list){
   if(!item||typeof item!=="object"||typeof item.entry_id!=="string"||!item.entry_id||typeof item[roundKey]!=="string"||!item[roundKey])return null;
   const key=JSON.stringify([item.entry_id,item[roundKey]]);if(seen.has(key))return null;seen.add(key);
   let value:unknown=item.value;
   if(typeof value==="string"){
     value=value.trim();
     if(value==="")value=null;
     else if(typeof value==="string"&&/^\d+$/.test(value))value=Number(value);
     else if(typeof value==="string"&&["DNF","DNS","DQ","DSQ"].includes(value.toUpperCase()))value=value.toUpperCase();
     else return null;
   }
   const score=value===null?null:parseScore(value);
   if(value!==null&&!score)return null;
   changes.push({entry_id:item.entry_id,event_id:item[roundKey],score});
 }
 return {changes};
}
