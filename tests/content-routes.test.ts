import {describe,expect,it} from "vitest";
import {contentLinks,contentPath,infoGroups,mediaUrl} from "../src/content-routes";
import manifest from "../src/legacy-assets.json";
describe("native content migration",()=>{
 it("maps the six Info pages and preserves legacy Directions URLs",()=>{
  expect(contentLinks).toHaveLength(6);
  expect(infoGroups.map(g=>g.id)).toEqual(["racing","forms","media"]);
  expect(new Set(contentLinks.map(p=>p.path)).size).toBe(6);
  for(const p of contentLinks){expect(contentPath(p.legacy)).toBe(p.path);expect(p.path.startsWith("/info/")).toBe(true);expect(contentPath(p.path)).toBe(p.path)}
  expect(contentPath("/racing")).toBe("/info");
  for(const path of ["/directions.html","/info/directions","/track/directions"])expect(contentPath(path)).toBe("/contact");
  expect(contentPath("/racing/forms")).toBe("/info/forms");
  expect(contentPath("/track/photos")).toBe("/info/photos");
  expect(contentPath("/track/videos")).toBe("/info/photos");
  expect(contentLinks.filter(p=>p.group==="racing").map(p=>p.path)).toEqual(["/info/classes","/info/school","/info/motorcycles","/info/layout"]);
  expect(contentLinks.filter(p=>p.group==="forms").map(p=>p.path)).toEqual(["/info/forms"]);
  expect(contentLinks.filter(p=>p.group==="media").map(p=>p.path)).toEqual(["/info/photos"]);
  expect(contentPath("/track")).toBe("/info");
  expect(contentPath("/photo6.html")).toBe("/info/photos");
  expect(contentPath("/track2.html")).toBe("/info/layout");
 });
 it("preserves all 81 original photos and their thumbnails",()=>{
  expect(manifest.albums.flatMap(a=>a.photos)).toHaveLength(81);
  for(const a of manifest.albums)for(const file of a.photos){
   expect(manifest.paths).toContain("Photo/"+file);
   expect(manifest.paths).toContain("Photo/Thumb/"+file);
  }
 });
 it("uses local files after snapshot and encodes original paths while staging",()=>{
  expect(mediaUrl("pdf/NKA parental consent form.pdf",true)).toBe("/legacy-media/pdf/NKA%20parental%20consent%20form.pdf");
  expect(mediaUrl("images/track_layout1.gif",false)).toBe("https://karttrack.com/images/track_layout1.gif");
  expect(()=>mediaUrl("../secrets",true)).toThrow();
 });
});
