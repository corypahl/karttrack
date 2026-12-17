import manifest from "./legacy-assets.json";
import snapshot from "./legacy-media-status.json";
export const contentLinks=[
 {group:"racing",path:"/info/classes",title:"Racing classes",description:"Age groups, engines, tires and minimum weights.",legacy:"/class.html"},
 {group:"racing",path:"/info/school",title:"Racing school",description:"Personalized driving lessons and chassis setup.",legacy:"/school.html"},
 {group:"forms",path:"/info/forms",title:"Forms",description:"Download the parental consent form.",legacy:"/forms.html"},
 {group:"racing",path:"/info/motorcycles",title:"Motorcycles",description:"Open practice, rider gear and technical requirements.",legacy:"/motorcycles.html"},
 {group:"racing",path:"/info/layout",title:"Track layout",description:"Circuit diagrams, aerial view and starting gear ratios.",legacy:"/track.html"},
 {group:"media",path:"/info/photos",title:"Gallery",description:"Race day photo albums and historical racing galleries.",legacy:"/photogallery.html"},
] as const;
export type InfoGroup=(typeof contentLinks)[number]["group"];
export const infoGroups=[{id:"racing",label:"Racing"},{id:"forms",label:"Forms"},{id:"media",label:"Media"}] as const;
const aliases:Record<string,string>=Object.fromEntries(contentLinks.map(p=>[p.legacy,p.path]));
Object.assign(aliases,{"/racing/classes":"/info/classes","/racing/school":"/info/school","/racing/forms":"/info/forms","/racing/motorcycles":"/info/motorcycles","/track/layout":"/info/layout","/track/photos":"/info/photos","/track/videos":"/info/photos","/info/videos":"/info/photos","/video.html":"/info/photos","/gallery":"/info/photos","/info/directions":"/contact","/track/directions":"/contact","/directions.html":"/contact","/racing":"/info","/track":"/info","/aerial1.html":"/info/layout","/track1.html":"/info/layout","/track2.html":"/info/layout","/photo.html":"/info/photos","/photo2.html":"/info/photos","/photo3.html":"/info/photos","/photo4.html":"/info/photos","/photo5.html":"/info/photos","/photo6.html":"/info/photos"});
export function contentPath(path:string){return aliases[path]??path}
export function mediaUrl(path:string,bundled=snapshot.bundled){
 if(!manifest.paths.includes(path))throw Error("Unknown legacy asset");
 return (bundled?"/legacy-media/":"https://karttrack.com/")+path.split("/").map(encodeURIComponent).join("/");
}
