import {mediaUrl,contentPath} from "./content-routes";
// Use the track's own archived media, not a competing venue's branding or imagery.
export const trackImages={race:"images/kart_spot1.jpg",track:"images/aerial1.jpg",school:"images/racing_line.jpg",lap:"images/elkt-one-lap.jpg",promo:"images/kart_spot2.jpg"} as const;
export function publicImage(path:string){return mediaUrl(path)}
export function pageImage(path:string):string{
 path=contentPath(path);
 if(path.startsWith("/info/layout")||path.startsWith("/info/directions")||path==="/info"||path==="/contact")return trackImages.track;
 if(path.startsWith("/info/school"))return trackImages.school;
 if(path.startsWith("/info/videos"))return trackImages.lap;
 if(path.startsWith("/info/photos"))return "Photo/IMG_5287.jpg";
 return trackImages.race;
}
export function heroStyle(path:string){return {backgroundImage:'linear-gradient(90deg, rgba(8,10,13,.94) 0%, rgba(8,10,13,.76) 40%, rgba(8,10,13,.28) 100%), linear-gradient(0deg, rgba(8,10,13,.68), transparent 60%), url("'+publicImage(path)+'")'}}
