import {describe,expect,it} from "vitest";
import app from "../src/worker";
import {imageType,validateAlbum} from "../src/gallery-api";
const env={APP_TIMEZONE:"America/Detroit"};
describe("gallery",()=>{
 it("validates dates and publication explicitly",()=>{
   const input={title:" Race day ",date:"2026-08-15",description:"",published:false};
   expect(validateAlbum(input)).toEqual({...input,title:"Race day",published:0});
   expect(validateAlbum({...input,date:"2026-02-30"})).toBeNull();
   expect(validateAlbum({...input,published:"false"})).toBeNull();
   expect(validateAlbum({...input,title:" "})).toBeNull();
 });
 it("rejects non-image signatures",()=>{
   expect(imageType(new Uint8Array([255,216,255,224]).buffer)).toBe("image/jpeg");
   expect(imageType(new TextEncoder().encode("<svg/>").buffer)).toBeNull();
 });
 it("protects admin gallery endpoints",async()=>{
   for(const [path,method] of [["albums","GET"],["albums","POST"],["albums/test/photos","POST"],["photos/test/original","GET"],["photos/test","DELETE"]]){
     expect((await app.request("http://localhost/api/admin/gallery/"+path,{method},env)).status).toBe(403);
   }
 });
 it("reports unavailable storage",async()=>{
   expect((await app.request("http://localhost/api/gallery/albums",undefined,env)).status).toBe(503);
 });
 it("filters unpublished albums and photos and never serves originals publicly",async()=>{
   const queries:string[]=[];
   const statement={bind:()=>statement,all:async()=>({results:[]}),first:async()=>null,run:async()=>{}};
   const fake={...env,DB:{prepare:(sql:string)=>{queries.push(sql);return statement},batch:async()=>{}},MEDIA:{get:async()=>null,put:async()=>{},delete:async()=>{}}};
   expect((await app.request("http://localhost/api/gallery/albums",undefined,fake)).status).toBe(200);
   expect((await app.request("http://localhost/api/gallery/albums/private",undefined,fake)).status).toBe(404);
   expect((await app.request("http://localhost/api/gallery/photos/private/thumb",undefined,fake)).status).toBe(404);
   expect((await app.request("http://localhost/api/gallery/photos/private/original",undefined,fake)).status).toBe(404);
   expect(queries).toHaveLength(3);
   expect(queries.every(q=>q.includes("a.published=1"))).toBe(true);
 });
});
