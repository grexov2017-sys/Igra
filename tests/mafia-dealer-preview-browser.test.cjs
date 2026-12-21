"use strict";
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
(async()=>{
 const browser=await chromium.launch({headless:true,args:["--no-sandbox","--enable-webgl","--ignore-gpu-blocklist","--use-gl=angle","--use-angle=swiftshader"]});
 const page=await browser.newPage({viewport:{width:1280,height:900}});
 const errors=[],failed=[],consoleMessages=[],badResponses=[];
 page.on("pageerror",error=>errors.push(error.stack||error.message));
 page.on("console",message=>consoleMessages.push(message.type()+": "+message.text()));
 page.on("response",response=>{if(response.status()>=400)badResponses.push(response.status()+" "+response.url());});
 page.on("requestfailed",request=>failed.push(request.url()+": "+request.failure()?.errorText));
 const origin="http://127.0.0.1:8765";
 await page.route("**/*",route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 try{
  await page.goto(origin+"/projects/mafia-shared/dealer-preview.html",{waitUntil:"domcontentloaded",timeout:30000});
  try{await page.waitForFunction(()=>document.querySelector("#status")?.textContent.includes("Готово"),null,{timeout:30000});}
  catch(error){
   const diagnostics=await page.evaluate(()=>({title:document.title,status:document.querySelector("#status")?.textContent,body:document.body.innerText.slice(0,2500),preview:window.__UMDealerPreview?{loading:window.__UMDealerPreview.loading,current:!!window.__UMDealerPreview.current}:null,canvas:!!document.querySelector("#mount canvas")}));
   console.error("DEALER_PREVIEW_DIAGNOSTICS",JSON.stringify({diagnostics,errors,failed,badResponses,consoleMessages}));
   throw error;
  }
  const first=await page.evaluate(()=>{
   const state=window.__UMDealerPreview.current;
   const canvas=document.querySelector("#mount canvas");
   return {boneCount:new Set(Object.values(state.rig.bones)).size,hasRightHand:!!state.rig.bones["Bip01 R Hand"],clips:state.rig.clipNames,canvas:!!canvas,canvasSize:canvas?[canvas.width,canvas.height]:null,webgl:!!(canvas&&(canvas.getContext("webgl2")||canvas.getContext("webgl")))};
  });
  assert.equal(first.boneCount,80,"Businesswoman model must load all 80 named bones");
  assert.equal(first.hasRightHand,true,"actual Bip01 R Hand bone must bind");
  assert.deepEqual(first.clips,["Idle","Talk","Thoughtful","Walk"]);
  assert.equal(first.canvas,true,"Three.js renderer must mount a canvas");
  assert.ok(first.canvasSize[0]>0&&first.canvasSize[1]>0,"renderer canvas must have a drawing buffer");
  assert.equal(first.webgl,true,"WebGL context must be available");
  await page.selectOption("#motion","WALK");
  await page.click("#play");
  await page.waitForFunction(()=>document.querySelector("#status")?.textContent.includes("Клип завершён: walk"),null,{timeout:10000});
  await page.selectOption("#character","female-party-01");
  await page.waitForFunction(()=>document.querySelector("#status")?.textContent.includes("Готово"),null,{timeout:30000});
  const second=await page.evaluate(()=>({boneCount:new Set(Object.values(window.__UMDealerPreview.current.rig.bones)).size,hasRightHand:!!window.__UMDealerPreview.current.rig.bones["Bip01 R Hand"],clips:window.__UMDealerPreview.current.rig.clipNames}));
  assert.equal(second.boneCount,80,"Female Party model must load all 80 named bones");
  assert.equal(second.hasRightHand,true);
  assert.deepEqual(second.clips,["Idle","Talk","Thoughtful","Walk"]);
  assert.deepEqual(errors,[],"preview must not emit uncaught browser errors");
  assert.deepEqual(failed,[],"preview must not request remote runtime assets");
  console.log("Mafia dealer browser preview: both GLBs, 80-bone rig, local MeshoptDecoder, four aliased clips, WebGL canvas and Walk playback verified.");
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
