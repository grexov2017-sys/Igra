(function(root){
"use strict";
function create(THREE,GLTFLoader,environment){
 if(!THREE||typeof THREE.Scene!=="function"||typeof THREE.PerspectiveCamera!=="function"||typeof THREE.WebGLRenderer!=="function")throw new TypeError("Three.js scene, camera and renderer constructors are required");
 if(typeof GLTFLoader!=="function")throw new TypeError("local GLTFLoader constructor is required");
 if(!environment)throw new TypeError("dealer scene environment is required");
 if(typeof environment.rigLoaderFactory!=="function"||typeof environment.adapterFactory!=="function"||typeof environment.runtimeFactory!=="function")throw new TypeError("rig loader, adapter and runtime factories are required");
 if(!environment.document)throw new TypeError("browser document is required");
 if(typeof environment.requestAnimationFrame!=="function"||typeof environment.cancelAnimationFrame!=="function"||typeof environment.addEventListener!=="function"||typeof environment.removeEventListener!=="function")throw new TypeError("browser animation and lifecycle APIs are required");
 function load(options){
  options=options||{};
  var mount=options.mount,path=options.path;
  if(!mount||typeof mount.appendChild!=="function")return Promise.reject(new TypeError("dealer stage mount element is required"));
  if(typeof path!=="string"||!path)return Promise.reject(new TypeError("bundled dealer GLB path is required"));
  var rigLoader;
  function createGLTFLoader(){
   var loader=new GLTFLoader();
   if(environment.meshoptDecoder){
    if(typeof loader.setMeshoptDecoder!=="function")throw new TypeError("GLTFLoader must expose setMeshoptDecoder when a local MeshoptDecoder is configured");
    loader.setMeshoptDecoder(environment.meshoptDecoder);
   }
   return loader;
  }
  try{rigLoader=environment.rigLoaderFactory(THREE,createGLTFLoader);}
  catch(error){return Promise.reject(error);}
  if(!rigLoader||typeof rigLoader.load!=="function")return Promise.reject(new TypeError("rig loader must expose load"));
  var rig=null,renderer=null,runtime=null,adapter=null,observer=null,disposed=false,resizeHandler=null,pagehideHandler=null,contextLostHandler=null,stageScene=null,camera=null,canvas=null;
  var onError=typeof options.onError==="function"?options.onError:function(){};
  function cleanup(){
   if(disposed)return;disposed=true;
   if(observer){try{observer.disconnect();}catch(e){}observer=null;}
   if(resizeHandler){try{environment.removeEventListener("resize",resizeHandler);}catch(e){}resizeHandler=null;}
   if(pagehideHandler){try{environment.removeEventListener("pagehide",pagehideHandler);}catch(e){}pagehideHandler=null;}
   if(canvas&&contextLostHandler&&typeof canvas.removeEventListener==="function"){try{canvas.removeEventListener("webglcontextlost",contextLostHandler);}catch(e){}}
   contextLostHandler=null;
   if(runtime){try{runtime.dispose();}catch(e){}runtime=null;}
   if(adapter&&typeof adapter.dispose==="function"){try{adapter.dispose();}catch(e){}}
   adapter=null;
   if(rig){try{rig.dispose();}catch(e){}rig=null;}
   if(renderer){
    try{renderer.dispose();}catch(e){}
    try{if(typeof renderer.forceContextLoss==="function")renderer.forceContextLoss();}catch(e){}
    renderer=null;
   }
   if(canvas&&canvas.parentNode){try{canvas.parentNode.removeChild(canvas);}catch(e){}}
   canvas=null;
  }
  function resize(){
   if(disposed||!renderer||!camera)return;
   var rect=mount.getBoundingClientRect?mount.getBoundingClientRect():{width:mount.clientWidth||640,height:mount.clientHeight||360};
   var width=Math.max(1,rect.width||640),height=Math.max(1,rect.height||360);
   camera.aspect=width/height;camera.updateProjectionMatrix();
   renderer.setSize(width,height,false);
  }
  function fail(error){
   cleanup();
   try{onError(error);}catch(e){}
   throw error;
  }
  var phaseClips=options.phaseClips||{},requiredClips=(options.requiredClips||[]).slice();
  Object.keys(phaseClips).forEach(function(phase){var clip=phaseClips[phase];if(clip&&requiredClips.indexOf(clip)<0)requiredClips.push(clip);});
  return rigLoader.load(path,{requiredBones:options.requiredBones||[],requiredClips:requiredClips,animationPaths:options.animationPaths||[],animationClipNames:options.animationClipNames||[]}).then(function(loaded){
   rig=loaded;
   if(disposed){rig.dispose();return null;}
   try{
    stageScene=new THREE.Scene();
    camera=new THREE.PerspectiveCamera(options.fov||34,1,0.1,100);
    if(camera.position&&typeof camera.position.set==="function")camera.position.set.apply(camera.position,options.cameraPosition||[0,1.8,5.6]);
    stageScene.add(new THREE.AmbientLight(0xffffff,options.ambientIntensity||1.35));
    var key=new THREE.DirectionalLight(0xffe2b2,options.keyIntensity||2.1);
    if(key.position&&typeof key.position.set==="function")key.position.set(-2,4,5);
    stageScene.add(key);
    if(rig.scene.position&&typeof rig.scene.position.set==="function")rig.scene.position.set.apply(rig.scene.position,options.modelPosition||[0,0,0]);
    if(rig.scene.rotation&&typeof rig.scene.rotation.set==="function")rig.scene.rotation.set.apply(rig.scene.rotation,options.modelRotation||[0,0,0]);
    if(rig.scene.scale&&typeof rig.scene.scale.set==="function")rig.scene.scale.set.apply(rig.scene.scale,options.modelScale||[1,1,1]);
    stageScene.add(rig.scene);
    renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"});
    renderer.setPixelRatio(Math.max(0.5,Math.min(environment.devicePixelRatio||1,options.maxPixelRatio||1.5)));
    if("outputColorSpace" in renderer&&THREE.SRGBColorSpace)renderer.outputColorSpace=THREE.SRGBColorSpace;
    if("toneMapping" in renderer&&THREE.ACESFilmicToneMapping!==undefined)renderer.toneMapping=THREE.ACESFilmicToneMapping;
    canvas=renderer.domElement;
    canvas.setAttribute("aria-hidden","true");canvas.setAttribute("role","presentation");
    canvas.style.cssText="position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;";
    if(environment.getComputedStyle&&environment.getComputedStyle(mount).position==="static")mount.style.position="relative";
    mount.appendChild(canvas);
    if(typeof canvas.addEventListener==="function"){
     contextLostHandler=function(event){
      if(event&&typeof event.preventDefault==="function")event.preventDefault();
      if(canvas)canvas.style.display="none";
      if(runtime&&typeof runtime.stop==="function")runtime.stop();
      try{onError(new Error("dealer WebGL context lost; keeping the HTML game playable"));}catch(e){}
     };
     canvas.addEventListener("webglcontextlost",contextLostHandler,false);
    }
    resize();
    adapter=environment.adapterFactory(THREE,rig,{
     phaseClips:options.phaseClips||{},markerAt:options.markerAt,
     attachCard:options.attachCard,releaseCard:options.releaseCard,restoreCard:options.restoreCard
    });
    runtime=environment.runtimeFactory(adapter,{
     document:environment.document,
     requestAnimationFrame:environment.requestAnimationFrame.bind(environment),
     cancelAnimationFrame:environment.cancelAnimationFrame.bind(environment),
     addEventListener:environment.addEventListener.bind(environment),
     removeEventListener:environment.removeEventListener.bind(environment)
    },{
     reducedMotion:!!(environment.matchMedia&&environment.matchMedia("(prefers-reduced-motion: reduce)").matches),
     render:function(){renderer.render(stageScene,camera);},
     onError:function(error){if(canvas)canvas.style.display="none";if(adapter&&typeof adapter.stop==="function")adapter.stop();onError(error);}
    });
    if(environment.ResizeObserver){observer=new environment.ResizeObserver(resize);observer.observe(mount);}
    else if(environment.addEventListener){resizeHandler=resize;environment.addEventListener("resize",resizeHandler);}
    renderer.render(stageScene,camera);
    pagehideHandler=cleanup;
    environment.addEventListener("pagehide",pagehideHandler);
    runtime.start();
    return {scene:stageScene,camera:camera,renderer:renderer,rig:rig,adapter:adapter,runtime:runtime,resize:resize,dispose:cleanup,isDisposed:function(){return disposed;}};
   }catch(error){return fail(error);}
  },fail);
 }
 return {load:load};
}
var api={create:create};
if(typeof module!=="undefined"&&module.exports)module.exports=api;
if(root)root.UMDealerRigScene=api;
})(typeof window!=="undefined"?window:null);
