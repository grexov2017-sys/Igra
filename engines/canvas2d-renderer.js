(function(root){
"use strict";
var Core=root.UMRenderCore;
function create(canvas,draw,options){
 if(!Core||!canvas||typeof draw!=="function")throw new TypeError("Canvas2DRenderer requires render core, canvas and draw callback");
 options=options||{};var active=true,raf=0,last=0,observer=null,ctx=canvas.getContext("2d"),profile=null;
 if(!ctx)throw new Error("Canvas 2D is unavailable");
 function resize(){
  var rect=canvas.getBoundingClientRect?canvas.getBoundingClientRect():{width:canvas.clientWidth||640,height:canvas.clientHeight||360};
  profile=Core.qualityFor({width:rect.width||640,height:rect.height||360,dpr:root.devicePixelRatio||1,hardwareConcurrency:root.navigator&&root.navigator.hardwareConcurrency,deviceMemory:root.navigator&&root.navigator.deviceMemory,reducedMotion:root.matchMedia&&root.matchMedia("(prefers-reduced-motion: reduce)").matches,saveData:root.navigator&&root.navigator.connection&&root.navigator.connection.saveData});
  Core.configureCanvas(canvas,profile);
 }
 function frame(now){
  if(!active)return;
  if(root.document&&root.document.hidden){raf=0;return;}
  var delta=last?Math.min(50,now-last):16.67;last=now;
  try{draw(ctx,{time:now,delta:delta,width:profile.width,height:profile.height,quality:profile});}
  catch(error){stop();if(options.onError)options.onError(error);return;}
  raf=(root.requestAnimationFrame||function(fn){return root.setTimeout(function(){fn(Date.now());},16);})(frame);
 }
 function stop(){active=false;if(raf)(root.cancelAnimationFrame||root.clearTimeout)(raf);raf=0;}
 function start(){if(active&& !raf){last=0;raf=(root.requestAnimationFrame||function(fn){return root.setTimeout(function(){fn(Date.now());},16);})(frame);}}
 function visibility(){if(root.document&&root.document.hidden){if(raf)(root.cancelAnimationFrame||root.clearTimeout)(raf);raf=0;}else if(active)start();}
 resize();
 if(typeof root.ResizeObserver==="function"){observer=new root.ResizeObserver(resize);observer.observe(canvas);}
 if(root.addEventListener)root.addEventListener("resize",resize,{passive:true});
 if(root.document)root.document.addEventListener("visibilitychange",visibility);
 if(options.autoStart!==false)start();
 return {start:start,stop:stop,resize:resize,getProfile:function(){return profile;},dispose:function(){stop();if(observer)observer.disconnect();if(root.removeEventListener)root.removeEventListener("resize",resize);if(root.document)root.document.removeEventListener("visibilitychange",visibility);}};
}
root.Canvas2DRenderer={create:create};
})(typeof globalThis!=="undefined"?globalThis:this);
