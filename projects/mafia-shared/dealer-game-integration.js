(function(global){
"use strict";
function localEnvironment(){
 return {
  document:document,devicePixelRatio:global.devicePixelRatio||1,
  requestAnimationFrame:global.requestAnimationFrame.bind(global),cancelAnimationFrame:global.cancelAnimationFrame.bind(global),
  addEventListener:global.addEventListener.bind(global),removeEventListener:global.removeEventListener.bind(global),
  ResizeObserver:global.ResizeObserver,matchMedia:global.matchMedia.bind(global),getComputedStyle:global.getComputedStyle.bind(global)
 };
}
function createAssetUrls(){
 var payload=global.__UMDealerAssetPayload;
 if(!payload||typeof payload!=="object")return {};
 var urls={};
 Object.keys(payload).forEach(function(path){
  var binary=global.atob(payload[path]),bytes=new Uint8Array(binary.length);
  for(var i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  urls[path]=URL.createObjectURL(new Blob([bytes],{type:"model/gltf-binary"}));
 });
 return urls;
}
function mount(){
 var host=document.getElementById("mafiaDealerStage");
 if(!host||host.__umMounted)return;
 host.__umMounted=true;
 var game=host.getAttribute("data-dealer-game")==="durak"?"durak":"poker";
 var api=global.UMMafiaThree,assetUrls=createAssetUrls(),current=null,stage=null,disposed=false;
 var modelPath="assets/source-candidates/"+(game==="poker"?"businesswoman-02.glb":"female-party-01.glb");
 var animationPaths=["assets/source-candidates/female-idle.glb","assets/source-candidates/female-talk.glb","assets/source-candidates/female-thoughtful.glb","assets/source-candidates/female-walk.glb"];
 var animationClipNames=[["Idle"],["Talk"],["Thoughtful"],["Walk"]];
 var phaseClips={IDLE:"Idle",TALK:"Talk",THOUGHTFUL:"Thoughtful",WALK:"Walk"};
 function revoke(){Object.keys(assetUrls).forEach(function(key){URL.revokeObjectURL(assetUrls[key]);});assetUrls={};}
 function cleanup(){if(disposed)return;disposed=true;if(current){current.dispose();current=null;}revoke();}
 function play(phase){if(!current||disposed)return Promise.resolve(false);return current.adapter.animate(phase).catch(function(error){if(!/cancelled|disposed/i.test(error.message||""))host.dataset.error=error.message||"animation failed";return false;});}
 if(!api||!global.UMDealerRigScene||!global.UMDealerRigLoader||!global.UMDealerRigAdapter||!global.UMDealerRigRuntime){host.dataset.state="unavailable";host.dataset.error="local Three.js or dealer rig modules are missing";host.hidden=true;return;}
 var environment=localEnvironment();
 function rigLoaderFactory(THREE,loaderFactory){
  return global.UMDealerRigLoader.create(THREE,function(){
   var loader=loaderFactory(),original=loader.loadAsync.bind(loader);
   loader.loadAsync=function(path){return original(assetUrls[path]||("../mafia-shared/"+path));};
   return loader;
  });
 }
 var adapterFactory=function(THREE,rig,options){return global.UMDealerRigAdapter.create(THREE,rig,options);};
 var runtimeFactory=function(adapter,env,options){return global.UMDealerRigRuntime.create(adapter,env,options);};
 try{
  stage=global.UMDealerRigScene.create(api.THREE,api.GLTFLoader,{...environment,meshoptDecoder:api.MeshoptDecoder,rigLoaderFactory:rigLoaderFactory,adapterFactory:adapterFactory,runtimeFactory:runtimeFactory});
  stage.load({
   mount:host,path:modelPath,animationPaths:animationPaths,animationClipNames:animationClipNames,
   requiredBones:["Bip01 R Hand","Bip01 R Forearm","Bip01 Spine","Bip01 Head"],
   requiredClips:["Idle","Talk","Thoughtful","Walk"],phaseClips:phaseClips,
   modelPosition:[0,-0.03,0],modelRotation:[0,0,0],modelScale:[0.88,0.88,0.88],
   cameraPosition:[0,0.95,3.8],fov:30,maxPixelRatio:1.15,
   onError:function(error){host.dataset.state="fallback";host.dataset.error=error.message||"WebGL unavailable";}
  }).then(function(mounted){
   if(disposed){if(mounted)mounted.dispose();return;}
   if(!mounted)throw new Error("dealer stage did not mount");
   current=mounted;host.dataset.state="ready";play("IDLE");
  }).catch(function(error){host.dataset.state="fallback";host.dataset.error=error.message||"dealer load failed";host.replaceChildren();revoke();});
 }catch(error){host.dataset.state="fallback";host.dataset.error=error.message||"dealer init failed";revoke();return;}
 var actionIds=game==="poker"?["fold","checkCall","raise","allin"]:["primary","take","pass"];
 actionIds.forEach(function(id){var button=document.getElementById(id);if(button)button.addEventListener("click",function(){play("TALK");});});
 var newButton=document.getElementById(game==="poker"?"next":"new");
 if(newButton)newButton.addEventListener("click",function(){play("THOUGHTFUL");});
 global.addEventListener("pagehide",cleanup,{once:true});
 global.__UMDealerGame={game:game,get current(){return current;},get state(){return host.dataset.state||"loading";},play:play,dispose:cleanup};
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount,{once:true});else mount();
})(window);
