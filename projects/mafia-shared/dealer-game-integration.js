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
 var api=global.UMMafiaThree,assetUrls=createAssetUrls(),current=null,stage=null,procedural=null,disposed=false;
 var modelPath="assets/source-candidates/"+(game==="poker"?"businesswoman-02.glb":"female-party-01.glb");
 var animationPaths=["assets/source-candidates/female-idle.glb","assets/source-candidates/female-talk.glb","assets/source-candidates/female-thoughtful.glb","assets/source-candidates/female-walk.glb"];
 var animationClipNames=[["Idle"],["Talk"],["Thoughtful"],["Walk"]];
 var phaseClips={IDLE:"Idle",TALK:"Talk",THOUGHTFUL:"Thoughtful",WALK:"Walk"};
 function revoke(){Object.keys(assetUrls).forEach(function(key){URL.revokeObjectURL(assetUrls[key]);});assetUrls={};}
 function cleanup(){
  if(disposed)return;disposed=true;
  if(current&&current.sequence)current.sequence.destroy();
  if(procedural){procedural.dispose();procedural=null;}
  if(current){current.dispose();current=null;}
  revoke();
 }
 function play(phase){
  if(!current||disposed||reducedMotion)return Promise.resolve(false);
  return current.adapter.animate(phase).catch(function(error){if(!/cancelled|disposed/i.test(error.message||""))host.dataset.error=error.message||"animation failed";return false;});
 }
 function deal(){
  if(!current||!current.sequence||disposed||reducedMotion)return Promise.resolve(false);
  return current.sequence.deal({id:"dealer-card-"+Date.now()},game==="poker"?"player":"table").catch(function(error){
   if(!/cancelled|destroyed|disposed/i.test(error.message||""))host.dataset.error=error.message||"dealer sequence failed";
   return false;
  });
 }
 if(!api||!global.UMDealerRigScene||!global.UMDealerRigLoader||!global.UMDealerRigAdapter||!global.UMDealerRigRuntime||!global.UMDealerSequence||!global.UMDealerProceduralClips){
  host.dataset.state="unavailable";host.dataset.error="local Three.js or dealer rig modules are missing";host.hidden=true;return;
 }
 var environment=localEnvironment(),reducedMotion=!!(environment.matchMedia&&environment.matchMedia("(prefers-reduced-motion: reduce)").matches);
 function rigLoaderFactory(THREE,loaderFactory){
  var loader=global.UMDealerRigLoader.create(THREE,function(){
   var instance=loaderFactory(),original=instance.loadAsync.bind(instance);
   instance.loadAsync=function(path){return original(assetUrls[path]||("../mafia-shared/"+path));};
   return instance;
  });
  return {load:function(path,options){
   return loader.load(path,options).then(function(rig){
    try{
     procedural=global.UMDealerProceduralClips.create(THREE,rig,{game:game});
     rig.clips=rig.clips.concat(procedural.clips);
     rig.clipNames=rig.clips.map(function(clip){return clip.name;});
     Object.keys(procedural.phaseClips).forEach(function(phase){phaseClips[phase]=procedural.phaseClips[phase];});
     return rig;
    }catch(error){if(procedural){procedural.dispose();procedural=null;}rig.dispose();throw error;}
   });
  }};
 }
 var adapterFactory=function(THREE,rig,options){return global.UMDealerRigAdapter.create(THREE,rig,options);};
 var runtimeFactory=function(adapter,env,options){return global.UMDealerRigRuntime.create(adapter,env,options);};
 try{
  stage=global.UMDealerRigScene.create(api.THREE,api.GLTFLoader,{...environment,meshoptDecoder:api.MeshoptDecoder,rigLoaderFactory:rigLoaderFactory,adapterFactory:adapterFactory,runtimeFactory:runtimeFactory});
  stage.load({
   mount:host,path:modelPath,animationPaths:animationPaths,animationClipNames:animationClipNames,
   requiredBones:["Bip01 R Hand","Bip01 R Forearm","Bip01 Spine","Bip01 Head"],
   requiredClips:["Idle","Talk","Thoughtful","Walk"],phaseClips:phaseClips,
   attachCard:function(){if(procedural)procedural.attachCard();},
   releaseCard:function(){if(procedural)procedural.releaseCard();},
   restoreCard:function(){if(procedural)procedural.restoreCard();},
   modelPosition:[0,-0.03,0],modelRotation:[0,0,0],modelScale:[0.88,0.88,0.88],
   cameraPosition:[0,0.95,3.8],fov:30,maxPixelRatio:1.15,
   onError:function(error){host.dataset.state="fallback";host.dataset.error=error.message||"WebGL unavailable";}
  }).then(function(mounted){
   if(disposed){if(mounted)mounted.dispose();return;}
   if(!mounted)throw new Error("dealer stage did not mount");
   current=mounted;
   current.procedural=procedural;
   current.cardProp=procedural&&procedural.card;
   current.sequence=global.UMDealerSequence.create(current.adapter,{
    onState:function(state){host.dataset.dealerSequenceState=state;},
    onMarker:function(marker){host.dataset.dealerLastMarker=marker;if(marker==="grip")host.dataset.dealerCardVisibleAtGrip=String(!!(procedural&&procedural.card&&procedural.card.visible));}
   });
   host.dataset.dealerSequenceState="IDLE";
   host.dataset.state="ready";
   if(reducedMotion)play("IDLE");else deal();
  }).catch(function(error){
   host.dataset.state="fallback";host.dataset.error=error.message||"dealer load failed";host.replaceChildren();
   if(procedural){procedural.dispose();procedural=null;}
   revoke();
  });
 }catch(error){
  host.dataset.state="fallback";host.dataset.error=error.message||"dealer init failed";
  if(procedural){procedural.dispose();procedural=null;}
  revoke();return;
 }
 var actionIds=game==="poker"?["fold","checkCall","raise","allin"]:["primary","take","pass"];
 actionIds.forEach(function(id){var button=document.getElementById(id);if(button)button.addEventListener("click",function(){play("TALK");});});
 var newButton=document.getElementById(game==="poker"?"next":"new");
 if(newButton)newButton.addEventListener("click",function(){deal();});
 global.addEventListener("pagehide",cleanup,{once:true});
 global.__UMDealerGame={game:game,get current(){return current;},get state(){return host.dataset.state||"loading";},play:play,deal:deal,dispose:cleanup};
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount,{once:true});else mount();
})(window);
