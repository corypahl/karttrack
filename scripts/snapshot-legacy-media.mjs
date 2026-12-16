import {Buffer} from "node:buffer";
import {readFile,mkdir,writeFile,rename,rm} from "node:fs/promises";
import {dirname,resolve} from "node:path";
const root=resolve(import.meta.dirname,"..");
const manifest=JSON.parse(await readFile(resolve(root,"src/legacy-assets.json"),"utf8"));
const dest=resolve(root,"public/legacy-media");
const stage=resolve(root,"public/.legacy-media-stage");
const status=resolve(root,"src/legacy-media-status.json");
const MAX=25*1024*1024;
function expected(bytes,path){
 const ext=path.split(".").at(-1).toLowerCase();
 if(ext==="jpg")return bytes[0]===0xff&&bytes[1]===0xd8;
 if(ext==="gif")return bytes.subarray(0,6).toString("ascii").startsWith("GIF8");
 if(ext==="pdf")return bytes.subarray(0,5).toString("ascii")==="%PDF-";
 if(ext==="mp4")return bytes.subarray(4,8).toString("ascii")==="ftyp";
 if(ext==="wmv")return bytes.subarray(0,16).toString("hex")==="3026b2758e66cf11a6d900aa0062ce6c";
 return false;
}
await rm(stage,{recursive:true,force:true});
await mkdir(stage,{recursive:true});
try{
 for(const path of manifest.paths){
  if(!/^(images|pdf|video|Photo)\/[A-Za-z0-9_./ -]+$/.test(path)||path.split("/").some(p=>p===".."||p==="."))throw Error("Unsafe asset path: "+path);
  const url="https://karttrack.com/"+path.split("/").map(encodeURIComponent).join("/");
  const res=await globalThis.fetch(url,{redirect:"error",signal:globalThis.AbortSignal.timeout(30000)});
  if(!res.ok)throw Error(path+": HTTP "+res.status);
  const size=Number(res.headers.get("content-length"));
  if(size>MAX)throw Error(path+": exceeds Workers asset limit");
  const bytes=Buffer.from(await res.arrayBuffer());
  if(!bytes.length||bytes.length>MAX||!expected(bytes,path))throw Error(path+": invalid or oversized asset");
  const target=resolve(stage,path);
  await mkdir(dirname(target),{recursive:true});await writeFile(target,bytes);
  console.log("Saved "+path+" ("+bytes.length+" bytes)");
 }
 await rm(dest,{recursive:true,force:true});
 await rename(stage,dest);
 await writeFile(status,JSON.stringify({bundled:true},null,2)+"\n");
 console.log("Snapshot complete: "+manifest.paths.length+" assets. Commit public/legacy-media and src/legacy-media-status.json.");
}catch(error){await rm(stage,{recursive:true,force:true});throw error}
