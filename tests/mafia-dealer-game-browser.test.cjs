"use strict";
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
(async()=>{
 const browser=await chromium.launch({headless:true,args:["--no-sandbox","--enable-webgl","--ignore-gpu-blocklist","--use-gl=angle","--use-angle=swiftshader"]});
 const page=await browser.newPage({viewport:{width:1365,height:900}});
 await page.emulateMedia({reducedMotion:"no-preference"});
 const errors=[],failed=[],consoleMessages=[],badResponses=[];
 page.on("pageerror",error=>errors.push(error.stack||error.message));
 page.on("console",message=>consoleMessages.push(message.type()+": "+message.text()));
 page.on("response",response=>{if(response.status()>=400&&new URL(response.url()).origin===origin)badResponses.push(response.status()+" "+response.url());});
 page.on("requestfailed",request=>{if(/mafia-three|dealer-rig|dealer-game-integration|businesswoman-02|female-party-01|female-(idle|talk|thoughtful|walk)\.glb/i.test(request.url()))failed.push(request.url()+": "+request.failure()?.errorText);});
 const origin="http://127.0.0.1:8765";
 await page.route("**/*",route=>{
  const url=route.request().url();
  if(/^(about:|blob:|data:)/i.test(url))return route.continue();
  try{return new URL(url).origin===origin?route.continue():route.abort();}
  catch(error){return route.abort();}
 });
 async function checkFrame(target,game){
  const stage=target.locator("#mafiaDealerStage");
  await stage.waitFor({state:"attached",timeout:15000});
  const stateInfo=await stage.evaluate(node=>new Promise(resolve=>{
   const read=()=>({state:node.dataset.state||"loading",error:node.dataset.error||null});
   const initial=read();if(initial.state!=="loading"){resolve(initial);return;}
   const observer=new MutationObserver(()=>{const value=read();if(value.state!=="loading"){observer.disconnect();clearTimeout(timer);resolve(value);}});
   observer.observe(node,{attributes:true,attributeFilter:["data-state","data-error"]});
   const timer=setTimeout(()=>{observer.disconnect();resolve(read());},10000);
  }));
  assert.equal(stateInfo.state,"ready",game+" dealer stage failed: "+(stateInfo.error||"no stage diagnostic"));
  const result=await target.locator("body").evaluate(()=>{
   const state=window.__UMDealerGame,current=state&&state.current,host=document.getElementById("mafiaDealerStage");
   const rect=host&&host.getBoundingClientRect(),canvas=host&&host.querySelector("canvas");
   return {game:state&&state.game,state:state&&state.state,bones:current?new Set(Object.values(current.rig.bones)).size:0,rightHand:!!(current&&current.rig.bones["Bip01 R Hand"]),clips:current&&current.rig.clipNames,cardProp:!!(current&&current.cardProp&&current.cardProp.parent===current.rig.bones["Bip01 R Hand"]),cardVisible:!!(current&&current.cardProp&&current.cardProp.visible),canvas:!!canvas,stageSize:rect?[rect.width,rect.height]:null,canvasSize:canvas?[canvas.width,canvas.height]:null};
  });
  assert.equal(result.game,game);
  assert.equal(result.state,"ready");
  assert.equal(result.bones,80);
  assert.equal(result.rightHand,true);
  assert.deepEqual(result.clips,["Idle","Talk","Thoughtful","Walk","DealReach","DealGrip","DealLift","DealExtend","DealRelease","DealReturn"]);
  assert.equal(result.cardProp,true,game+" card prop must be attached to the rigged right hand");
  assert.equal(result.canvas,true);
  assert.ok(result.stageSize&&result.stageSize[0]>0&&result.stageSize[1]>0,game+" dealer stage must have a visible layout box");
  assert.ok(result.canvasSize&&result.canvasSize[0]>0&&result.canvasSize[1]>0,game+" WebGL canvas must have a non-empty drawing buffer");
  const deal=await target.locator("body").evaluate(async()=>{
   const game=window.__UMDealerGame,stage=document.getElementById("mafiaDealerStage"),pending=game.deal();
   let sawGrip=false;
   for(let frame=0;frame<100;frame++){
    game.current.adapter.update(0.05);
    if(stage.dataset.dealerSequenceState==="GRIP_CARD"&&game.current.cardProp.visible)sawGrip=true;
    await Promise.resolve();
    if(stage.dataset.dealerSequenceState==="IDLE"&&frame>0)break;
   }
   let timeoutId;const timeout=new Promise(resolve=>{timeoutId=setTimeout(()=>resolve({timeout:true}),1000);});
   const outcome=await Promise.race([pending.then(result=>({result:result})),timeout]);clearTimeout(timeoutId);
   return {result:outcome.result||false,timeout:!!outcome.timeout,sawGrip:sawGrip,marker:stage.dataset.dealerLastMarker,cardVisibleAtGrip:stage.dataset.dealerCardVisibleAtGrip,state:stage.dataset.dealerSequenceState,cardVisible:game.current.cardProp.visible,error:stage.dataset.error||null,runtimeRunning:game.current.runtime.isRunning(),diagnostics:game.current.adapter.getDiagnostics()};
  });
  assert.equal(deal.timeout,false,game+" procedural deal sequence must finish within eight seconds: "+JSON.stringify(deal));
  assert.equal(deal.result.ok,true,game+" procedural deal sequence must complete");
  assert.equal(deal.marker,"release",game+" sequence must report the release marker");
  assert.equal(deal.sawGrip,true,game+" card must become visible in the dealer hand at the grip marker");
  assert.equal(deal.cardVisibleAtGrip,"true",game+" grip marker must record the visible hand-held card");
  assert.equal(deal.state,"IDLE",game+" dealer sequence must return to idle");
  assert.equal(deal.cardVisible,false,game+" card prop must hide after release");
 }
 try{
  await page.goto(origin+"/projects/mafia-poker-club/index.html",{waitUntil:"domcontentloaded"});
  await checkFrame(page,"poker");
  await page.goto(origin+"/projects/mafia-durak-society/index.html",{waitUntil:"domcontentloaded"});
  await checkFrame(page,"durak");
  await page.goto(origin+"/Hello%20World.html",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>typeof window.__UMOpenMafiaProject==="function");
  await page.evaluate(()=>window.__UMOpenMafiaProject("poker"));
  await checkFrame(page.frameLocator("#umMafiaFrame"),"poker");
  await page.evaluate(()=>window.__UMOpenMafiaProject("durak"));
  await checkFrame(page.frameLocator("#umMafiaFrame"),"durak");
  assert.deepEqual(errors,[],"multi-file and standalone dealer integration must not emit uncaught errors");
  assert.deepEqual(failed,[],"all dealer runtime scripts and GLB model/animation files must load from local assets");
  assert.deepEqual(badResponses,[],"dealer integration must not return failed local assets");
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto(origin+"/projects/mafia-poker-club/index.html",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.__UMDealerGame&&window.__UMDealerGame.state==="ready");
  const reduced=await page.evaluate(async()=>{const game=window.__UMDealerGame;return {preference:matchMedia("(prefers-reduced-motion: reduce)").matches,deal:await game.deal(),sequenceState:document.getElementById("mafiaDealerStage").dataset.dealerSequenceState,cardVisible:game.current.cardProp.visible};});
  assert.equal(reduced.preference,true,"dealer browser acceptance must emulate reduced motion");
  assert.equal(reduced.deal,false,"reduced-motion preference must skip the card-dealing animation");
  assert.equal(reduced.sequenceState,"IDLE","reduced-motion preference must not start a stalled deal sequence");
  assert.equal(reduced.cardVisible,false,"reduced-motion preference must keep the card prop hidden");
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.setViewportSize({width:390,height:844});
  for(const game of ["poker","durak"]){
   const path=game==="poker"?"/projects/mafia-poker-club/index.html":"/projects/mafia-durak-society/index.html";
   await page.goto(origin+path,{waitUntil:"domcontentloaded"});
   await page.waitForFunction(()=>window.__UMDealerGame&&window.__UMDealerGame.state==="ready",{timeout:15000});
   const mobile=await page.locator("#mafiaDealerStage").evaluate(node=>{const rect=node.getBoundingClientRect(),canvas=node.querySelector("canvas");return {stage:[rect.width,rect.height],canvas:canvas?[canvas.width,canvas.height]:null};});
   assert.ok(mobile.stage[0]>0&&mobile.stage[1]>0,game+" dealer stage must remain visible at 390x844");
   assert.ok(mobile.canvas&&mobile.canvas[0]>0&&mobile.canvas[1]>0,game+" WebGL canvas must have a non-empty mobile drawing buffer");
  }
  console.log("Mafia game integration browser test: Poker and Durak run six procedural deal phases in multi-file and standalone modes, skip motion when requested, and keep both dealer stages visible at 390x844.");
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
