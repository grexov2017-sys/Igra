(function(root){
"use strict";
function create(THREE,rig,options){
 options=options||{};
 if(!THREE||!rig||!rig.mixer||!Array.isArray(rig.clips))throw new TypeError("THREE and a loaded dealer rig are required");
 var mixer=rig.mixer,clips=Object.create(null),active=null,lastAction=null,disposed=false,updateCount=0,lastDelta=0;
 rig.clips.forEach(function(clip){if(clip&&clip.name)clips[clip.name]=clip;});
 var phaseClips=options.phaseClips||{},markerAt=options.markerAt||{grip:0.35,release:0.78};
 var onAttach=typeof options.attachCard==="function"?options.attachCard:function(){};
 var onRelease=typeof options.releaseCard==="function"?options.releaseCard:function(){};
 var onRestore=typeof options.restoreCard==="function"?options.restoreCard:function(){};
 function finish(record,error){
  if(active!==record)return;
  active=null;
  if(record.listener)mixer.removeEventListener("finished",record.listener);
  if(error)record.reject(error);else record.resolve();
 }
 function onFinished(event){
  if(active&&event&&event.action===active.action)finish(active);
 }
 if(typeof mixer.addEventListener!=="function"||typeof mixer.removeEventListener!=="function"||typeof mixer.clipAction!=="function"||typeof mixer.update!=="function")throw new TypeError("AnimationMixer event, clipAction and update methods are required");
 mixer.addEventListener("finished",onFinished);
 function animate(phase,context){
  context=context||{};
  if(disposed)return Promise.reject(new Error("dealer rig adapter disposed"));
  var clipName=phaseClips[phase];
  var clip=clips[clipName];
  if(!clip)return Promise.reject(new Error("missing dealer animation for "+phase+": "+String(clipName||"unset")));
  if(active)stop();
  if(lastAction){try{lastAction.stop();}catch(e){}lastAction=null;}
  return new Promise(function(resolve,reject){
   var action=mixer.clipAction(clip);
   if(!action) {reject(new Error("could not create dealer animation action: "+clipName));return;}
   var record={phase:phase,context:context,clip:clip,action:action,resolve:resolve,reject:reject,markers:Object.create(null)};
   active=record;lastAction=action;
   try{
    action.reset();
    if(typeof action.setLoop==="function"&&THREE.LoopOnce!==undefined)action.setLoop(THREE.LoopOnce,1);
    action.clampWhenFinished=true;
    action.play();
   }catch(error){finish(record,error);}
  });
 }
 function update(delta){
  if(disposed)return;
  var step=Math.max(0,Number(delta)||0),record=active;updateCount++;lastDelta=step;
  if(record){
   var duration=Number(record.clip.duration)||0;
   if(duration>0){
    var projectedTime=Number(record.action.time)||0;
    projectedTime+=step*(Number(record.action.timeScale)||1);
    ["grip","release"].forEach(function(marker){
     if(active!==record||record.markers[marker])return;
     var configured=markerAt[marker];
     if(configured===undefined||configured===null)return;
     var threshold=Math.max(0,Math.min(1,Number(configured)||0))*duration;
     if(projectedTime>=threshold){
      record.markers[marker]=true;
      if(record.context.markers&&record.context.markers.indexOf(marker)>=0){
       try{record.context.mark(marker);}
       catch(error){
        try{record.action.stop();}catch(e){}
        finish(record,error);
       }
      }
     }
    });
   }
  }
  mixer.update(step);
 }
 function stop(){
  if(!active){if(lastAction){try{lastAction.stop();}catch(e){}lastAction=null;}return;}
  var record=active;
  try{record.action.stop();}catch(e){}
  if(lastAction===record.action)lastAction=null;
  finish(record,new Error("dealer animation cancelled"));
 }
 function attachCard(card,seat,context){onAttach(card,seat,context);}
 function releaseCard(card,seat,context){onRelease(card,seat,context);}
 function restoreCard(card,seat,context){onRestore(card,seat,context);}
 function dispose(){
  if(disposed)return;
  stop();if(lastAction){try{lastAction.stop();}catch(e){}lastAction=null;}disposed=true;
  mixer.removeEventListener("finished",onFinished);
  try{mixer.stopAllAction();}catch(e){}
 }
 return {animate:animate,update:update,stop:stop,attachCard:attachCard,releaseCard:releaseCard,restoreCard:restoreCard,dispose:dispose,isDisposed:function(){return disposed;},getDiagnostics:function(){return {updateCount:updateCount,lastDelta:lastDelta,active:active?{phase:active.phase,clip:active.clip&&active.clip.name,duration:active.clip&&active.clip.duration,actionTime:active.action&&active.action.time,timeScale:active.action&&active.action.timeScale,enabled:active.action&&active.action.enabled,paused:active.action&&active.action.paused}:null};}};
}
var api={create:create};
if(typeof module!=="undefined"&&module.exports)module.exports=api;
if(root)root.UMDealerRigAdapter=api;
})(typeof window!=="undefined"?window:null);
