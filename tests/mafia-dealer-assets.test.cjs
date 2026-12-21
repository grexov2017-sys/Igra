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
function clip(name,node=1){return {name,samplers:[{input:0,output:1}],channels:[{sampler:0,target:{node,path:"rotation"}}]};}
function minimalGLB(overrides){
 const json=Buffer.from(JSON.stringify(Object.assign({asset:{version:"2.0"},nodes:[{name:"Root"},{name:"RightHand"}],meshes:[{}],skins:[{joints:[0,1]}],accessors:[{},{}],animations:[clip("Idle"),clip("Deal")],scenes:[{nodes:[0]}]},overrides||{})));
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
 const license=write("assets/LICENSE.txt","MIT License\nPermission is hereby granted, free of charge, to any person obtaining a copy.");
 const item={id:"vera",model:"assets/dealer.glb",bytes:fs.statSync(model).size,sha256:digest(model),licenseFile:"assets/LICENSE.txt",license:"MIT",sourceUrl:"https://models.example.invalid/dealer",commercialUse:true,redistribution:true,requiredBones:["RightHand"],handBone:"RightHand",requiredClips:["Idle"]};
 const ready={schemaVersion:1,status:"ready",runtime:{threeModule:path.relative(temp,three),gltfLoaderModule:path.relative(temp,loader),decoderModule:null},characters:[item]};
 assert.deepEqual(verify(ready,temp),{ready:true,characters:1});
 const noEmbeddedModel=write("assets/no-embedded.glb",minimalGLB({animations:undefined}));
 const externalAnimation=write("assets/f_deal.glb",minimalGLB({meshes:undefined,skins:undefined,animations:[clip("Idle"),clip("Thoughtful")]}));
 const externalItem={...item,model:"assets/no-embedded.glb",bytes:fs.statSync(noEmbeddedModel).size,sha256:digest(noEmbeddedModel),requiredClips:["Idle","Thoughtful"],animationAssets:[{path:"assets/f_deal.glb",bytes:fs.statSync(externalAnimation).size,sha256:digest(externalAnimation),clipNames:["Idle","Thoughtful"]}]};
 assert.deepEqual(verify({...ready,characters:[externalItem]},temp),{ready:true,characters:1});
 const genericTake=write("assets/generic-take.glb",minimalGLB({meshes:undefined,skins:undefined,animations:[clip("Take 001")]}));
 const aliasedItem={...externalItem,requiredClips:["Idle"],animationAssets:[{path:"assets/generic-take.glb",bytes:fs.statSync(genericTake).size,sha256:digest(genericTake),clipNames:["Idle"]}]};
 assert.deepEqual(verify({...ready,characters:[aliasedItem]},temp),{ready:true,characters:1});
 assert.throws(()=>verify({...ready,characters:[{...aliasedItem,animationAssets:[{...aliasedItem.animationAssets[0],clipNames:[]}]}]},temp),/needs one semantic clipNames alias per source clip/);

 assert.throws(()=>verify({...ready,characters:[{...externalItem,animationAssets:[{...externalItem.animationAssets[0],clipNames:["Idle","Idle"]}]}]},temp),/duplicate animation clip alias Idle/);
 const wrongTarget=write("assets/wrong-target.glb",minimalGLB({meshes:undefined,skins:undefined,animations:[clip("Idle",2)]}));
 assert.throws(()=>verify({...ready,characters:[{...externalItem,animationAssets:[{path:"assets/wrong-target.glb",bytes:fs.statSync(wrongTarget).size,sha256:digest(wrongTarget),clipNames:["Idle"]}]}]},temp),/invalid target node/);
 const foreignBone=write("assets/foreign-bone.glb",minimalGLB({meshes:undefined,skins:undefined,nodes:[{name:"Root"},{name:"RightHand"},{name:"ForeignArm"}],animations:[clip("Idle",2)]}));
 assert.throws(()=>verify({...ready,characters:[{...externalItem,animationAssets:[{path:"assets/foreign-bone.glb",bytes:fs.statSync(foreignBone).size,sha256:digest(foreignBone),clipNames:["Idle"]}]}]},temp),/targets node not present in dealer rig: ForeignArm/);
 const missingSampler=write("assets/missing-sampler.glb",minimalGLB({animations:[{name:"Idle",samplers:[],channels:[{sampler:0,target:{node:1,path:"rotation"}}]}]}));
 assert.throws(()=>verify({...ready,characters:[{...item,model:"assets/missing-sampler.glb",bytes:fs.statSync(missingSampler).size,sha256:digest(missingSampler)}]},temp),/must contain samplers and channels/);

 const wrongRigAnimation=write("assets/wrong-rig.glb",minimalGLB({meshes:undefined,skins:undefined,nodes:[{name:"Root"}],animations:[clip("Idle"),clip("Thoughtful")]}));
 assert.throws(()=>verify({...ready,characters:[{...externalItem,animationAssets:[{path:"assets/wrong-rig.glb",bytes:fs.statSync(wrongRigAnimation).size,sha256:digest(wrongRigAnimation),clipNames:["Idle","Thoughtful"]}]}]},temp),/animation GLB .* missing required bone node RightHand/);
 const missingExternalClip=write("assets/empty-animation.glb",minimalGLB({meshes:undefined,skins:undefined,animations:[]}));
 assert.throws(()=>verify({...ready,characters:[{...externalItem,animationAssets:[{path:"assets/empty-animation.glb",bytes:fs.statSync(missingExternalClip).size,sha256:digest(missingExternalClip),clipNames:["Idle"]}]}]},temp),/GLB must contain non-empty animations/);
 const meshopt=write("assets/meshopt.glb",minimalGLB({extensionsRequired:["EXT_meshopt_compression"]}));
 assert.throws(()=>verify({...ready,characters:[{...item,model:"assets/meshopt.glb",bytes:fs.statSync(meshopt).size,sha256:digest(meshopt)}]},temp),/requires EXT_meshopt_compression but no local decoderModule/);
 const decoder=write("vendor/meshopt_decoder.js","export const decode=true;");
 assert.deepEqual(verify({...ready,runtime:{...ready.runtime,decoderModule:path.relative(temp,decoder)},characters:[{...item,model:"assets/meshopt.glb",bytes:fs.statSync(meshopt).size,sha256:digest(meshopt)}]},temp),{ready:true,characters:1});
 assert.throws(()=>verify({...ready,characters:[{...item,sha256:"0".repeat(64)}]},temp),/SHA-256 mismatch/);
 assert.throws(()=>verify({...ready,characters:[{...item,licenseFile:"assets/missing.txt"}]},temp),/license file missing/);
 assert.throws(()=>verify({...ready,characters:[{...item,license:"CC0-1.0"}]},temp),/does not contain the declared CC0-1.0 terms/);
 assert.throws(()=>verify({...ready,characters:[{...item,sourceUrl:"http://models.example.invalid/dealer"}]},temp),/sourceUrl must be an HTTPS provenance link/);
 assert.throws(()=>verify({...ready,characters:[{...item,license:"Custom"}]},temp),/only reviewed MIT or CC0-1.0 licenses/);
 assert.throws(()=>verify({...ready,characters:[{...item,model:"https://cdn.invalid/dealer.glb"}]},temp),/paths must be relative/);
 assert.throws(()=>verify({...ready,characters:[{...item,model:"../outside.glb"}]},temp),/cannot traverse/);
 assert.throws(()=>verify({...ready,characters:[{...item,model:"assets\\dealer.glb"}]},temp),/asset paths must be relative/);
 assert.throws(()=>verify({...ready,characters:[{...item,commercialUse:false}]},temp),/commercial use and redistribution/);
 assert.throws(()=>verify({...ready,characters:[{...item,requiredBones:[]}]},temp),/requiredBones must list the actual rig bone names/);
 assert.throws(()=>verify({...ready,characters:[{...item,handBone:"LeftHand"}]},temp),/handBone must name one of requiredBones/);
 const missingBone=write("assets/missing-bone.glb",(()=>{const b=minimalGLB();const start=20;const end=b.length;const doc=JSON.parse(b.toString("utf8",start,end).replace(/ +$/g,""));doc.nodes=[{name:"Root"}];const json=Buffer.from(JSON.stringify(doc));const padded=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,0x20)]);const header=Buffer.alloc(12);header.write("glTF");header.writeUInt32LE(2,4);header.writeUInt32LE(20+padded.length,8);const chunk=Buffer.alloc(8);chunk.writeUInt32LE(padded.length,0);chunk.writeUInt32LE(0x4E4F534A,4);return Buffer.concat([header,chunk,padded]);})());
 assert.throws(()=>verify({...ready,characters:[{...item,model:"assets/missing-bone.glb",bytes:fs.statSync(missingBone).size,sha256:digest(missingBone)}]},temp),/missing required bone node RightHand/);
 const missingClip=write("assets/missing-clip.glb",(()=>{const b=minimalGLB();const doc=JSON.parse(b.toString("utf8",20).replace(/ +$/g,""));doc.animations=[clip("Idle")];const json=Buffer.from(JSON.stringify(doc));const padded=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,0x20)]);const header=Buffer.alloc(12);header.write("glTF");header.writeUInt32LE(2,4);header.writeUInt32LE(20+padded.length,8);const chunk=Buffer.alloc(8);chunk.writeUInt32LE(padded.length,0);chunk.writeUInt32LE(0x4E4F534A,4);return Buffer.concat([header,chunk,padded]);})());
 assert.throws(()=>verify({...ready,characters:[{...item,requiredClips:["Idle","Deal"],model:"assets/missing-clip.glb",bytes:fs.statSync(missingClip).size,sha256:digest(missingClip)}]},temp),/missing required animation clip Deal/);
 assert.throws(()=>verify({...ready,characters:[{...item,bytes:item.bytes+1}]},temp),/declared byte size/);
 const badVersion=Buffer.from(minimalGLB());badVersion.writeUInt32LE(1,4);
 const badModel=write("assets/bad-version.glb",badVersion);
 assert.throws(()=>verify({...ready,characters:[{...item,model:"assets/bad-version.glb",bytes:fs.statSync(badModel).size,sha256:digest(badModel)}]},temp),/version must be 2/);
 const badJSON=Buffer.from(minimalGLB());badJSON.fill(0x7B,20,24);
 const badJSONModel=write("assets/bad-json.glb",badJSON);
 assert.throws(()=>verify({...ready,characters:[{...item,model:"assets/bad-json.glb",bytes:fs.statSync(badJSONModel).size,sha256:digest(badJSONModel)}]},temp),/invalid GLB JSON/);
 assert.throws(()=>verify({...ready,characters:[item,{...item}]},temp),/duplicate character id/);
 console.log("Mafia dealer asset gate: planned state, offline modules, GLB structure, checksum, SPDX license text and HTTPS provenance, redistribution, actual skeleton nodes, animation sampler/channel indices, target node compatibility, embedded and separate animation GLBs, semantic aliases for generic clip names, required offline compression decoder and animation rig compatibility verified.");
}finally{fs.rmSync(temp,{recursive:true,force:true});}
