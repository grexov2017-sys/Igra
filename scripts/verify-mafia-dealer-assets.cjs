"use strict";
const fs=require("node:fs");
const path=require("node:path");
const crypto=require("node:crypto");
const root=path.resolve(__dirname,"..");
const manifestPath=path.join(root,"projects/mafia-shared/dealer-assets.json");
function fail(message){throw new Error("Dealer asset gate: "+message);}
function inside(base,relative){
  if(typeof relative!=="string"||!relative||/^[a-z][a-z0-9+.-]*:/i.test(relative)||relative.startsWith("//")||relative.includes("\\")||path.isAbsolute(relative)||relative.split(/[\\/]/).includes(".."))fail("asset paths must be relative and cannot traverse directories");
  const resolved=path.resolve(base,relative);
  if(resolved!==base&&!resolved.startsWith(base+path.sep))fail("asset path escapes repository");
  return resolved;
}
function sha256(file){return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");}
function validateGLB(bytes,id,requireRigged){
  if(bytes.length<20||bytes.toString("ascii",0,4)!=="glTF")fail(id+": invalid GLB magic/header");
  if(bytes.readUInt32LE(4)!==2)fail(id+": GLB version must be 2");
  if(bytes.readUInt32LE(8)!==bytes.length)fail(id+": GLB declared total length does not match file");
  let offset=12,document=null,hasJSON=false;
  while(offset<bytes.length){
    if(offset+8>bytes.length)fail(id+": truncated GLB chunk header");
    const length=bytes.readUInt32LE(offset);
    const type=bytes.readUInt32LE(offset+4);
    offset+=8;
    if(length%4!==0||offset+length>bytes.length)fail(id+": invalid GLB chunk length");
    if(type===0x4E4F534A){
      if(hasJSON)fail(id+": duplicate GLB JSON chunk");
      try{document=JSON.parse(bytes.toString("utf8",offset,offset+length).replace(/ +$/g,""));}
      catch(_){fail(id+": invalid GLB JSON chunk");}
      if(!document||!document.asset||document.asset.version!=="2.0")fail(id+": glTF asset.version must be 2.0");
      hasJSON=true;
    }
    offset+=length;
  }
  if(offset!==bytes.length||!hasJSON)fail(id+": GLB must contain a complete JSON chunk");
  for(const key of (requireRigged===false?["nodes","animations","scenes"]:["nodes","meshes","skins","scenes"])) {
    if(!Array.isArray(document[key])||!document[key].length)fail(id+": GLB must contain non-empty "+key);
  }
  if(requireRigged!==false&&!document.skins.some(skin=>Array.isArray(skin.joints)&&skin.joints.length))fail(id+": GLB has no usable skin joints");
  if(requireRigged!==false&&document.animations!==undefined&&!Array.isArray(document.animations))fail(id+": GLB animations must be an array when present");
  return document;
}
function validateAnimationClips(document,id,modelNodeNames){
  if(!Array.isArray(document.animations))fail(id+": animations must be an array");
  for(const [clipIndex,clip] of document.animations.entries()){
    if(!clip||typeof clip.name!=="string"||!clip.name.trim())fail(id+": animation "+clipIndex+" has no name");
    if(!Array.isArray(clip.samplers)||!clip.samplers.length||!Array.isArray(clip.channels)||!clip.channels.length)fail(id+": animation "+clip.name+" must contain samplers and channels");
    for(const [channelIndex,channel] of clip.channels.entries()){
      if(!channel||!Number.isInteger(channel.sampler)||channel.sampler<0||channel.sampler>=clip.samplers.length)fail(id+": animation "+clip.name+" channel "+channelIndex+" has an invalid sampler index");
      const target=channel.target;
      if(!target||!Number.isInteger(target.node)||target.node<0||target.node>=document.nodes.length)fail(id+": animation "+clip.name+" channel "+channelIndex+" has an invalid target node");
      if(!["translation","rotation","scale","weights"].includes(target.path))fail(id+": animation "+clip.name+" channel "+channelIndex+" has an invalid target path");
      const targetName=document.nodes[target.node]&&document.nodes[target.node].name;
      if(!targetName||!modelNodeNames.has(targetName))fail(id+": animation "+clip.name+" targets node not present in dealer rig: "+(targetName||target.node));
    }
    for(const [samplerIndex,sampler] of clip.samplers.entries()){
      if(!sampler||!Number.isInteger(sampler.input)||!Number.isInteger(sampler.output)||sampler.input<0||sampler.output<0)fail(id+": animation "+clip.name+" sampler "+samplerIndex+" has invalid accessors");
      if(!Array.isArray(document.accessors)||sampler.input>=document.accessors.length||sampler.output>=document.accessors.length)fail(id+": animation "+clip.name+" sampler "+samplerIndex+" references missing accessors");
    }
  }
}
function verify(manifest,base){
  if(!manifest||manifest.schemaVersion!==1)fail("unsupported manifest schema");
  if(!["not-integrated","ready"].includes(manifest.status))fail("status must be not-integrated or ready");
  const runtime=manifest.runtime||{};
  const characters=manifest.characters||[];
  if(!Array.isArray(characters))fail("characters must be an array");
  if(manifest.status==="not-integrated"){
    if(characters.length)fail("not-integrated manifest cannot list shippable characters");
    if(runtime.threeModule||runtime.gltfLoaderModule||runtime.decoderModule)fail("runtime modules cannot be declared ready before asset integration");
    return {ready:false,characters:0};
  }
  for(const key of ["threeModule","gltfLoaderModule"]) {
    if(typeof runtime[key]!=="string")fail("ready manifest requires "+key);
    const file=inside(base,runtime[key]);
    if(!fs.existsSync(file)||!fs.statSync(file).isFile())fail("missing local runtime module: "+runtime[key]);
  }
  if(runtime.decoderModule){
    const file=inside(base,runtime.decoderModule);
    if(!fs.existsSync(file)||!fs.statSync(file).isFile())fail("missing local decoder module: "+runtime.decoderModule);
  }
  if(!characters.length)fail("ready manifest requires at least one character");
  const ids=new Set();
  for(const [index,item] of characters.entries()){
    if(!item||typeof item.id!=="string"||!item.id.trim())fail("character "+index+" needs an id");
    if(ids.has(item.id))fail("duplicate character id: "+item.id);
    ids.add(item.id);
    if(typeof item.model!=="string"||!item.model.endsWith(".glb"))fail(item.id+": model must be a local .glb");
    const model=inside(base,item.model);
    if(!fs.existsSync(model)||!fs.statSync(model).isFile())fail(item.id+": missing GLB "+item.model);
    const bytes=fs.readFileSync(model);
    const gltf=validateGLB(bytes,item.id,true);
    if(Array.isArray(gltf.extensionsRequired)&&gltf.extensionsRequired.includes("EXT_meshopt_compression")&&!runtime.decoderModule)fail(item.id+": GLB requires EXT_meshopt_compression but no local decoderModule is configured");
    const declared=Number(item.bytes);
    if(!Number.isSafeInteger(declared)||declared!==bytes.length)fail(item.id+": declared byte size does not match file");
    if(bytes.length>4*1024*1024)fail(item.id+": GLB exceeds 4 MiB review threshold");
    if(typeof item.sha256!=="string"||item.sha256!==sha256(model))fail(item.id+": SHA-256 mismatch");
    if(typeof item.licenseFile!=="string")fail(item.id+": licenseFile is required");
    const license=inside(base,item.licenseFile);
    if(!fs.existsSync(license)||!fs.statSync(license).isFile())fail(item.id+": license file missing or empty");
    const licenseText=fs.readFileSync(license,"utf8");
    if(!licenseText.trim())fail(item.id+": license file missing or empty");
    if(!["MIT","CC0-1.0"].includes(item.license))fail(item.id+": only reviewed MIT or CC0-1.0 licenses are accepted");
    const licenseEvidence=item.license==="MIT"?/MIT License|Permission is hereby granted, free of charge/i:/CC0 1\.0(?: Universal)?/i;
    if(!licenseEvidence.test(licenseText))fail(item.id+": license file does not contain the declared "+item.license+" terms");
    if(typeof item.sourceUrl!=="string"||!/^https:\/\//i.test(item.sourceUrl))fail(item.id+": sourceUrl must be an HTTPS provenance link");
    if(item.commercialUse!==true||item.redistribution!==true)fail(item.id+": commercial use and redistribution must be explicitly approved");
    if(!Array.isArray(item.requiredBones)||!item.requiredBones.length)fail(item.id+": requiredBones must list the actual rig bone names");
    if(typeof item.handBone!=="string"||!item.handBone.trim()||!item.requiredBones.includes(item.handBone))fail(item.id+": handBone must name one of requiredBones");
    if(!Array.isArray(item.requiredClips)||!item.requiredClips.includes("Idle"))fail(item.id+": requiredClips must include Idle");
    const nodeNames=new Set(gltf.nodes.map(node=>node&&node.name).filter(name=>typeof name==="string"));
    for(const bone of item.requiredBones)if(!nodeNames.has(bone))fail(item.id+": GLB is missing required bone node "+bone);
    const clipNames=new Set();
    if(Array.isArray(gltf.animations)&&gltf.animations.length){
      validateAnimationClips(gltf,item.id,nodeNames);
      for(const animation of gltf.animations)clipNames.add(animation.name);
    }
    const animationAssets=item.animationAssets||[];
    if(!Array.isArray(animationAssets))fail(item.id+": animationAssets must be an array");
    for(const [animationIndex,asset] of animationAssets.entries()){
      if(!asset||typeof asset.path!=="string"||!asset.path.endsWith(".glb"))fail(item.id+": animation asset "+animationIndex+" must be a local .glb");
      const animationFile=inside(base,asset.path);
      if(!fs.existsSync(animationFile)||!fs.statSync(animationFile).isFile())fail(item.id+": missing animation GLB "+asset.path);
      const animationBytes=fs.readFileSync(animationFile);
      const animationGltf=validateGLB(animationBytes,item.id+" animation "+animationIndex,false);
      if(!Number.isSafeInteger(Number(asset.bytes))||Number(asset.bytes)!==animationBytes.length)fail(item.id+": animation byte size mismatch for "+asset.path);
      if(typeof asset.sha256!=="string"||asset.sha256!==sha256(animationFile))fail(item.id+": animation SHA-256 mismatch for "+asset.path);
      if(Array.isArray(animationGltf.extensionsRequired)&&animationGltf.extensionsRequired.includes("EXT_meshopt_compression")&&!runtime.decoderModule)fail(item.id+": animation GLB requires EXT_meshopt_compression but no local decoderModule is configured");
      const animationNodes=new Set(animationGltf.nodes.map(node=>node&&node.name).filter(name=>typeof name==="string"));
      for(const bone of item.requiredBones)if(!animationNodes.has(bone))fail(item.id+": animation GLB "+asset.path+" is missing required bone node "+bone);
      validateAnimationClips(animationGltf,item.id+" animation "+animationIndex,nodeNames);
      if(!Array.isArray(asset.clipNames)||asset.clipNames.length!==animationGltf.animations.length||asset.clipNames.some(name=>typeof name!=="string"||!name.trim()))fail(item.id+": animation asset "+asset.path+" needs one semantic clipNames alias per source clip");
      for(const [clipIndex,animation] of animationGltf.animations.entries()){
        const alias=asset.clipNames[clipIndex];
        if(clipNames.has(alias))fail(item.id+": duplicate animation clip alias "+alias);
        clipNames.add(alias);
      }
    }
    for(const clip of item.requiredClips)if(!clipNames.has(clip))fail(item.id+": missing required animation clip "+clip);
  }
  return {ready:true,characters:characters.length};
}
if(require.main===module){
  try{
    const manifest=JSON.parse(fs.readFileSync(manifestPath,"utf8"));
    const result=verify(manifest,root);
    console.log(result.ready
      ?"Dealer asset gate: READY ("+result.characters+" licensed local character(s))."
      :"Dealer asset gate: NOT INTEGRATED (correctly marked; no GLB or runtime bundle claimed).");
  }catch(error){console.error(error.message);process.exitCode=1;}
}
module.exports={verify};
