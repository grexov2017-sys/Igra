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

function puzzleFixture(count=1000){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"um-puzzles-"));
 const relativeFiles=[],licenses=[],items=[];
 const image=Buffer.from("RIFF0000WEBP");
 const imageSha=require("node:crypto").createHash("sha256").update(image).digest("hex");
 for(let i=0;i<count;i++){
  const relative="assets/puzzles/nature/image-"+i+".webp";
  const file=path.join(root,relative);
  fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,image);
  relativeFiles.push(relative);
  items.push({id:"puzzle-"+i,theme:"nature",path:relative,sha256:imageSha});
  licenses.push({path:relative,spdx:"CC-BY-SA-3.0",creator:"Test creator",title:"Test image "+i,sourceUrl:"https://example.org/source/"+i,licenseUrl:"https://creativecommons.org/licenses/by-sa/3.0",redistribution:true,commercialUse:true,attributionText:"Test creator. Test image "+i,shareAlike:true,sha256:imageSha});
 }
 const nested={version:1,total:count,items};
 const nestedPath=path.join(root,"assets/puzzles/manifest.json");
 fs.writeFileSync(nestedPath,JSON.stringify(nested));
 licenses.push({path:"assets/puzzles/manifest.json",spdx:"MIT",creator:"Igra project",title:"Puzzle manifest",sourceUrl:"https://example.org/project",licenseUrl:"https://opensource.org/license/mit",redistribution:true,commercialUse:true,sha256:sha256(nestedPath)});
 const first=relativeFiles[0];
 const m={version:1,images:{},audio:{music:{},victory:{},sfx:{}},games:{jigsaw:{images:[{path:first,required:true}],requiredFiles:["assets/puzzles/manifest.json"]}},licenses};
 fs.writeFileSync(path.join(root,"assets/manifest.json"),JSON.stringify(m));
 return root;
}

let root=fixture();manifest(root);assert.deepEqual(validate(root),[],"licensed, checksummed MP3 passes");fs.rmSync(root,{recursive:true,force:true});
root=fixture();manifest(root,false);assert.ok(validate(root).some(x=>x.includes("no license record")),"unlicensed file is rejected");fs.rmSync(root,{recursive:true,force:true});
root=fixture();manifest(root);fs.writeFileSync(path.join(root,"assets/audio/music/menu/test.mp3"),"changed");assert.ok(validate(root).some(x=>x.includes("SHA-256 mismatch")),"tampered file is rejected");fs.rmSync(root,{recursive:true,force:true});
root=fs.mkdtempSync(path.join(os.tmpdir(),"um-assets-"));fs.mkdirSync(path.join(root,"assets"),{recursive:true});fs.writeFileSync(path.join(root,"assets/manifest.json"),JSON.stringify({version:1,images:{bad:{path:"assets/../outside.png"}},audio:{},games:{},licenses:[]}));assert.ok(validate(root).some(x=>x.includes("unsafe asset path")),"path traversal is rejected");fs.rmSync(root,{recursive:true,force:true});
root=fixture();manifest(root);fs.writeFileSync(path.join(root,"assets/audio/music/menu/rogue.mp3"),Buffer.from([0x49,0x44,0x33]));assert.ok(validate(root).some(x=>x.includes("unregistered binary")),"unregistered files are rejected");fs.rmSync(root,{recursive:true,force:true});
root=puzzleFixture();assert.deepEqual(validate(root),[],"all 1,000 nested puzzle images and Creative Commons licenses pass");fs.rmSync(root,{recursive:true,force:true});
root=puzzleFixture(999);assert.ok(validate(root).some(x=>x.includes("exactly 1,000")),"incomplete puzzle catalog is rejected");fs.rmSync(root,{recursive:true,force:true});
console.log("Asset manifest: legal metadata, SHA-256, path traversal, media signatures, orphan files and 1,000-image catalog verification: OK");
