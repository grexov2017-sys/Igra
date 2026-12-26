"use strict";
const fs=require("node:fs");
const path=require("node:path");
const crypto=require("node:crypto");
const ROOT="assets/";
const SPDX=new Set(["CC0-1.0","CC-BY-2.0","CC-BY-2.5","CC-BY-3.0","CC-BY-4.0","CC-BY-SA-2.0","CC-BY-SA-2.5","CC-BY-SA-3.0","CC-BY-SA-4.0","MIT","Apache-2.0","BSD-2-Clause","BSD-3-Clause","ISC","0BSD"]);
function sha256(file){return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");}
function walk(dir,out){if(!fs.existsSync(dir))return;for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const full=path.join(dir,entry.name);if(entry.isDirectory())walk(full,out);else out.push(full);}}
function collect(value,set){
 if(!value)return;
 if(typeof value==="string"){if(value.indexOf(ROOT)===0)set.add(value);return;}
 if(Array.isArray(value)){value.forEach(x=>collect(x,set));return;}
 if(typeof value==="object"){if(typeof value.path==="string")collect(value.path,set);Object.keys(value).forEach(k=>{if(k!=="path")collect(value[k],set);});}
}
function validHttps(value){try{return new URL(value).protocol==="https:";}catch(_){return false;}}
function insideAssets(root,relative){
 if(typeof relative!=="string"||!relative.startsWith(ROOT)||relative.includes("\\")||relative.split("/").includes(".."))return null;
 const base=path.resolve(root,"assets"),full=path.resolve(root,relative);
 return full===base||full.startsWith(base+path.sep)?full:null;
}
function validate(root){
 const errors=[],manifestPath=path.join(root,"assets/manifest.json");
 if(!fs.existsSync(manifestPath))return["assets/manifest.json is missing"];
 let manifest;try{manifest=JSON.parse(fs.readFileSync(manifestPath,"utf8"));}catch(e){return["manifest JSON is invalid: "+e.message];}
 if(manifest.version!==1)errors.push("unsupported manifest version");
 const declared=new Set();["images","audio","games"].forEach(k=>collect(manifest[k],declared));
 const puzzleManifestPath="assets/puzzles/manifest.json";
 if(declared.has(puzzleManifestPath)){
  const puzzleManifestFile=insideAssets(root,puzzleManifestPath);
  if(puzzleManifestFile&&fs.existsSync(puzzleManifestFile)){
   try{
    const puzzleManifest=JSON.parse(fs.readFileSync(puzzleManifestFile,"utf8"));
    if(puzzleManifest.total!==1000||!Array.isArray(puzzleManifest.items)||puzzleManifest.items.length!==1000)errors.push("puzzle catalog must contain exactly 1,000 mirrored images");
    (Array.isArray(puzzleManifest.items)?puzzleManifest.items:[]).forEach(item=>{
     if(!item||typeof item.path!=="string"||!insideAssets(root,item.path))errors.push("unsafe or missing puzzle asset path");
     else declared.add(item.path);
    });
   }catch(error){errors.push("puzzle asset manifest is invalid: "+error.message);}
  }
 }
 const licenses=Array.isArray(manifest.licenses)?manifest.licenses:[];
 const byPath=new Map();
 licenses.forEach((entry,index)=>{
  if(!entry||typeof entry.path!=="string"){errors.push("license["+index+"] has no path");return;}
  if(byPath.has(entry.path))errors.push("duplicate license record: "+entry.path);
  byPath.set(entry.path,entry);
 });
 const generatedManifestRel="assets/generated-art/manifest.json";
 const generatedManifestFile=path.join(root,generatedManifestRel);
 if(fs.existsSync(generatedManifestFile)){
  try{
   const generated=JSON.parse(fs.readFileSync(generatedManifestFile,"utf8"));
   const shared={spdx:"MIT",creator:String(generated.creator||"Умный мозг — оригинальные процедурные SVG"),title:"Generated original SVG artwork",sourceUrl:"https://github.com/grexov2017-sys/Igra/tree/redesign/portal-foundation/assets/generated-art",licenseUrl:String(generated.licenseUrl||"https://opensource.org/license/mit"),redistribution:true,commercialUse:true};
   function registerGenerated(item,title){
    if(!item||typeof item.path!=="string")return;
    declared.add(item.path);
    byPath.set(item.path,Object.assign({},shared,{path:item.path,title:title||"Generated original SVG artwork",sha256:item.sha256}));
   }
   Object.values(generated.puzzles&&generated.puzzles.themes||{}).forEach(items=>(Array.isArray(items)?items:[]).forEach(item=>registerGenerated(item,"Puzzle illustration "+item.level)));
   Object.entries(generated.patterns&&generated.patterns.types||{}).forEach(([type,item])=>registerGenerated(item,"Pattern object "+type));
  }catch(error){errors.push("generated artwork manifest is invalid: "+error.message);}
 }
 declared.forEach(relative=>{
  const full=insideAssets(root,relative);
  if(!full){errors.push("unsafe asset path: "+relative);return;}
  if(!fs.existsSync(full)||!fs.statSync(full).isFile()){errors.push("declared asset is missing: "+relative);return;}
  const lic=byPath.get(relative);
  if(!lic){errors.push("asset has no license record: "+relative);return;}
  if(!SPDX.has(lic.spdx))errors.push("unreviewed SPDX license for "+relative);
  if(!String(lic.creator||"").trim())errors.push("missing creator/rightsholder: "+relative);
  if(!String(lic.title||"").trim())errors.push("missing asset title: "+relative);
  if(!validHttps(lic.sourceUrl))errors.push("source URL must be HTTPS: "+relative);
  if(!validHttps(lic.licenseUrl))errors.push("license URL must be HTTPS: "+relative);
  if(typeof lic.redistribution!=="boolean"||lic.redistribution!==true)errors.push("redistribution rights not confirmed: "+relative);
  if(typeof lic.commercialUse!=="boolean"||lic.commercialUse!==true)errors.push("commercial-use rights not confirmed: "+relative);
  if(!/^[a-f0-9]{64}$/i.test(String(lic.sha256||"")))errors.push("invalid SHA-256 metadata: "+relative);
  else if(sha256(full)!==String(lic.sha256).toLowerCase())errors.push("SHA-256 mismatch: "+relative);
  if(/^CC-BY(?:-SA)?-/.test(lic.spdx)&&!String(lic.attributionText||"").trim())errors.push("CC attribution text is required: "+relative);
  if(lic.spdx.startsWith("CC-BY-SA-")&&lic.shareAlike!==true)errors.push("CC BY-SA share-alike acknowledgement is required: "+relative);
 });
 licenses.forEach(lic=>{if(lic&&lic.path&&!declared.has(lic.path))errors.push("license record is not referenced by manifest: "+lic.path);});
 const actual=[];walk(path.join(root,"assets"),actual);
 actual.forEach(full=>{
  const rel=path.relative(root,full).split(path.sep).join("/");
  if(rel==="assets/manifest.json"||rel==="assets/generated-art/manifest.json"||rel.endsWith(".md"))return;
  if(!declared.has(rel))errors.push("unregistered binary/resource file: "+rel);
  const ext=path.extname(rel).toLowerCase(),buf=fs.readFileSync(full);
  if(ext===".mp3"&&!(buf.length>3&&(buf.subarray(0,3).toString()==="ID3"||(buf[0]===0xff&&(buf[1]&0xe0)===0xe0))))errors.push("invalid MP3 signature: "+rel);
  if(ext===".png"&&!(buf.length>=8&&buf.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))))errors.push("invalid PNG signature: "+rel);
  if(ext===".jpg"||ext===".jpeg"){if(!(buf.length>=3&&buf[0]===0xff&&buf[1]===0xd8&&buf[2]===0xff))errors.push("invalid JPEG signature: "+rel);}
  if(ext===".webp"&&!(buf.length>=12&&buf.subarray(0,4).toString()==="RIFF"&&buf.subarray(8,12).toString()==="WEBP"))errors.push("invalid WebP signature: "+rel);
 });
 return errors;
}
if(require.main===module){
 const errors=validate(process.cwd());
 if(errors.length){errors.forEach(x=>console.error("ASSET CHECK:",x));process.exitCode=1;}
 else console.log("Asset legal/integrity gate: manifest paths, local files, licenses, redistribution, commercial use and SHA-256 verified.");
}
module.exports={validate,sha256,SPDX};
