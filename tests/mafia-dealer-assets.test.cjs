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
try{
 const planned={schemaVersion:1,status:"not-integrated",runtime:{threeModule:null,gltfLoaderModule:null,decoderModule:null},characters:[]};
 assert.deepEqual(verify(planned,temp),{ready:false,characters:0});
 assert.throws(()=>verify({...planned,characters:[{id:"fake"}]},temp),/cannot list shippable characters/);
 assert.throws(()=>verify({...planned,runtime:{threeModule:"three.js"}},temp),/cannot be declared ready/);
 const three=write("vendor/three.module.js","export const THREE=true;");
 const loader=write("vendor/GLTFLoader.js","export const GLTFLoader=true;");
 const model=write("assets/dealer.glb",Buffer.concat([Buffer.from("glTF"),Buffer.from([2,0,0,0,12,0,0,0])]));
 const license=write("assets/LICENSE.txt","CC0 1.0; redistribution and commercial use permitted.");
 const item={id:"vera",model:"assets/dealer.glb",bytes:fs.statSync(model).size,sha256:digest(model),licenseFile:"assets/LICENSE.txt",license:"CC0-1.0",commercialUse:true,redistribution:true,requiredBones:["RightHand"],requiredClips:["Idle"]};
 const ready={schemaVersion:1,status:"ready",runtime:{threeModule:path.relative(temp,three),gltfLoaderModule:path.relative(temp,loader),decoderModule:null},characters:[item]};
 assert.deepEqual(verify(ready,temp),{ready:true,characters:1});
 assert.throws(()=>verify({...ready,characters:[{...item,sha256:"0".repeat(64)}]},temp),/SHA-256 mismatch/);
 assert.throws(()=>verify({...ready,characters:[{...item,licenseFile:"assets/missing.txt"}]},temp),/license file missing/);
 assert.throws(()=>verify({...ready,characters:[{...item,model:"https://cdn.invalid/dealer.glb"}]},temp),/paths must be relative/);
 assert.throws(()=>verify({...ready,characters:[{...item,model:"../outside.glb"}]},temp),/cannot traverse/);
 assert.throws(()=>verify({...ready,characters:[{...item,model:"assets\\\\dealer.glb"}]},temp),/asset paths must be relative/);
 assert.throws(()=>verify({...ready,characters:[{...item,commercialUse:false}]},temp),/commercial use and redistribution/);
 assert.throws(()=>verify({...ready,characters:[{...item,requiredBones:[]}]},temp),/requiredBones must include RightHand/);
 assert.throws(()=>verify({...ready,characters:[{...item,bytes:item.bytes+1}]},temp),/declared byte size/);
 console.log("Mafia dealer asset gate: planned state, offline modules, GLB header, checksum, license, redistribution, hand bone and clip requirements verified.");
}finally{fs.rmSync(temp,{recursive:true,force:true});}
