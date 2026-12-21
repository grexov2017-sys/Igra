"use strict";
const assert=require("node:assert/strict");
const sceneFactory=require("../projects/mafia-shared/dealer-rig-scene.js");
function fixture(){
 const calls=[],listeners={},docListeners={},canvasListeners={},mount={style:{},clientWidth:800,clientHeight:450,children:[],appendChild(node){node.parentNode=this;this.children.push(node);},removeChild(node){this.children=this.children.filter(x=>x!==node);node.parentNode=null;},getBoundingClientRect(){return {width:800,height:450};}};
 class Scene{constructor(){this.children=[];}add(node){this.children.push(node);}}
 class Camera{constructor(fov,aspect,near,far){this.fov=fov;this.position={set:(...v)=>{this.positionValue=v;}};}updateProjectionMatrix(){calls.push("projection");}}
 class Light{constructor(color,intensity){this.color=color;this.intensity=intensity;this.position={set:(...v)=>{this.positionValue=v;}};}}
 class Renderer{constructor(opts){this.options=opts;this.domElement={style:{},setAttribute(){},addEventListener:(n,fn)=>{canvasListeners[n]=fn;},removeEventListener:(n,fn)=>{if(canvasListeners[n]===fn)delete canvasListeners[n];},parentNode:null};this.outputColorSpace=null;this.toneMapping=null;}setPixelRatio(v){this.pixelRatio=v;}setSize(w,h){this.size=[w,h];}render(scene,camera){calls.push("render");}dispose(){calls.push("renderer-dispose");}forceContextLoss(){calls.push("context-loss");}}
 const rigScene={name:"dealer",position:{set:(...v)=>{rigScene.positionValue=v;}},rotation:{set:(...v)=>{rigScene.rotationValue=v;}},scale:{set:(...v)=>{rigScene.scaleValue=v;}}};
 const rig={scene:rigScene,dispose(){calls.push("rig-dispose");}};
 const adapter={update(){},dispose(){calls.push("adapter-dispose");}};
 let runtimeOptions=null,runtimeEnvironment=null;
 const runtime={start(){calls.push("runtime-start");return true;},stop(){calls.push("runtime-stop");},dispose(){calls.push("runtime-dispose");adapter.dispose();}};
 const env={
  document:{hidden:false,addEventListener:(n,fn)=>{docListeners[n]=fn;},removeEventListener:(n,fn)=>{if(docListeners[n]===fn)delete docListeners[n];}},
  devicePixelRatio:3,
  requestAnimationFrame:fn=>{calls.push("raf");return 1;},cancelAnimationFrame:id=>calls.push("cancel:"+id),
  addEventListener:(n,fn)=>{listeners[n]=fn;},removeEventListener:n=>{delete listeners[n];},
  matchMedia:()=>({matches:false}),getComputedStyle:()=>({position:"static"}),meshoptDecoder:{ready:Promise.resolve()},
  ResizeObserver:class{constructor(fn){this.fn=fn;}observe(){calls.push("observe");}disconnect(){calls.push("disconnect");}},
  rigLoaderFactory:(THREE,loaderFactory)=>{calls.push("loader-factory");return {load:async(path,opts)=>{const createdLoader=loaderFactory();assert.equal(createdLoader.decoder,env.meshoptDecoder);calls.push("load:"+path);assert.deepEqual(opts.requiredBones,path==="assets/vera.glb"?["RightHand"]:[]);assert.deepEqual(opts.requiredClips,path==="assets/vera.glb"?["Grip"]:[]);assert.deepEqual(opts.animationPaths,path==="assets/vera.glb"?["assets/f_idle.glb","assets/f_talk.glb"]:[]);assert.deepEqual(opts.animationClipNames,path==="assets/vera.glb"?[["Idle"],["Talk"]]:[]);return rig;}};},
  adapterFactory:(THREE,loaded,opts)=>{calls.push("adapter-factory");assert.equal(loaded,rig);if(opts.phaseClips&&opts.phaseClips.GRIP_CARD)assert.equal(opts.phaseClips.GRIP_CARD,"Grip");return adapter;},
  runtimeFactory:(a,e,o)=>{runtimeEnvironment=e;runtimeOptions=o;assert.equal(a,adapter);return runtime;}
 };
 const THREE={Scene,PerspectiveCamera:Camera,AmbientLight:Light,DirectionalLight:Light,WebGLRenderer:Renderer,SRGBColorSpace:"srgb",ACESFilmicToneMapping:1};
 class GLTFLoader{setMeshoptDecoder(decoder){this.decoder=decoder;return this;}}
 return {calls,mount,env,listeners,canvasListeners,THREE,GLTFLoader,rig,adapter,runtime,get runtimeOptions(){return runtimeOptions;},get runtimeEnvironment(){return runtimeEnvironment;}};
}
(async function(){
 const f=fixture(),stage=sceneFactory.create(f.THREE,f.GLTFLoader,f.env);
 const mounted=await stage.load({mount:f.mount,path:"assets/vera.glb",requiredBones:["RightHand"],animationPaths:["assets/f_idle.glb","assets/f_talk.glb"],animationClipNames:[["Idle"],["Talk"]],phaseClips:{GRIP_CARD:"Grip"},modelPosition:[0,0.2,0],modelRotation:[0,Math.PI,0],modelScale:[1.1,1.1,1.1]});
 assert.equal(f.mount.children.length,1);
 assert.equal(mounted.rig,f.rig);
 assert.deepEqual(f.rig.scene.positionValue,[0,0.2,0]);
 assert.deepEqual(f.rig.scene.rotationValue,[0,Math.PI,0]);
 assert.deepEqual(f.rig.scene.scaleValue,[1.1,1.1,1.1]);
 assert.equal(mounted.renderer.pixelRatio,1.5);
 assert.equal(mounted.renderer.size[0],800);
 assert.ok(f.calls.includes("runtime-start"));
 assert.ok(f.calls.includes("render"));
 assert.equal(f.runtimeOptions.reducedMotion,false);
 mounted.dispose();mounted.dispose();
 assert.equal(mounted.isDisposed(),true);
 assert.equal(f.mount.children.length,0);
 for(const call of ["disconnect","runtime-dispose","rig-dispose","renderer-dispose","context-loss"])assert.ok(f.calls.includes(call),call);
 assert.equal(f.calls.filter(x=>x==="rig-dispose").length,1);
 assert.equal(f.calls.filter(x=>x==="renderer-dispose").length,1);

 const lost=fixture(),lostErrors=[];
 const lostStage=await sceneFactory.create(lost.THREE,lost.GLTFLoader,lost.env).load({mount:lost.mount,path:"assets/context-loss.glb",onError:e=>lostErrors.push(e)});
 let prevented=false;
 lost.canvasListeners.webglcontextlost({preventDefault(){prevented=true;}});
 assert.equal(prevented,true);
 assert.equal(lostStage.renderer.domElement.style.display,"none");
 assert.ok(lostErrors[0] instanceof Error);
 assert.match(lostErrors[0].message,/WebGL context lost/);
 assert.ok(lost.calls.includes("runtime-stop"),"WebGL loss pauses the dealer animation loop");
 lostStage.dispose();
 assert.equal(lost.canvasListeners.webglcontextlost,undefined);

 const failed=fixture(),failure=new Error("adapter init failed");
 failed.env.adapterFactory=()=>{throw failure;};
 const errors=[];
 await assert.rejects(sceneFactory.create(failed.THREE,failed.GLTFLoader,failed.env).load({mount:failed.mount,path:"assets/fail.glb",onError:e=>errors.push(e)}),/adapter init failed/);
 assert.equal(errors[0],failure);
 assert.equal(failed.mount.children.length,0);
 assert.ok(failed.calls.includes("rig-dispose"));
 assert.ok(failed.calls.includes("renderer-dispose"));

 const hidden=fixture();
 const hiddenStage=await sceneFactory.create(hidden.THREE,hidden.GLTFLoader,hidden.env).load({mount:hidden.mount,path:"assets/hidden.glb"});
 hidden.listeners.pagehide();
 assert.equal(hiddenStage.isDisposed(),true);
 assert.equal(hidden.mount.children.length,0);
 assert.ok(hidden.calls.includes("rig-dispose"));
 assert.ok(hidden.calls.includes("renderer-dispose"));
 assert.ok(hidden.calls.includes("adapter-dispose"));
 assert.equal(hidden.listeners.pagehide,undefined);

 const disposal=fixture();
 disposal.env.runtimeFactory=()=>({start(){},dispose(){throw new Error("runtime dispose fault");}});
 const disposalStage=await sceneFactory.create(disposal.THREE,disposal.GLTFLoader,disposal.env).load({mount:disposal.mount,path:"assets/dispose.glb"});
 disposalStage.dispose();
 assert.equal(disposalStage.isDisposed(),true);
 assert.equal(disposal.mount.children.length,0);
 assert.ok(disposal.calls.includes("rig-dispose"));
 assert.ok(disposal.calls.includes("renderer-dispose"));
 assert.ok(disposal.calls.includes("adapter-dispose"));

 const noDecoderSupport=fixture();
 noDecoderSupport.GLTFLoader=class{};
 await assert.rejects(sceneFactory.create(noDecoderSupport.THREE,noDecoderSupport.GLTFLoader,noDecoderSupport.env).load({mount:noDecoderSupport.mount,path:"assets/no-decoder.glb"}),/setMeshoptDecoder/);
 const invalid=fixture();
 assert.throws(()=>sceneFactory.create(invalid.THREE,invalid.GLTFLoader,{}),/rig loader, adapter and runtime factories/);
 await assert.rejects(sceneFactory.create(invalid.THREE,invalid.GLTFLoader,invalid.env).load({mount:invalid.mount,path:""}),/bundled dealer GLB path/);
 const noLoader=fixture();noLoader.env.rigLoaderFactory=()=>({});
 await assert.rejects(sceneFactory.create(noLoader.THREE,noLoader.GLTFLoader,noLoader.env).load({mount:noLoader.mount,path:"assets/no-loader.glb"}),/rig loader must expose load/);
 console.log("Mafia dealer rig scene: local GLB stage mount, camera/lights, mobile pixel-ratio cap, external animation asset and semantic clip alias forwarding, local MeshoptDecoder injection, fallback cleanup and idempotent disposal verified.");
})().catch(error=>{console.error(error);process.exitCode=1;});
