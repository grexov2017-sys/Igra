(function(root){
"use strict";
function createRigLoader(THREE,loaderFactory){
 if(!THREE||typeof THREE.AnimationMixer!=="function")throw new TypeError("THREE.AnimationMixer is required");
 if(typeof loaderFactory!=="function")throw new TypeError("a local GLTF loader factory is required");
 function isLocalAsset(path){
  if(typeof path!=="string"||!path||/[\\\\\u0000-\u001f]/.test(path))return false;
  if(/^[a-z][a-z0-9+.-]*:/i.test(path)||path.slice(0,2)==="//"||path.charAt(0)==="/"||path.slice(0,2)==="\\\\")return false;
  var pathname=path.split(/[?#]/)[0];
  if(!pathname)return false;
  var parts=pathname.split("/");
  return parts.every(function(part){
   if(!part)return false;
   var decoded;
   try{decoded=decodeURIComponent(part);}catch(e){return false;}
   return decoded!=="."&&decoded!==".."&&decoded.indexOf("/")<0&&decoded.indexOf("\\")<0;
  });
 }
 function disposeScene(scene,skinned){
  var skeletons=new Set(),geometries=new Set(),materials=new Set(),textures=new Set();
  (skinned||[]).forEach(function(mesh){if(mesh&&mesh.skeleton)skeletons.add(mesh.skeleton);});
  if(scene&&typeof scene.traverse==="function")scene.traverse(function(node){
   if(!node||!node.isMesh)return;
   if(node.geometry)geometries.add(node.geometry);
   if(node.material)(Array.isArray(node.material)?node.material:[node.material]).forEach(function(material){
    if(!material)return;
    materials.add(material);
    Object.keys(material).forEach(function(key){
     var value=material[key];
     if(value&&value.isTexture)textures.add(value);
    });
   });
  });
  skeletons.forEach(function(value){try{if(typeof value.dispose==="function")value.dispose();}catch(e){}});
  geometries.forEach(function(value){try{if(typeof value.dispose==="function")value.dispose();}catch(e){}});
  textures.forEach(function(value){try{if(typeof value.dispose==="function")value.dispose();}catch(e){}});
  materials.forEach(function(value){try{if(typeof value.dispose==="function")value.dispose();}catch(e){}});
 }
 async function load(path,options){
  options=options||{};
  if(!isLocalAsset(path))throw new Error("dealer model must use a bundled relative asset path");
  var animationPaths=options.animationPaths||[],animationClipNames=options.animationClipNames||[];
  if(!Array.isArray(animationPaths)||animationPaths.some(function(value){return !isLocalAsset(value);}))throw new Error("dealer animation assets must use bundled relative paths");
  if(!Array.isArray(animationClipNames)||(animationClipNames.length&&animationClipNames.length!==animationPaths.length))throw new Error("animationClipNames must map each external animation asset");
  if(animationClipNames.some(function(names){return !Array.isArray(names)||!names.length||names.some(function(name){return typeof name!=="string"||!name.trim();});}))throw new Error("each external animation asset needs non-empty clip name aliases");
  var loader=loaderFactory(),gltf,skinned=[],animationScenes=[],clips=[];
  if(!loader||typeof loader.loadAsync!=="function")throw new TypeError("GLTF loader must expose loadAsync");
  try{
   gltf=await loader.loadAsync(path);
   if(!gltf||!gltf.scene||typeof gltf.scene.traverse!=="function")throw new Error("GLB has no traversable scene");
   var bones=Object.create(null),discoveredBoneNames=Object.create(null);
   function normalizeBoneName(name){return String(name||"").replace(/[\\s_]+/g,"").toLowerCase();}
   function registerBone(node){
    if(!node||!node.name)return;
    bones[node.name]=node;
    bones[normalizeBoneName(node.name)]=node;
    discoveredBoneNames[node.name]=true;
   }
   gltf.scene.traverse(function(node){
    if(node&&node.isSkinnedMesh)skinned.push(node);
    if(node&&node.isBone&&node.name)registerBone(node);
   });
   if(!skinned.length)throw new Error("GLB contains no skinned mesh");
   skinned.forEach(function(mesh){
    var skeleton=mesh.skeleton;
    if(skeleton&&Array.isArray(skeleton.bones))skeleton.bones.forEach(registerBone);
   });
   var required=(options.requiredBones||[]).filter(Boolean);
   var missingBones=required.filter(function(name){return !bones[normalizeBoneName(name)];});
   required.forEach(function(name){if(bones[normalizeBoneName(name)])bones[name]=bones[normalizeBoneName(name)];});
   if(missingBones.length){
    var skeletonSummary=skinned.map(function(mesh){var list=mesh.skeleton&&mesh.skeleton.bones;return {isSkinnedMesh:!!mesh.isSkinnedMesh,skeleton:!!mesh.skeleton,boneCount:Array.isArray(list)?list.length:null,names:Array.isArray(list)?list.slice(0,8).map(function(bone){return bone&&bone.name;}):[]};});
    throw new Error("GLB is missing required bones: "+missingBones.join(", ")+"; discovered="+Object.keys(discoveredBoneNames).slice(0,12).join("|")+"; skeletons="+JSON.stringify(skeletonSummary));
   }
   clips=(gltf.animations||[]).slice();
   for(var animationIndex=0;animationIndex<animationPaths.length;animationIndex++){
    var animationLoader=loaderFactory();
    if(!animationLoader||typeof animationLoader.loadAsync!=="function")throw new TypeError("GLTF animation loader must expose loadAsync");
    var animationGltf=await animationLoader.loadAsync(animationPaths[animationIndex]);
    if(animationGltf&&animationGltf.scene)animationScenes.push(animationGltf.scene);
    if(!animationGltf||!animationGltf.scene||!Array.isArray(animationGltf.animations)||!animationGltf.animations.length)throw new Error("animation GLB has no scene or animation clips: "+animationPaths[animationIndex]);
    var aliases=animationClipNames[animationIndex]||null;
    if(aliases&&aliases.length!==animationGltf.animations.length)throw new Error("animation clip alias count does not match source clips: "+animationPaths[animationIndex]);
    var mappedClips=animationGltf.animations.map(function(sourceClip,clipIndex){
     var mapped=sourceClip&&typeof sourceClip.clone==="function"?sourceClip.clone():Object.assign({},sourceClip);
     if(aliases)mapped.name=aliases[clipIndex];
     return mapped;
    });
    clips=clips.concat(mappedClips);
   }
   var clipNames=clips.map(function(clip){return clip.name;});
   if(new Set(clipNames).size!==clipNames.length)throw new Error("dealer rig contains duplicate animation clip names");
   var requiredClips=(options.requiredClips||[]).filter(Boolean);
   var missingClips=requiredClips.filter(function(name){return clipNames.indexOf(name)<0;});
   if(missingClips.length)throw new Error("GLB is missing required clips: "+missingClips.join(", "));
   var mixer=new THREE.AnimationMixer(gltf.scene),disposed=false;
   function dispose(){
    if(disposed)return;disposed=true;
    try{mixer.stopAllAction();}catch(e){}
    try{if(typeof mixer.uncacheRoot==="function")mixer.uncacheRoot(gltf.scene);}catch(e){}
    disposeScene(gltf.scene,skinned);
    animationScenes.forEach(function(scene){disposeScene(scene,[]);});
   }
   return {scene:gltf.scene,mixer:mixer,clips:clips,clipNames:clipNames,bones:bones,skinnedMeshes:skinned,animationScenes:animationScenes,dispose:dispose,isDisposed:function(){return disposed;}};
  }catch(error){
   if(gltf&&gltf.scene)disposeScene(gltf.scene,skinned);
   animationScenes.forEach(function(scene){disposeScene(scene,[]);});
   throw error;
  }
 }
 return {load:load,isLocalAsset:isLocalAsset};
}
var api={create:createRigLoader};
if(typeof module!=="undefined"&&module.exports)module.exports=api;
if(root)root.UMDealerRigLoader=api;
})(typeof window!=="undefined"?window:null);
