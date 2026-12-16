import {describe,expect,it} from "vitest";
import app from "../src/worker";
describe("results security",()=>{
 it("blocks anonymous access to result drafts and writes",async()=>{
 const env={APP_TIMEZONE:"America/Detroit"};
 for(const [path,method] of [["/api/admin/results","GET"],["/api/admin/results/2026/example","GET"],["/api/admin/results/classes","POST"],["/api/admin/results/2026/example/grid","PUT"],["/api/admin/drivers","GET"],["/api/admin/drivers/merge","POST"],["/api/admin/results/start-season","POST"],["/api/admin/results/2026/example/settings","PUT"]])expect((await app.request("http://localhost"+path,{method},env)).status).toBe(403);
 });
 it("rejects malformed year before database access",async()=>expect((await app.request("http://localhost/api/results/bad/example",undefined,{APP_TIMEZONE:"America/Detroit"})).status).toBe(400));
});
