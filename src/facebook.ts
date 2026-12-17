export type FacebookConfig = {FACEBOOK_PAGE_ID?:string;FACEBOOK_PAGE_ACCESS_TOKEN?:string;FACEBOOK_PAGE_URL?:string;FACEBOOK_GRAPH_VERSION?:string};
export type FacebookPost = {id:string;message:string;created_time:string;permalink_url:string;full_picture:string|null};
export type FacebookFeed = {posts:FacebookPost[];lastUpdated:string|null;stale:boolean};
export const fallbackFacebookUrl="https://www.facebook.com/share/19HrAvcg65/";
export function facebookLink(value:unknown):string|null {
 if(typeof value!=="string")return null;
 try{const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&(u.hostname==="facebook.com"||u.hostname==="www.facebook.com"||u.hostname==="m.facebook.com"||u.hostname==="fb.watch")?u.href:null}catch{return null}
}
function pictureLink(value:unknown):string|null {
 if(typeof value!=="string")return null;
 try{const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&(u.hostname.endsWith(".fbcdn.net")||u.hostname.endsWith(".fbsbx.com"))?u.href:null}catch{return null}
}
export function facebookPageUrl(config:FacebookConfig):string {
 return facebookLink(config.FACEBOOK_PAGE_URL)??fallbackFacebookUrl;
}
export function configured(config:FacebookConfig):boolean {
 return /^\d{5,30}$/.test(config.FACEBOOK_PAGE_ID??"")&&!!config.FACEBOOK_PAGE_ACCESS_TOKEN?.trim()&&/^v\d{1,2}\.0$/.test(config.FACEBOOK_GRAPH_VERSION??"v27.0");
}
export function normalizePosts(value:unknown):FacebookPost[] {
 if(!Array.isArray(value))throw new Error("invalid_payload");
 const posts:FacebookPost[]=[];
 for(const raw of value){
  if(!raw||typeof raw!=="object")continue;
  const p=raw as Record<string,unknown>;
  const link=facebookLink(p.permalink_url);
  if(typeof p.id!=="string"||!p.id||typeof p.created_time!=="string"||!Number.isFinite(Date.parse(p.created_time))||!link)continue;
  const message=typeof p.message==="string"?p.message.trim().slice(0,10000):"";
  posts.push({id:p.id,message,created_time:new Date(p.created_time).toISOString(),permalink_url:link,full_picture:pictureLink(p.full_picture)});
 }
 if(value.length&&!posts.length)throw new Error("invalid_payload");
 return [...new Map(posts.map(p=>[p.id,p])).values()].sort((a,b)=>b.created_time.localeCompare(a.created_time)).slice(0,3);
}
export class FacebookError extends Error {
 constructor(public reason:string,public revoke:boolean=false){super(reason)}
}
export async function fetchFacebookPosts(config:FacebookConfig,request:typeof fetch=fetch):Promise<FacebookPost[]> {
 if(!configured(config))throw new FacebookError("not_configured");
 const url=new URL("https://graph.facebook.com/"+(config.FACEBOOK_GRAPH_VERSION??"v27.0")+"/"+config.FACEBOOK_PAGE_ID+"/published_posts");
 url.searchParams.set("fields","id,message,created_time,permalink_url,full_picture");
 url.searchParams.set("limit","10");
 let response:Response;
 try{response=await request(url,{headers:{Authorization:"Bearer "+config.FACEBOOK_PAGE_ACCESS_TOKEN},redirect:"error",signal:AbortSignal.timeout(15000)})}
 catch{throw new FacebookError("network_error")}
 const body=await response.json().catch(()=>null);
 if(!response.ok||body?.error){
  const code=body?.error?.code;
  const revoke=response.status===401||response.status===403||[10,102,190,200].includes(code);
  throw new FacebookError(revoke?"authorization_error":"provider_error",revoke);
 }
 try{return normalizePosts(body?.data)}catch{throw new FacebookError("invalid_payload")}
}
