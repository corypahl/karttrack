import {describe,expect,it,vi} from "vitest";
import app,{type Bindings} from "../src/worker";
import {facebookLink,fetchFacebookPosts,normalizePosts,fallbackFacebookUrl} from "../src/facebook";
import {readFacebook,syncFacebook} from "../src/facebook-cache";
const env={APP_TIMEZONE:"America/Detroit",FACEBOOK_PAGE_ID:"123456",FACEBOOK_PAGE_ACCESS_TOKEN:"fixture-secret"};
const now=new Date("2026-12-17T12:00:00Z");
const post=(id:string,date:string)=>({id,message:"Race update",created_time:date,permalink_url:"https://www.facebook.com/123456/posts/"+id,full_picture:"https://scontent.example.fbcdn.net/photo.jpg"});
describe("Facebook homepage feed",()=>{
 it("sorts, limits, deduplicates and validates links",()=>{
  const rows=[post("1","2026-12-14"),post("2","2026-12-15"),post("3","2026-12-16"),post("4","2026-12-17"),{...post("5","2026-12-18"),permalink_url:"javascript:alert(1)"}];
  expect(normalizePosts([...rows,rows[0]]).map(p=>p.id)).toEqual(["4","3","2"]);
  expect(facebookLink("https://facebook.com.evil.test/")).toBeNull();
  expect(normalizePosts([{...rows[0],full_picture:"https://evil.test/a"}])[0].full_picture).toBeNull();
 });
 it("requests Page-owned published posts using a server-only bearer token",async()=>{
  const mock=vi.fn(async (url:RequestInfo | URL,init?:RequestInit)=>{void url;void init;return Response.json({data:[post("1","2026-12-17")]})});
  expect(await fetchFacebookPosts(env,mock)).toHaveLength(1);
  const [url,init]=mock.mock.calls[0] as unknown as [URL,RequestInit];
  expect(url.pathname).toBe("/v27.0/123456/published_posts");
  expect(url.searchParams.has("access_token")).toBe(false);
  expect(init.headers).toEqual({Authorization:"Bearer fixture-secret"});
 });
 it("returns a link-only fallback without configuration and protects sync status",async()=>{
  const response=await app.request("http://localhost/api/facebook",undefined,{APP_TIMEZONE:env.APP_TIMEZONE});
  expect(await response.json()).toEqual({posts:[],lastUpdated:null,stale:false,pageUrl:fallbackFacebookUrl});
  expect((await app.request("http://localhost/api/admin/facebook/status",undefined,env)).status).toBe(403);
 });
 it("hides expired or wrong-page snapshots",async()=>{
  let row={page_id:"123456",posts_json:JSON.stringify([post("1","2026-12-17")]),last_success:"2026-12-17T11:45:00Z",last_attempt:"2026-12-17T11:45:00Z",status:"ok"};
  const db={prepare:()=>({first:async()=>row})} as unknown as NonNullable<Bindings["DB"]>;
  const cfg={...env,DB:db};
  expect((await readFacebook(cfg,+now)).posts).toHaveLength(1);
  row={...row,status:"network_error"};
  expect((await readFacebook(cfg,+now)).stale).toBe(true);
  expect((await readFacebook(cfg,+now+25*60*60*1000)).posts).toEqual([]);
  row={...row,page_id:"999999"};
  expect((await readFacebook(cfg,+now)).posts).toEqual([]);
 });
 it("purges cache on revoked authorization and replaces it on success",async()=>{
  const run=vi.fn(async()=>{});
  const bind=vi.fn((...values:unknown[])=>{void values;return {run}});
  const db={prepare:()=>({bind})} as unknown as NonNullable<Bindings["DB"]>;
  await syncFacebook({...env,DB:db},async()=>Response.json({error:{code:190}},{status:400}),now);
  expect(bind).toHaveBeenLastCalledWith("123456",now.toISOString(),"authorization_error",1,1);
  await syncFacebook({...env,DB:db},async()=>Response.json({data:[]}),now);
  expect(bind).toHaveBeenLastCalledWith("123456","[]",now.toISOString(),now.toISOString());
 });
});
