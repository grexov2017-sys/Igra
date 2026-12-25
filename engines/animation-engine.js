(function(root){
"use strict";
var Core=root.UMRenderCore,active=new Set(),reduced=!!(root.matchMedia&&root.matchMedia("(prefers-reduced-motion: reduce)").matches);
function now(){return root.performance&&root.performance.now?root.performance.now():Date.now();}
function raf(fn){return (root.requestAnimationFrame||function(cb){return root.setTimeout(function(){cb(now());},16);})(fn);}
function caf(id){return (root.cancelAnimationFrame||root.clearTimeout)(id);}
function profileFor(width,height){return Core.qualityFor({width:width,height:height,dpr:root.devicePixelRatio||1,hardwareConcurrency:root.navigator&&root.navigator.hardwareConcurrency,deviceMemory:root.navigator&&root.navigator.deviceMemory,reducedMotion:reduced,saveData:root.navigator&&root.navigator.connection&&root.navigator.connection.saveData});}
function tween(options){
 options=options||{};var duration=reduced?0:Math.max(0,+options.duration||300),from=+options.from||0,to=options.to===undefined?1:+options.to,ease=typeof options.ease==="function"?options.ease:function(t){return 1-Math.pow(1-t,3);},start=now(),id=0,stopped=false;
 function tick(t){if(stopped)return;var p=duration?Math.min(1,(t-start)/duration):1; if(options.update)options.update(from+(to-from)*ease(p),p);if(p<1)id=raf(tick);else{active.delete(api);if(options.complete)options.complete();}}
 var api={stop:function(){stopped=true;if(id)caf(id);active.delete(api);}};active.add(api);id=raf(tick);return api;
}
function frameLoop(onFrame,options){
 if(typeof onFrame!=="function")throw new TypeError("frameLoop requires a callback");
 options=options||{};var running=false,stopped=false,frameId=0,last=0;
 function stop(){if(stopped)return;stopped=true;running=false;if(frameId)caf(frameId);frameId=0;active.delete(api);}
 function tick(timestamp){
  frameId=0;if(!running||stopped)return;
  var current=typeof timestamp==="number"?timestamp:now(),delta=last?Math.max(0,Math.min(50,current-last)):16.67;last=current;
  var keepGoing=true;
  try{keepGoing=onFrame({time:current,delta:delta})!==false;}catch(error){stop();if(options.onError)options.onError(error);return;}
  if(keepGoing&&running&&!stopped)frameId=raf(tick);else stop();
 }
 function start(){if(stopped||running)return api;running=true;last=0;active.add(api);frameId=raf(tick);return api;}
 var api={start:start,stop:stop,dispose:stop,get running(){return running;},get stopped(){return stopped;}};
 if(options.autoStart!==false)start();
 return api;
}
function createCanvas(canvas,draw,options){if(!root.Canvas2DRenderer)throw new Error("Canvas2DRenderer module is not loaded");var r=root.Canvas2DRenderer.create(canvas,draw,options);active.add(r);var stop=r.stop,dispose=r.dispose;r.stop=function(){stop();active.delete(r);};r.dispose=function(){dispose();active.delete(r);};return r;}
function animateElement(element,keyframes,options){
 if(!element||typeof element.animate!=="function")return null;
 options=options||{};
 var settings={duration:240,easing:"ease-out",fill:"both"};
 Object.keys(options).forEach(function(k){if(k!=="onComplete")settings[k]=options[k];});
 if(reduced)settings.duration=0;
 var animation;
 try{animation=element.animate(keyframes,settings);}catch(_){return null;}
 var done=false,handle;
 function release(){if(done)return;done=true;active.delete(handle);if(typeof options.onComplete==="function")options.onComplete();}
 handle={animation:animation,stop:function(){if(done)return;try{animation.cancel();}catch(_){}release();},dispose:function(){this.stop();}};
 if(animation.addEventListener){animation.addEventListener("finish",release,{once:true});animation.addEventListener("cancel",release,{once:true});}
 else{animation.onfinish=release;animation.oncancel=release;}
 active.add(handle);
 return handle;
}
function createWebGL(canvas,options){if(!root.WebGL2Renderer)throw new Error("WebGL2Renderer module is not loaded");return root.WebGL2Renderer.create(canvas,options);}
function disposeAll(){Array.from(active).forEach(function(x){if(x&&x.stop)x.stop();else if(x&&x.dispose)x.dispose();});active.clear();}
var api={version:"1.0.0",quality:profileFor,capabilities:Core.capabilities,tween:tween,frameLoop:frameLoop,animateElement:animateElement,createCanvas:createCanvas,createWebGL:createWebGL,disposeAll:disposeAll,setReducedMotion:function(value){reduced=!!value;},get reducedMotion(){return reduced;},get activeCount(){return active.size;}};
root.UMAnimationEngine=api;

})(typeof globalThis!=="undefined"?globalThis:this);
