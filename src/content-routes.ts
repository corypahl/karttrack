import manifest from "./legacy-assets.json";
import snapshot from "./legacy-media-status.json";
export const contentLinks=[
 {group:"racing",path:"/racing/classes",title:"Racing classes",description:"Age groups, engines, tires and minimum weights.",legacy:"/class.html"},
 {group:"racing",path:"/racing/school",title:"Racing school",description:"Personalized driving lessons and chassis setup.",legacy:"/school.html"},
 {group:"racing",path:"/racing/forms",title:"Forms",description:"Parental consent and archived documents.",legacy:"/forms.html"},
 {group:"racing",path:"/racing/motorcycles",title:"Motorcycles",description:"Open practice, rider gear and technical requirements.",legacy:"/motorcycles.html"},
 {group:"track",path:"/track/layout",title:"Track layout",description:"Circuit diagrams, aerial view and starting gear ratios.",legacy:"/track.html"},
 {group:"track",path:"/track/directions",title:"Directions",description:"Track address and routes from nearby cities.",legacy:"/directions.html"},
 {group:"track",path:"/track/photos",title:"Photos",description:"Banquet of Champions and historical racing galleries.",legacy:"/photogallery.html"},
 {group:"track",path:"/track/videos",title:"Videos",description:"A lap around ELKT and archived promotional videos.",legacy:"/video.html"},
] as const;
const aliases:Record<string,string>=Object.fromEntries(contentLinks.map(p=>[p.legacy,p.path]));
Object.assign(aliases,{"/aerial1.html":"/track/layout","/track1.html":"/track/layout","/track2.html":"/track/layout","/photo.html":"/track/photos","/photo2.html":"/track/photos","/photo3.html":"/track/photos","/photo4.html":"/track/photos","/photo5.html":"/track/photos","/photo6.html":"/track/photos"});
export function contentPath(path:string){return aliases[path]??path}
export function mediaUrl(path:string,bundled=snapshot.bundled){
 if(!manifest.paths.includes(path))throw Error("Unknown legacy asset");
 return (bundled?"/legacy-media/":"https://karttrack.com/")+path.split("/").map(encodeURIComponent).join("/");
}
