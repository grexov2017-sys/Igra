(function(root){
"use strict";
function create(adapter,environment,options){
 environment=environment||{};
 options=options||{};
 if(!adapter||typeof adapter.update!=="function")throw new TypeError("dealer rig adapter update is required");
 if(typeof environment.requestAnimationFrame!=="function"||typeof environment.cancelAnimationFrame!=="function")throw new TypeError("animation frame scheduler is required");
 var doc=environment.document||null,maxDelta=Math.max(0.001,Number(options.maxDelta)||0.05);
 var reduced=!!options.reducedMotion,onRender=typeof options.render==="function"?options.render:function(){};
 var onError=typeof options.onError==="function"?options.onError:function(){};
 var running=false,disposed=false,raf=0,last=null;
 function schedule(){
  if(!running||disposed||raf||reduced||(doc&&doc.hidden))return;
  raf=environment.requestAnimationFrame(frame);
 }
 function frame(timestamp){
  raf=0;
  if(!running||disposed||(doc&&doc.hidden))return;
  var now=Number(timestamp)||0,delta=last===null?0:Math.max(0,Math.min(maxDelta,(now-last)/1000));
  last=now;
  try{adapter.update(delta);onRender(delta,now);}
  catch(error){stop();try{onError(error);}catch(e){}return;}
  schedule();
 }
 function stop(){
  running=false;last=null;
  if(raf){environment.cancelAnimationFrame(raf);raf=0;}
 }
 function start(){
  if(disposed||reduced)return false;
  running=true;last=null;schedule();return true;
 }
 function visibility(){
  if(!running||disposed)return;
  if(doc&&doc.hidden){if(raf){environment.cancelAnimationFrame(raf);raf=0;}last=null;}
  else{last=null;schedule();}
 }
 function pagehide(){dispose();}
 function dispose(){
  if(disposed)return;
  stop();disposed=true;
  if(doc&&typeof doc.removeEventListener==="function")doc.removeEventListener("visibilitychange",visibility);
  if(typeof environment.removeEventListener==="function")environment.removeEventListener("pagehide",pagehide);
  if(typeof adapter.dispose==="function")adapter.dispose();
 }
 if(doc&&typeof doc.addEventListener==="function")doc.addEventListener("visibilitychange",visibility);
 if(typeof environment.addEventListener==="function")environment.addEventListener("pagehide",pagehide);
 return {start:start,stop:stop,dispose:dispose,isRunning:function(){return running;},isDisposed:function(){return disposed;}};
}
var api={create:create};
if(typeof module!=="undefined"&&module.exports)module.exports=api;
if(root)root.UMDealerRigRuntime=api;
})(typeof window!=="undefined"?window:null);
