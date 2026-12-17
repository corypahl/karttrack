export const classSpecFields=[
 {key:"cycle",label:"Engine cycle",max:40,placeholder:"e.g. 4-cycle"},
 {key:"age",label:"Age / eligibility",max:120,placeholder:"e.g. 8–12 years"},
 {key:"weight",label:"Minimum weight",max:120,placeholder:"e.g. 265 lbs"},
 {key:"engine",label:"Engine / slide",max:240,placeholder:"e.g. Green slide"},
 {key:"tires",label:"Tires",max:240,placeholder:"e.g. MG Reds 4.60×5"},
 {key:"engine_weights",label:"Engine-specific weights",max:2000,placeholder:"One engine and weight per line"},
 {key:"notes",label:"Additional requirements",max:2000,placeholder:"Eligibility exceptions or technical notes"},
] as const;
export type ClassSpecs=Record<(typeof classSpecFields)[number]["key"],string>;
export type RacingClass={year:number;class_id:string;name:string;specs:ClassSpecs};
export function emptyClassSpecs():ClassSpecs{return {cycle:"",age:"",weight:"",engine:"",tires:"",engine_weights:"",notes:""}}
export function validateClassSpecs(value:unknown):ClassSpecs|null{
 if(!value||typeof value!=="object"||Array.isArray(value))return null;
 const input=value as Record<string,unknown>,out=emptyClassSpecs();
 if(Object.keys(input).some(k=>!classSpecFields.some(f=>f.key===k)))return null;
 for(const field of classSpecFields){
  const v=input[field.key];
  if(v===undefined)continue;
  if(typeof v!=="string"||v.length>field.max)return null;
  out[field.key]=v.trim();
 }
 return out;
}
export function readClassSpecs(raw:string):ClassSpecs{
 try{return validateClassSpecs(JSON.parse(raw))??emptyClassSpecs()}catch{return emptyClassSpecs()}
}
export function defaultClassYear(years:number[],current:number):number{
 const sorted=[...new Set(years)].sort((a,b)=>b-a);
 return sorted.find(y=>y<=current)??sorted.at(-1)??current;
}
export function hasClassSpecs(specs:ClassSpecs){return classSpecFields.some(f=>!!specs[f.key])}
