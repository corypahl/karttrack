export type FinishRules={basePoints:number[];entryBonus:number};
export const DEFAULT_FINISH_RULES:FinishRules={basePoints:[200,175,155,140,130,120,110,100,90,80,75,70,65,60,55,50,45],entryBonus:1};
const whole=(value:unknown,max:number):value is number=>typeof value==="number"&&Number.isSafeInteger(value)&&value>=0&&value<=max;
export function validateFinishRules(value:unknown):FinishRules|null{
 if(!value||typeof value!=="object")return null;
 const x=value as Record<string,unknown>;
 if(!Array.isArray(x.basePoints)||!x.basePoints.length||x.basePoints.length>80||!x.basePoints.every(v=>whole(v,100000))||!whole(x.entryBonus,1000))return null;
 return {basePoints:[...x.basePoints],entryBonus:x.entryBonus};
}
export function finishPoints(rules:FinishRules,position:number,entries:number,multiplier:number):number|null{
 if(!Number.isInteger(entries)||entries<1||entries>80||!Number.isInteger(position)||position<1||position>entries||position>rules.basePoints.length||(multiplier!==1&&multiplier!==2))return null;
 return (rules.basePoints[position-1]+rules.entryBonus*entries)*multiplier;
}
export type FinishRow={entryId:string;override:string};
export function buildFinishChanges(rows:readonly FinishRow[],rules:FinishRules,entries:number,multiplier:number,eventId:string){
 if(!eventId||!Number.isInteger(entries)||entries<1||entries>80||rows.length!==entries)return null;
 const used=new Set<string>(),changes:{entry_id:string;event_id:string;value:string}[]=[];
 for(let i=0;i<rows.length;i++){
  const row=rows[i];if(!row.entryId)continue;
  if(used.has(row.entryId))return null;used.add(row.entryId);
  const calculated=finishPoints(rules,i+1,entries,multiplier);
  const override=row.override.trim();
  if(override&&(!/^\d+$/.test(override)||!whole(Number(override),1000000)))return null;
  if(!override&&calculated===null)return null;
  changes.push({entry_id:row.entryId,event_id:eventId,value:override?String(Number(override)):String(calculated)});
 }
 return changes.length?changes:null;
}
