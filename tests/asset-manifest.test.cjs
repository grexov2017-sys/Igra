"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const {validate,sha256}=require("../scripts/verify-assets.cjs");
function fixture(){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"um-assets-"));
 fs.mkdirSync(path.join(root,"assets/audio/music/menu"),{recursive:true});
 fs.writeFileSync(path.join(root,"assets/audio/music/menu/test.mp3"),Buffer.from([0x49,0x44,0x33,0x04,0x00,0x00]));
 return root;
}
function manifest(root,licences=true){
 const file=path.join(root,"assets/audio/music/menu/test.mp3");
 const relative="assets/audio/music/menu/test.mp3";
 const m={version:1,images:{},audio:{music:{menu:{path:relative}},victory:{},sfx:{}},games:{},licenses:[]};
 if(licences)m.licenses.push({path:relative,spdx:"CC0-1.0",creator:"Original project audio",title:"Test loop",sourceUrl:"https://example.org/source",licenseUrl:"https://creativecommons.org/publicdomain/zero/1.0/",sha256:sha256(file),redistribution:true,commercialUse:true});
 fs.writeFileSync(path.join(root,"assets/manifest.json"),JSON.stringify(m));
}
let root=fixture();manifest(root);assert.deepEqual(validate(root),[],"licensed, checksummed MP3 passes");fs.rmSync(root,{recursive:true,force:true});
root=fixture();manifest(root,false);assert.ok(validate(root).some(x=>x.includes("no license record")),"unlicensed file is rejected");fs.rmSync(root,{recursive:true,force:true});
root=fixture();manifest(root);fs.writeFileSync(path.join(root,"assets/audio/music/menu/test.mp3"),"changed");assert.ok(validate(root).some(x=>x.includes("SHA-256 mismatch")),"tampered file is rejected");fs.rmSync(root,{recursive:true,force:true});
root=fs.mkdtempSync(path.join(os.tmpdir(),"um-assets-"));fs.mkdirSync(path.join(root,"assets"),{recursive:true});fs.writeFileSync(path.join(root,"assets/manifest.json"),JSON.stringify({version:1,images:{bad:{path:"assets/../outside.png"}},audio:{},games:{},licenses:[]}));assert.ok(validate(root).some(x=>x.includes("unsafe asset path")),"path traversal is rejected");fs.rmSync(root,{recursive:true,force:true});
root=fixture();manifest(root);fs.writeFileSync(path.join(root,"assets/audio/music/menu/rogue.mp3"),Buffer.from([0x49,0x44,0x33]));assert.ok(validate(root).some(x=>x.includes("unregistered binary")),"unregistered files are rejected");fs.rmSync(root,{recursive:true,force:true});
console.log("Asset manifest: redistribution/legal metadata, SHA-256, path traversal, MP3 signature and orphan file tests: OK");
