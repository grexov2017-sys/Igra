(function(root){
"use strict";
function createRigLoader(THREE,loaderFactory){
 if(!THREE||typeof THREE.AnimationMixer!=="function")throw new TypeError("THREE.AnimationMixer is required");
 if(typeof loaderFactory!=="function")throw new TypeError("a local GLTF loader factory is required");
 function isLocalAsset(path){
  return typeof path==="string"&&path.length>0&&!/^(?:[a-z]+:)?\/\//i.test(path)&&!/^data:/i.test(path)&&!path.split(/[?#]/)[0].startsWith("/");
 }
 async function load(path,options){
  options=options||{};
  if(!isLocalAsset(path))throw new Error("dealer model must use a bundled relative asset path");
  var loader=loaderFactory(),gltf;
  if(!loader||typeof loader.loadAsync!=="function")throw new TypeError("GLTF loader must expose loadAsync");
  try{
   gltf=await loader.loadAsync(path);
   if(!gltf||!gltf.scene||typeof gltf.scene.traverse!=="function")throw new Error("GLB has no traversable scene");
   var skinned=[],bones=Object.create(null);
   gltf.scene.traverse(function(node){
    if(node&&node.isSkinnedMesh)skinned.push(node);
    if(node&&node.isBone&&node.name)bones[node.name]=node;
   });
   if(!skinned.length)throw new Error("GLB contains no skinned mesh");
   var required=(options.requiredBones||[]).filter(Boolean);
   var missingBones=required.filter(function(name){return !bones[name];});
   if(missingBones.length)throw new Error("GLB is missing required bones: "+missingBones.join(", "));
   var clips=gltf.animations||[],clipNames=clips.map(function(clip){return clip.name;});
   var requiredClips=(options.requiredClips||[]).filter(Boolean);
   var missingClips=requiredClips.filter(function(name){return clipNames.indexOf(name)<0;});
   if(missingClips.length)throw new Error("GLB is missing required clips: "+missingClips.join(", "));
   var mixer=new THREE.AnimationMixer(gltf.scene),disposed=false;
   function dispose(){
    if(disposed)return;disposed=true;
    try{mixer.stopAllAction();}catch(e){}
    try{if(typeof mixer.uncacheRoot==="function")mixer.uncacheRoot(gltf.scene);}catch(e){}
    skinned.forEach(function(mesh){
     try{if(mesh.skeleton&&typeof mesh.skeleton.dispose==="function")mesh.skeleton.dispose();}catch(e){}
    });
    try{gltf.scene.traverse(function(node){
     if(node&&node.isMesh&&node.geometry&&typeof node.geometry.dispose==="function")node.geometry.dispose();
     if(node&&node.isMesh&&node.material){
      (Array.isArray(node.material)?node.material:[node.material]).forEach(function(material){
       if(material&&typeof material.dispose==="function")material.dispose();
      });
     }
    });}catch(e){}
   }
   return {scene:gltf.scene,mixer:mixer,clips:clips,clipNames:clipNames,bones:bones,skinnedMeshes:skinned,dispose:dispose,isDisposed:function(){return disposed;}};
  }catch(error){
   if(gltf&&gltf.scene&&typeof gltf.scene.traverse==="function"){
    try{gltf.scene.traverse(function(node){if(node&&node.isMesh&&node.geometry&&node.geometry.dispose)node.geometry.dispose();if(node&&node.isMesh&&node.material){(Array.isArray(node.material)?node.material:[node.material]).forEach(function(m){if(m&&m.dispose)m.dispose();});}});}catch(e){}
   }
   throw error;
  }
 }
 return {load:load,isLocalAsset:isLocalAsset};
}
var api={create:createRigLoader};
if(typeof module!=="undefined"&&module.exports)module.exports=api;
if(root)root.UMDealerRigLoader=api;
})(typeof window!=="undefined"?window:null);
