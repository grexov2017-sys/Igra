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
function createCanvas(canvas,draw,options){if(!root.Canvas2DRenderer)throw new Error("Canvas2DRenderer module is not loaded");var r=root.Canvas2DRenderer.create(canvas,draw,options);active.add(r);var dispose=r.dispose;r.dispose=function(){dispose();active.delete(r);};return r;}
function createWebGL(canvas,options){if(!root.WebGL2Renderer)throw new Error("WebGL2Renderer module is not loaded");return root.WebGL2Renderer.create(canvas,options);}
function disposeAll(){Array.from(active).forEach(function(x){if(x&&x.stop)x.stop();else if(x&&x.dispose)x.dispose();});active.clear();}
var api={version:"1.0.0",quality:profileFor,capabilities:Core.capabilities,tween:tween,createCanvas:createCanvas,createWebGL:createWebGL,disposeAll:disposeAll,setReducedMotion:function(value){reduced=!!value;},get reducedMotion(){return reduced;},get activeCount(){return active.size;}};
root.UMAnimationEngine=api;
if(root.document){root.document.addEventListener("visibilitychange",function(){if(root.document.hidden)Array.from(active).forEach(function(x){if(x&&x.stop)x.stop();});});}
})(typeof globalThis!=="undefined"?globalThis:this);
