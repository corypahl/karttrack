import {useEffect,useRef,useState} from "react";
import {facebookPageUrl,facebookEmbedUrl,facebookEmbedWidth} from "./facebook";

export function FacebookFollow({className}:{className?:string}){
 return <a className={className} href={facebookPageUrl} target="_blank" rel="noopener noreferrer">Follow us on Facebook ↗</a>;
}

export function FacebookFeedSection(){
 const container=useRef<HTMLDivElement>(null);
 const [width,setWidth]=useState(0);
 useEffect(()=>{
  const element=container.current;
  if(!element)return;
  const resize=()=>setWidth(facebookEmbedWidth(element.clientWidth));
  resize();
  const observer=new ResizeObserver(resize);
  observer.observe(element);
  return()=>observer.disconnect();
 },[]);
 return <section className="home-section facebook-section" aria-labelledby="facebook-title">
  <p className="eyebrow">TRACK NEWS &amp; ANNOUNCEMENTS</p>
  <h2 id="facebook-title">Latest from the Track</h2>
  <div className="facebook-layout">
   <div className="content-card facebook-intro">
    <p className="eyebrow">STAY CONNECTED</p>
    <h3>Don't miss a lap.</h3>
    <p>Follow East Lansing Kart Track for race announcements, weather updates, event reminders and photos.</p>
    <FacebookFollow className="primary"/>
    <div className="facebook-quick-links">
     <a href="/info/photos">Explore our photo gallery →</a>
     <a href="/schedule">View upcoming races →</a>
    </div>
    <p className="facebook-note">If the timeline is unavailable, visit our Facebook page directly for the latest updates.</p>
   </div>
   <div className="facebook-frame-wrap" ref={container}>
    {width>=180&&<iframe key={width} className="facebook-frame" title="East Lansing Kart Track Facebook timeline" src={facebookEmbedUrl(width)} width={width} height={540} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allow="encrypted-media; picture-in-picture; web-share"/>}
   </div>
  </div>
 </section>
}
