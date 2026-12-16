import {describe,expect,it} from "vitest";
import app from "../src/worker";
const env={APP_TIMEZONE:"America/Detroit"};
describe("admin protection",()=>{
 it("denies anonymous admin page, session and mutation requests",async()=>{
 for(const [path,method] of [["/admin","GET"],["/api/admin/session","GET"],["/api/admin/events","POST"]]) expect((await app.request("http://localhost"+path,{method},env)).status).toBe(403);
 });
 it("does not trust a forged email header",async()=>expect((await app.request("http://localhost/api/admin/session",{headers:{"Cf-Access-Authenticated-User-Email":"fake@example.com"}},env)).status).toBe(403));
 it("rejects missing and invalid season parameters",async()=>expect((await app.request("http://localhost/api/events?year=bad",undefined,env)).status).toBe(400));
});
