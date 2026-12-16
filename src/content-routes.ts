import manifest from "./legacy-assets.json";
import snapshot from "./legacy-media-status.json";
export const contentLinks=[
 {group:"racing",path:"/info/classes",title:"Racing classes",description:"Age groups, engines, tires and minimum weights.",legacy:"/class.html"},
 {group:"racing",path:"/info/school",title:"Racing school",description:"Personalized driving lessons and chassis setup.",legacy:"/school.html"},
 {group:"racing",path:"/info/forms",title:"Forms",description:"Parental consent and archived documents.",legacy:"/forms.html"},
 {group:"racing",path:"/info/motorcycles",title:"Motorcycles",description:"Open practice, rider gear and technical requirements.",legacy:"/motorcycles.html"},
 {group:"track",path:"/info/layout",title:"Track layout",description:"Circuit diagrams, aerial view and starting gear ratios.",legacy:"/track.html"},
 {group:"track",path:"/info/directions",title:"Directions",description:"Track address and routes from nearby cities.",legacy:"/directions.html"},
 {group:"track",path:"/info/photos",title:"Photos",description:"Banquet of Champions and historical racing galleries.",legacy:"/photogallery.html"},
 {group:"track",path:"/info/videos",title:"Videos",description:"A lap around ELKT and archived promotional videos.",legacy:"/video.html"},
] as const;
const aliases:Record<string,string>=Object.fromEntries(contentLinks.flatMap(p=>[[p.legacy,p.path],["/"+p.group+p.path.slice("/info".length),p.path]]));
Object.assign(aliases,{"/racing":"/info","/track":"/info","/aerial1.html":"/info/layout","/track1.html":"/info/layout","/track2.html":"/info/layout","/photo.html":"/info/photos","/photo2.html":"/info/photos","/photo3.html":"/info/photos","/photo4.html":"/info/photos","/photo5.html":"/info/photos","/photo6.html":"/info/photos"});
export function contentPath(path:string){return aliases[path]??path}
export function mediaUrl(path:string,bundled=snapshot.bundled){
 if(!manifest.paths.includes(path))throw Error("Unknown legacy asset");
 return (bundled?"/legacy-media/":"https://karttrack.com/")+path.split("/").map(encodeURIComponent).join("/");
}
