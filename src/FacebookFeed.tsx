import {useEffect,useState} from "react";
import {fallbackFacebookUrl,facebookLink,type FacebookFeed} from "./facebook";

type FeedResponse=FacebookFeed&{pageUrl:string};
export function FacebookFollow({className}:{className?:string}){
 const [url,setUrl]=useState(fallbackFacebookUrl);
 useEffect(()=>{const controller=new AbortController();fetch("/api/facebook",{signal:controller.signal}).then(r=>r.ok?r.json():null).then(data=>{if(data)setUrl(facebookLink(data.pageUrl)??fallbackFacebookUrl)}).catch(()=>{});return()=>controller.abort()},[]);
 return <a className={className} href={url} target="_blank" rel="noopener noreferrer">Follow us on Facebook ↗</a>;
}
export function FacebookFeedSection(){
 const [feed,setFeed]=useState<FeedResponse|null>(null);
 const [loading,setLoading]=useState(true);
 useEffect(()=>{
  const controller=new AbortController();
  fetch("/api/facebook",{signal:controller.signal}).then(r=>r.ok?r.json():null).then(data=>{if(!controller.signal.aborted)setFeed(data)}).catch(()=>{}).finally(()=>{if(!controller.signal.aborted)setLoading(false)});
  return()=>controller.abort();
 },[]);
 const url=facebookLink(feed?.pageUrl)??fallbackFacebookUrl;
 const posts=Array.isArray(feed?.posts)?feed.posts.slice(0,3):[];
 return <section className="home-section facebook-section" aria-labelledby="facebook-title">
  <p className="eyebrow">TRACK NEWS &amp; ANNOUNCEMENTS</p>
  <div className="section-head"><h2 id="facebook-title">Latest from the Track</h2><a className="text-action" href={url} target="_blank" rel="noopener noreferrer">Follow us on Facebook ↗</a></div>
  {posts.length?<><div className="facebook-grid">{posts.map(post=><article className="content-card facebook-post" key={post.id}>
   {post.full_picture&&<img src={post.full_picture} alt="" loading="lazy" referrerPolicy="no-referrer" onError={e=>{e.currentTarget.hidden=true}}/>}
   <div className="facebook-post-body"><div className="facebook-post-meta"><strong>East Lansing Kart Track</strong><time dateTime={post.created_time}>{new Intl.DateTimeFormat("en-US",{dateStyle:"medium",timeZone:"America/Detroit"}).format(new Date(post.created_time))}</time></div>
   {post.message&&<p className="facebook-message">{post.message.length>320?post.message.slice(0,320).trimEnd()+"…":post.message}</p>}
   <a className="text-action" href={post.permalink_url} target="_blank" rel="noopener noreferrer">View post on Facebook ↗</a></div>
  </article>)}</div>{feed?.stale&&<p className="facebook-note">Showing the last available updates. Check Facebook directly for the latest announcements.</p>}</>:<div className="content-card facebook-empty"><p>{loading?"Loading track updates…":"Follow East Lansing Kart Track on Facebook for race announcements, weather updates and event reminders."}</p><a className="text-action" href={url} target="_blank" rel="noopener noreferrer">Visit Facebook ↗</a></div>}
 </section>
}
