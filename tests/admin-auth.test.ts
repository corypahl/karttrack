import {describe,expect,it} from "vitest";
import {authenticate} from "../src/auth";
describe("admin authorization",()=>{
 it("fails closed when ADMIN_ALLOWLIST is absent or empty",async()=>{
  const request=new Request("https://karttrack.example/admin",{headers:{"Cf-Access-Jwt-Assertion":"invalid-token"}});
  const config={ACCESS_ISSUER:"https://example.cloudflareaccess.com",ACCESS_AUD:"example"};
  expect(await authenticate(request,config)).toBeNull();
  expect(await authenticate(request,{...config,ADMIN_ALLOWLIST:" , ; "})).toBeNull();
 });
 it("does not accept an allowlisted email header without a verified JWT",async()=>{
  const request=new Request("https://karttrack.example/admin",{headers:{"Cf-Access-Authenticated-User-Email":"owner@example.com"}});
  expect(await authenticate(request,{ADMIN_ALLOWLIST:"owner@example.com",ACCESS_ISSUER:"https://example.cloudflareaccess.com",ACCESS_AUD:"example"})).toBeNull();
 });
});
