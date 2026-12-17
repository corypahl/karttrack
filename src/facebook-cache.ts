import type {Bindings} from "./worker";
import {configured,FacebookError,fetchFacebookPosts,normalizePosts,type FacebookFeed,type FacebookPost} from "./facebook";
type Snapshot={page_id:string;posts_json:string;last_success:string|null;last_attempt:string;status:string};
const ttl=24*60*60*1000;
export async function syncFacebook(env:Bindings,request:typeof fetch=fetch,now=new Date()):Promise<void> {
 const db=env.DB;
 if(!db||!configured(env))return;
 const id=env.FACEBOOK_PAGE_ID!;
 const stamp=now.toISOString();
 let posts:FacebookPost[];
 try{posts=await fetchFacebookPosts(env,request)}
 catch(e){
  const reason=e instanceof FacebookError?e.reason:"provider_error";
  const revoke=e instanceof FacebookError&&e.revoke;
  // Do not log URLs, tokens, response bodies, or private account information.
  console.warn("KartTrack Facebook sync: "+reason);
  await db.prepare("INSERT INTO facebook_feed(id,page_id,posts_json,last_success,last_attempt,status) VALUES(1,?,'[]',NULL,?,?) ON CONFLICT(id) DO UPDATE SET posts_json=CASE WHEN facebook_feed.page_id<>excluded.page_id OR ?=1 THEN '[]' ELSE facebook_feed.posts_json END,last_success=CASE WHEN facebook_feed.page_id<>excluded.page_id OR ?=1 THEN NULL ELSE facebook_feed.last_success END,page_id=excluded.page_id,last_attempt=excluded.last_attempt,status=excluded.status").bind(id,stamp,reason,revoke?1:0,revoke?1:0).run();
  return;
 }
 await db.prepare("INSERT INTO facebook_feed(id,page_id,posts_json,last_success,last_attempt,status) VALUES(1,?,?,?,?, 'ok') ON CONFLICT(id) DO UPDATE SET page_id=excluded.page_id,posts_json=excluded.posts_json,last_success=excluded.last_success,last_attempt=excluded.last_attempt,status='ok'").bind(id,JSON.stringify(posts),stamp,stamp).run();
}
export async function readFacebook(env:Bindings,now=Date.now()):Promise<FacebookFeed> {
 const empty={posts:[],lastUpdated:null,stale:false};
 if(!env.DB||!configured(env))return empty;
 const row=await env.DB.prepare("SELECT page_id,posts_json,last_success,last_attempt,status FROM facebook_feed WHERE id=1").first<Snapshot>();
 if(!row||row.page_id!==env.FACEBOOK_PAGE_ID||!row.last_success||row.status==="authorization_error")return empty;
 const age=now-Date.parse(row.last_success);
 if(!Number.isFinite(age)||age>ttl||age<0)return empty;
 try{return {posts:normalizePosts(JSON.parse(row.posts_json)),lastUpdated:row.last_success,stale:row.status!=="ok"||age>45*60*1000}}catch{return empty}
}
export async function facebookStatus(env:Bindings){
 if(!configured(env))return {status:"not_configured",lastAttempt:null,lastSuccess:null};
 if(!env.DB)return {status:"database_unavailable",lastAttempt:null,lastSuccess:null};
 const row=await env.DB.prepare("SELECT page_id,posts_json,last_success,last_attempt,status FROM facebook_feed WHERE id=1").first<Snapshot>();
 return row&&row.page_id===env.FACEBOOK_PAGE_ID?{status:row.status,lastAttempt:row.last_attempt,lastSuccess:row.last_success}:{status:"awaiting_sync",lastAttempt:null,lastSuccess:null};
}
