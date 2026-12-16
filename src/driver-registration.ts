export type DirectoryDriver={id:string;name:string;entries:number;last_year:number|null;aliases:string[]};
export type RegisterDriverInput={driver_id?:string;name:string;kart_number:string;confirm_duplicate:boolean};
export type RegisteredDriver={id:string;driver_id:string;name:string;kart_number:string};
export function findAvailableDrivers(directory:readonly DirectoryDriver[],registered:ReadonlySet<string>,search:string){
 const query=search.trim().toLowerCase().replace(/\s+/g," ");
 if(!query)return [];
 return directory.filter(d=>!registered.has(d.id)&&[d.name,...d.aliases].some(n=>n.toLowerCase().replace(/\s+/g," ").includes(query))).slice(0,12);
}
export function hasMatchingName(directory:readonly DirectoryDriver[],name:string){
 const norm=(s:string)=>s.trim().toLowerCase().replace(/\s+/g," ");
 return directory.some(d=>[d.name,...d.aliases].some(n=>norm(n)===norm(name)));
}
