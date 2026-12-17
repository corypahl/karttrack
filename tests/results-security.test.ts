import {describe,expect,it} from "vitest";
import app from "../src/worker";
describe("results security",()=>{
 it("blocks anonymous access to result drafts and writes",async()=>{
 const env={APP_TIMEZONE:"America/Detroit"};
 for(const [path,method] of [["/api/admin/seasons/2026/edit-lock","GET"],["/api/admin/seasons/2026/edit-lock","PUT"],["/api/admin/results/2026/example/historical-grid","PUT"],["/api/admin/results","GET"],["/api/admin/results/2026/example","GET"],["/api/admin/results/classes","POST"],["/api/admin/classes/copy","POST"],["/api/admin/classes/2026/example","PUT"],["/api/admin/classes/2026/example","DELETE"],["/api/admin/scoring/2026/finish-points","GET"],["/api/admin/scoring/2026/finish-points","PUT"],["/api/admin/scoring/2026","GET"],["/api/admin/scoring/2026","PUT"],["/api/admin/events/example","DELETE"],["/api/admin/results/2026/example/grid","PUT"],["/api/admin/drivers","GET"],["/api/admin/drivers/merge","POST"],["/api/admin/results/start-season","POST"],["/api/admin/results/2026/example/settings","PUT"]])expect((await app.request("http://localhost"+path,{method},env)).status).toBe(403);
 });
 it("exposes no database records when the public class directory is unconfigured",async()=>expect((await app.request("http://localhost/api/classes",undefined,{APP_TIMEZONE:"America/Detroit"})).status).toBe(503));
 it("rejects malformed year before database access",async()=>expect((await app.request("http://localhost/api/results/bad/example",undefined,{APP_TIMEZONE:"America/Detroit"})).status).toBe(400));
});
