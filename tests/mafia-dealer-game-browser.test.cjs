"use strict";
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
(async()=>{
 const browser=await chromium.launch({headless:true,args:["--no-sandbox","--enable-webgl","--ignore-gpu-blocklist","--use-gl=angle","--use-angle=swiftshader"]});
 const page=await browser.newPage({viewport:{width:1365,height:900}});
 const errors=[],failed=[],consoleMessages=[],badResponses=[];
 page.on("pageerror",error=>errors.push(error.stack||error.message));
 page.on("console",message=>consoleMessages.push(message.type()+": "+message.text()));
 page.on("response",response=>{if(response.status()>=400)badResponses.push(response.status()+" "+response.url());});
 page.on("requestfailed",request=>failed.push(request.url()+": "+request.failure()?.errorText));
 const origin="http://127.0.0.1:8765";
 await page.route("**/*",route=>{
   const url=route.request().url();
   if(/^(about:|blob:|data:)/i.test(url))return route.continue();
   try{return new URL(url).origin===origin?route.continue():route.abort();}
   catch(error){return route.abort();}
  });
 async function checkFrame(target,game){
  await target.waitForFunction(()=>["ready","fallback","unavailable"].includes(document.getElementById("mafiaDealerStage")?.dataset.state),null,{timeout:10000}).catch(async error=>{
   const diagnostic=await target.evaluate(()=>{const host=document.getElementById("mafiaDealerStage");return {url:location.href,host:!!host,state:host&&host.dataset.state,error:host&&host.dataset.error,three:!!window.UMMafiaThree,scene:!!window.UMDealerRigScene,loader:!!window.UMDealerRigLoader,integration:!!window.__UMDealerGame};});
   throw new Error("dealer stage never reached ready/fallback state: "+JSON.stringify({diagnostic,errors,failed,badResponses,consoleMessages})+"; "+error.message);
  });
  const stateInfo=await target.locator("#mafiaDealerStage").evaluate(node=>({state:node.dataset.state,error:node.dataset.error}));
  assert.equal(stateInfo.state,"ready",game+" dealer stage failed: "+(stateInfo.error||"no diagnostic"));
  const result=await target.evaluate(()=>{
   const state=window.__UMDealerGame,current=state&&state.current,host=document.getElementById("mafiaDealerStage");
   return {game:state&&state.game,state:state&&state.state,bones:current?new Set(Object.values(current.rig.bones)).size:0,rightHand:!!(current&&current.rig.bones["Bip01 R Hand"]),clips:current&&current.rig.clipNames,canvas:!!(host&&host.querySelector("canvas"))};
  });
  assert.equal(result.game,game);
  assert.equal(result.state,"ready");
  assert.equal(result.bones,80);
  assert.equal(result.rightHand,true);
  assert.deepEqual(result.clips,["Idle","Talk","Thoughtful","Walk"]);
  assert.equal(result.canvas,true);
  await target.evaluate(()=>{window.__UMDealerGame.play("TALK");return true;});
 }
 try{
  await page.goto(origin+"/projects/mafia-poker-club/index.html",{waitUntil:"domcontentloaded"});
  await checkFrame(page.mainFrame(),"poker");
  await page.goto(origin+"/projects/mafia-durak-society/index.html",{waitUntil:"domcontentloaded"});
  await checkFrame(page.mainFrame(),"durak");
  await page.goto(origin+"/Hello%20World.html",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>typeof window.__UMOpenMafiaProject==="function");
  await page.evaluate(()=>window.__UMOpenMafiaProject("poker"));
  await page.waitForFunction(()=>{const frame=document.getElementById("umMafiaFrame"),doc=frame&&frame.contentDocument,stage=doc&&doc.getElementById("mafiaDealerStage");return !!(stage&&["ready","fallback","unavailable"].includes(stage.dataset.state)&&doc.defaultView.__UMDealerGame?.game==="poker");},null,{timeout:30000});
  const pokerStatus=await page.evaluate(()=>{const n=document.getElementById("umMafiaFrame")?.contentDocument?.getElementById("mafiaDealerStage");return n?{state:n.dataset.state,error:n.dataset.error}:null;});
  assert.equal(pokerStatus?.state,"ready","standalone Poker dealer stage failed: "+(pokerStatus?.error||"no stage diagnostic"));
  const pokerFrame=page.frames().find(frame=>frame.parentFrame()===page.mainFrame());
  assert.ok(pokerFrame,"standalone Poker iframe must be accessible same-origin");
  await checkFrame(pokerFrame,"poker");
  await page.evaluate(()=>window.__UMOpenMafiaProject("durak"));
  await page.waitForFunction(()=>{const frame=document.getElementById("umMafiaFrame"),doc=frame&&frame.contentDocument,stage=doc&&doc.getElementById("mafiaDealerStage");return !!(stage&&["ready","fallback","unavailable"].includes(stage.dataset.state)&&doc.defaultView.__UMDealerGame?.game==="durak");},null,{timeout:30000});
  const durakStatus=await page.evaluate(()=>{const n=document.getElementById("umMafiaFrame")?.contentDocument?.getElementById("mafiaDealerStage");return n?{state:n.dataset.state,error:n.dataset.error}:null;});
  assert.equal(durakStatus?.state,"ready","standalone Durak dealer stage failed: "+(durakStatus?.error||"no stage diagnostic"));
  const durakFrame=page.frames().find(frame=>frame.parentFrame()===page.mainFrame());
  assert.ok(durakFrame,"standalone Durak iframe must be accessible same-origin");
  await checkFrame(durakFrame,"durak");
  assert.deepEqual(errors,[],"multi-file and standalone dealer integration must not emit uncaught errors");
  assert.deepEqual(failed,[],"dealer integration must not make failed or remote requests");
  console.log("Mafia game integration browser test: Poker and Durak load both directly and inside standalone srcdoc, with 80-bone rigs, local GLBs, aliased clips and Talk playback.");
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
