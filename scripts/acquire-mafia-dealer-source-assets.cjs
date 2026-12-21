"use strict";
// One-shot source acquisition; only the branch-scoped Actions workflow commits these candidate files.
// Track the full node hierarchy as well as skin joints: Biped clips may key helper/root nodes.
// Export semantic clip aliases because the upstream source labels each single-action GLB as Take 001.
const fs=require("node:fs");
const path=require("node:path");
const crypto=require("node:crypto");
const root=path.resolve(__dirname,"..");
const output=path.join(root,"projects/mafia-shared/assets/source-candidates");
const base="https://models.codelove.in";
const models=[
 {id:"businesswoman-02",url:base+"/models/business-female-02.glb",file:"businesswoman-02.glb",role:"Poker / Vera candidate"},
 {id:"female-party-01",url:base+"/models/female-party-01.glb",file:"female-party-01.glb",role:"Durak candidate"}
];
const clips=[
 {id:"idle",runtimeClipName:"Idle",url:base+"/animations/f_idle_neutral_01.glb",file:"female-idle.glb"},
 {id:"talk",runtimeClipName:"Talk",url:base+"/animations/f_gestic_talk_neutral_01.glb",file:"female-talk.glb"},
 {id:"thoughtful",runtimeClipName:"Thoughtful",url:base+"/animations/f_gestic_thoughtful_01.glb",file:"female-thoughtful.glb"},
 {id:"walk",runtimeClipName:"Walk",url:base+"/animations/f_walk_neutral_01.glb",file:"female-walk.glb"}
];
const mit=[
"MIT License",
"",
"Permission is hereby granted, free of charge, to any person obtaining a copy",
"of this software and associated documentation files (the Software), to deal",
"in the Software without restriction, including without limitation the rights",
"to use, copy, modify, merge, publish, distribute, sublicense, and/or sell",
"copies of the Software, and to permit persons to whom the Software is",
"furnished to do so, subject to the following conditions:",
"",
"The above copyright notice and this permission notice shall be included in all",
"copies or substantial portions of the Software.",
"",
"THE SOFTWARE IS PROVIDED AS IS, WITHOUT WARRANTY OF ANY KIND, EXPRESS OR",
"IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,",
"FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE",
"AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER",
"LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,",
"OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE",
"SOFTWARE."
].join("\n")+"\n";
async function download(url,file){
 const response=await fetch(url,{redirect:"follow"});
 if(!response.ok)throw new Error("download failed ("+response.status+"): "+url);
 const bytes=Buffer.from(await response.arrayBuffer());
 if(bytes.length<20)throw new Error("download too small to be a GLB: "+url);
 fs.mkdirSync(path.dirname(file),{recursive:true});
 fs.writeFileSync(file,bytes);
 return bytes;
}
function parseGLB(bytes,label){
 if(bytes.toString("ascii",0,4)!=="glTF"||bytes.readUInt32LE(4)!==2||bytes.readUInt32LE(8)!==bytes.length)throw new Error(label+": invalid GLB header");
 let offset=12,doc=null;
 while(offset<bytes.length){
  if(offset+8>bytes.length)throw new Error(label+": truncated chunk header");
  const size=bytes.readUInt32LE(offset),type=bytes.readUInt32LE(offset+4);offset+=8;
  if(size%4||offset+size>bytes.length)throw new Error(label+": invalid chunk size");
  if(type===0x4E4F534A){
   if(doc)throw new Error(label+": duplicate JSON chunk");
   doc=JSON.parse(bytes.toString("utf8",offset,offset+size).replace(/ +$/g,""));
  }
  offset+=size;
 }
 if(offset!==bytes.length||!doc||!doc.asset||doc.asset.version!=="2.0")throw new Error(label+": missing glTF 2.0 JSON");
 return doc;
}
function sha(bytes){return crypto.createHash("sha256").update(bytes).digest("hex");}
function strings(value,out){
 if(typeof value==="string")out.push(value);
 else if(Array.isArray(value))value.forEach(item=>strings(item,out));
 else if(value&&typeof value==="object")Object.values(value).forEach(item=>strings(item,out));
 return out;
}
function inspectModel(doc,label){
 if(!Array.isArray(doc.nodes)||!Array.isArray(doc.skins)||!doc.skins.length||!Array.isArray(doc.meshes)||!doc.meshes.length)throw new Error(label+": model is not a skinned character GLB");
 const joints=[...new Set(doc.skins.flatMap(s=>Array.isArray(s.joints)?s.joints:[]))];
 if(!joints.length||joints.some(index=>!Number.isInteger(index)||!doc.nodes[index]))throw new Error(label+": invalid skin joint references");
 const bones=joints.map(index=>doc.nodes[index].name).filter(Boolean);
 if(bones.length!==joints.length)throw new Error(label+": unnamed skin joint found");
 const handCandidates=bones.filter(name=>/hand|wrist/i.test(name));
 if(!handCandidates.length)throw new Error(label+": no hand/wrist bone found in actual skin joints");
 return {bones,nodeNames:doc.nodes.map(node=>node&&node.name).filter(Boolean),handCandidates,extensionsRequired:doc.extensionsRequired||[],copyright:doc.asset.copyright||null,extras:doc.asset.extras||null};
}
function inspectClip(doc,label,modelBones,modelNodeNames){
 if(!Array.isArray(doc.nodes)||!Array.isArray(doc.animations)||!doc.animations.length)throw new Error(label+": skeleton-only animation GLB has no clips/nodes");
 const nodeNames=new Set(doc.nodes.map(node=>node&&node.name).filter(Boolean));
 for(const bone of modelBones)if(!nodeNames.has(bone))throw new Error(label+": clip skeleton is missing model bone "+bone);
 const clips=[];
 for(const clip of doc.animations){
  if(!clip||!clip.name||!Array.isArray(clip.channels)||!clip.channels.length||!Array.isArray(clip.samplers)||!clip.samplers.length)throw new Error(label+": malformed animation clip");
  for(const channel of clip.channels){
   if(!channel||!Number.isInteger(channel.sampler)||!clip.samplers[channel.sampler])throw new Error(label+": invalid animation sampler reference");
   const target=channel.target;
   if(!target||!Number.isInteger(target.node)||!doc.nodes[target.node]||!modelNodeNames.includes(doc.nodes[target.node].name))throw new Error(label+": clip targets a bone outside the model rig");
  }
  clips.push({name:clip.name,channels:clip.channels.length});
 }
 return clips;
}
(async function main(){
 fs.mkdirSync(output,{recursive:true});
 const records=[],notices=new Set(),licenseTexts=new Set(),modelBoneSets=[];
 for(const model of models){
  const file=path.join(output,model.file),bytes=await download(model.url,file),doc=parseGLB(bytes,model.id),inspection=inspectModel(doc,model.id);
  if(bytes.length>4*1024*1024)throw new Error(model.id+": exceeds 4 MiB budget");
  if(inspection.copyright)notices.add(inspection.copyright);
  strings(inspection.extras,[]).forEach(value=>{if(/^copyright|©/i.test(value))notices.add(value);});
  if(inspection.extras&&typeof inspection.extras.licenseText==="string")licenseTexts.add(inspection.extras.licenseText);
  records.push({id:model.id,file:model.file,sourceUrl:model.url,bytes:bytes.length,sha256:sha(bytes),license:"MIT",role:model.role,boneCount:inspection.bones.length,handCandidates:inspection.handCandidates,rootNodes:inspection.nodeNames.filter(name=>/^Bip01$/i.test(name)),extensionsRequired:inspection.extensionsRequired,copyright:inspection.copyright,extras:inspection.extras});
  modelBoneSets.push({id:model.id,bones:inspection.bones,nodeNames:inspection.nodeNames,rootNodes:inspection.nodeNames.filter(name=>/^Bip01$/i.test(name))});
 }
 const commonBones=modelBoneSets[0].bones.filter(name=>modelBoneSets.every(model=>model.bones.includes(name)));
 if(!commonBones.length)throw new Error("the two selected characters do not share a Biped skeleton");
 const clipRecords=[];
 for(const clip of clips){
  const file=path.join(output,clip.file),bytes=await download(clip.url,file),doc=parseGLB(bytes,clip.id),inspections=[];
  for(const model of modelBoneSets)inspections.push(inspectClip(doc,clip.id+" against "+model.id,model.bones,model.nodeNames));
  if(doc.asset.copyright)notices.add(doc.asset.copyright);
  strings(doc.asset.extras||null,[]).forEach(value=>{if(/^copyright|©/i.test(value))notices.add(value);});
  if(doc.asset.extras&&typeof doc.asset.extras.licenseText==="string")licenseTexts.add(doc.asset.extras.licenseText);
  clipRecords.push({id:clip.id,runtimeClipName:clip.runtimeClipName,clipNames:[clip.runtimeClipName],file:clip.file,sourceUrl:clip.url,bytes:bytes.length,sha256:sha(bytes),license:"MIT",clips:inspections[0]});
 }
 if(!notices.size)throw new Error("no upstream copyright notice found in GLB asset metadata; refusing to create incomplete MIT notice");
 if(licenseTexts.size>1)throw new Error("source GLBs contain conflicting MIT license texts");
 const licenseBody=licenseTexts.size?[...licenseTexts][0]:mit;
 const missingNotices=[...notices].filter(notice=>!licenseBody.includes(notice.replace(/\.\s*MIT License\.$/i,"")));
 const licenseText=(missingNotices.length?missingNotices.join("\n")+"\n\n":"")+licenseBody;
 fs.writeFileSync(path.join(output,"LICENSE-MIT.txt"),licenseText);
 const report={schemaVersion:1,status:"source-candidates-only",source:"https://models.codelove.in/",license:"MIT",licenseFile:"LICENSE-MIT.txt",modelBoneSets,sharedBoneCount:commonBones.length,models:records,animations:clipRecords,notes:["Candidate assets only; do not mark the runtime manifest ready until visual, skeleton and integration review is complete.","The hand bone is reported as a candidate; choose the correct right-hand node after visual inspection.","No card-dealing animation is included; author and test it separately."]};
 fs.writeFileSync(path.join(output,"inspection.json"),JSON.stringify(report,null,2)+"\n");
 fs.writeFileSync(path.join(output,"README.md"),"# Mafia dealer source candidates\n\nDownloaded from the official CodeLove model catalogue. These files are unintegrated candidates, not runtime assets yet. See inspection.json for byte sizes, SHA-256, actual skin joint names, hand candidates, animation clip names and source URLs. Preserve LICENSE-MIT.txt with the redistributed files.\n\n");
 console.log("Dealer source candidates acquired and inspected: "+records.length+" character GLBs, "+clipRecords.length+" female animation GLBs, "+commonBones.length+" shared bones, "+notices.size+" upstream copyright notice(s).");
})().catch(error=>{console.error(error.stack||error);process.exitCode=1;});
