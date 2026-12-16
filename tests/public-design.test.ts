import {describe,expect,it} from "vitest";
import {contentLinks} from "../src/content-routes";
import {heroStyle,pageImage,publicImage,trackImages} from "../src/public-design";
describe("public motorsport presentation",()=>{
 it("uses only known original assets across all public page heroes",()=>{
  for(const p of contentLinks)expect(()=>publicImage(pageImage(p.path))).not.toThrow();
  for(const path of ["/info","/racing","/track","/contact","/schedule","/results"])expect(()=>publicImage(pageImage(path))).not.toThrow();
 });
 it("adds readable dark gradients even when a photo is unavailable",()=>{
  const style=heroStyle(trackImages.track).backgroundImage;
  expect(style).toContain("linear-gradient");
  expect(style).toContain(publicImage(trackImages.track));
 });
});
