"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const crypto=require("node:crypto");
const {verify}=require("../scripts/verify-mafia-dealer-assets.cjs");
const temp=fs.mkdtempSync(path.join(os.tmpdir(),"mafia-dealer-assets-"));
function write(relative,data){const file=path.join(temp,relative);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,data);return file;}
function digest(file){return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");}
function minimalGLB(){
 const json=Buffer.from(JSON.stringify({asset:{version:"2.0"}}));
 const padded=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,0x20)]);
 const total=12+8+padded.length;
 const header=Buffer.alloc(12);header.write("glTF",0,"ascii");header.writeUInt32LE(2,4);header.writeUInt32LE(total,8);
 const chunk=Buffer.alloc(8);chunk.writeUInt32LE(padded.length,0);chunk.writeUInt32LE(0x4E4F534A,4);
 return Buffer.concat([header,chunk,padded]);
}
try{
 const planned={schemaVersion:1,status:"not-integrated",runtime:{threeModule:null,gltfLoaderModule:null,decoderModule:null},characters:[]};
 assert.deepEqual(verify(planned,temp),{ready:false,characters:0});
 assert.throws(()=>verify({...planned,characters:[{id:"fake"}]},temp),/cannot list shippable characters/);
 assert.throws(()=>verify({...planned,runtime:{threeModule:"three.js"}},temp),/cannot be declared ready/);
 const three=write("vendor/three.module.js","export const THREE=true;");
 const loader=write("vendor/GLTFLoader.js","export const GLTFLoader=true;");
 const model=write("assets/dealer.glb",minimalGLB());
 const license=write("assets/LICENSE.txt","CC0 1.0; redistribution and commercial use permitted.");
 const item={id:"vera",model:"assets/dealer.glb",bytes:fs.statSync(model).size,sha256:digest(model),licenseFile:"assets/LICENSE.txt",license:"CC0-1.0",commercialUse:true,redistribution:true,requiredBones:["RightHand"],requiredClips:["Idle"]};
 const ready={schemaVersion:1,status:"ready",runtime:{threeModule:path.relative(temp,three),gltfLoaderModule:path.relative(temp,loader),decoderModule:null},characters:[item]};
 assert.deepEqual(verify(ready,temp),{ready:true,characters:1});
 assert.throws(()=>verify({...ready,characters:[{...item,sha256:"0".repeat(64)}]},temp),/SHA-256 mismatch/);
 assert.throws(()=>verify({...ready,characters:[{...item,licenseFile:"assets/missing.txt"}]},temp),/license file missing/);
 assert.throws(()=>verify({...ready,characters:[{...item,model:"https://cdn.invalid/dealer.glb"}]},temp),/paths must be relative/);
 assert.throws(()=>verify({...ready,characters:[{...item,model:"../outside.glb"}]},temp),/cannot traverse/);
 assert.throws(()=>verify({...ready,characters:[{...item,model:"assets\\dealer.glb"}]},temp),/asset paths must be relative/);
 assert.throws(()=>verify({...ready,characters:[{...item,commercialUse:false}]},temp),/commercial use and redistribution/);
 assert.throws(()=>verify({...ready,characters:[{...item,requiredBones:[]}]},temp),/requiredBones must include RightHand/);
 assert.throws(()=>verify({...ready,characters:[{...item,bytes:item.bytes+1}]},temp),/declared byte size/);
 const badVersion=Buffer.from(minimalGLB());badVersion.writeUInt32LE(1,4);
 const badModel=write("assets/bad-version.glb",badVersion);
 assert.throws(()=>verify({...ready,characters:[{...item,model:"assets/bad-version.glb",bytes:fs.statSync(badModel).size,sha256:digest(badModel)}]},temp),/version must be 2/);
 const badJSON=Buffer.from(minimalGLB());badJSON.fill(0x7B,20,24);
 const badJSONModel=write("assets/bad-json.glb",badJSON);
 assert.throws(()=>verify({...ready,characters:[{...item,model:"assets/bad-json.glb",bytes:fs.statSync(badJSONModel).size,sha256:digest(badJSONModel)}]},temp),/invalid GLB JSON/);
 assert.throws(()=>verify({...ready,characters:[item,{...item}]},temp),/duplicate character id/);
 console.log("Mafia dealer asset gate: planned state, offline modules, GLB header, checksum, license, redistribution, hand bone and clip requirements verified.");
}finally{fs.rmSync(temp,{recursive:true,force:true});}
