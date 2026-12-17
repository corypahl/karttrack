import {describe,expect,it} from "vitest";
import {facebookPageUrl,facebookEmbedUrl,facebookEmbedWidth} from "../src/facebook";
describe("Facebook Page timeline",()=>{
 it("uses the owner-provided public page and official embed",()=>{
  const url=new URL(facebookEmbedUrl(500));
  expect(url.origin).toBe("https://www.facebook.com");
  expect(url.pathname).toBe("/plugins/page.php");
  expect(url.searchParams.get("href")).toBe(facebookPageUrl);
  expect(url.searchParams.get("tabs")).toBe("timeline");
  expect(url.searchParams.has("access_token")).toBe(false);
 });
 it("clamps the iframe width to the supported range",()=>{
  expect(facebookEmbedWidth(288.5)).toBe(288);
  expect(facebookEmbedWidth(800)).toBe(500);
  expect(new URL(facebookEmbedUrl(50)).searchParams.get("width")).toBe("180");
  expect(facebookEmbedWidth(NaN)).toBe(0);
 });
});
