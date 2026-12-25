"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{chromium}=require("playwright");
(async()=>{
 const browser=await chromium.launch({headless:true,args:["--no-sandbox","--enable-webgl","--use-gl=angle","--use-angle=swiftshader"]});
 const context=await browser.newContext({viewport:{width:1920,height:1080},deviceScaleFactor:2,isMobile:false,hasTouch:false,reducedMotion:"reduce"});
 const page=await context.newPage(),errors=[],requests=[],frameRequests=[],consoleErrors=[],failedRequests=[],badResponses=[];page.on("pageerror",e=>errors.push(e.stack||e.message));page.on("console",m=>{if(m.type()==="error")consoleErrors.push(m.text());});page.on("request",r=>{requests.push(r.url());try{if(r.frame().parentFrame())frameRequests.push({url:r.url(),frame:r.frame().url()});}catch(_){}});page.on("requestfailed",r=>failedRequests.push({url:r.url(),error:r.failure()?.errorText||"failed"}));page.on("response",r=>{if(r.status()>=400)badResponses.push({url:r.url(),status:r.status()});});
 const origin="http://127.0.0.1:8765",entry=process.env.PORTAL_FILE||"Hello World.html",url=origin+"/"+entry.split("/").map(encodeURIComponent).join("/");
 const threeModulePath=path.join(path.dirname(require.resolve("three")),"three.module.js");
 const threeModule=fs.readFileSync(threeModulePath,"utf8");
 await page.route("**/*",async route=>{
  const u=new URL(route.request().url());
  if(u.origin===origin&&u.pathname.includes("/assets/puzzles/"))return route.fulfill({status:200,contentType:"image/gif",body:Buffer.from("R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=","base64")});
  if(u.origin===origin||u.protocol==="data:"||u.protocol==="blob:")return route.continue();
  if(u.hostname==="imlhbhmnmitryhonbqhl.supabase.co"){
   if(u.pathname==="/storage/v1/object/public/game-assets/site/vendor/three.module.js")
    return route.fulfill({status:200,contentType:"application/javascript",body:threeModule});
   if(u.pathname.startsWith("/rest/v1/"))
    return route.fulfill({status:200,contentType:"application/json",body:"[]"});
   if(u.pathname.startsWith("/storage/v1/object/public/"))
    return route.fulfill({status:404,contentType:"text/plain",body:"optional test asset not seeded"});
  }
  return route.abort();
 });
 try{
  await page.addInitScript(()=>{
   window.__UM_DURAK_FORCE_SOFTWARE_RENDERER__=true;
   let seed;
   Object.defineProperty(window,"UMJigsawCommonsSeed",{configurable:true,enumerable:true,get(){return seed;},set(value){
    if(value&&value.themes){
     Object.keys(value.themes).forEach(theme=>{
      const rows=value.themes[theme];
      if(Array.isArray(rows)&&rows[0]){
       rows[0].imageUrl="assets/puzzles/"+theme+"/ci-placeholder.svg";
       rows[0].thumbnailUrl=rows[0].imageUrl;
      }
     });
     window.__UM_DURAK_TEST_PUZZLE_FIXTURE__=true;
    }
    seed=value;
   }});
  });
  await page.goto(url,{waitUntil:"domcontentloaded",timeout:30000});
  try{await page.waitForFunction(()=>window.__UM_PORTAL_SHELL__&&window.META&&window.Play,null,{timeout:30000});}
  catch(error){const diagnostic=await page.evaluate(()=>({title:document.title,readyState:document.readyState,debug:!!window.__UM_DEBUG__,portal:!!window.__UM_PORTAL_SHELL__,hasMeta:!!window.META,hasPlay:!!window.Play,preload:window.__UM_PRELOAD__?{pct:window.__UM_PRELOAD__.pct,label:window.__UM_PRELOAD__.label,done:window.__UM_PRELOAD__.done,error:window.__UM_PRELOAD__.error}:null,scripts:Array.from(document.scripts).map(x=>x.src).filter(Boolean),body:document.body.innerText.slice(0,1200)}));console.error("PORTAL BOOT DIAGNOSTIC",JSON.stringify({diagnostic,errors,consoleErrors,failedRequests},null,2));throw error;}
  try{
   await page.waitForFunction(()=>{const p=window.__UM_PRELOAD__;return !!(p&&(p.done||p.error));},null,{timeout:40000});
  }catch(error){
   const diagnostic=await page.evaluate(()=>{const p=window.__UM_PRELOAD__,s=document.getElementById("splash"),a=document.getElementById("app");return{preload:p?{done:p.done,error:p.error,pct:p.pct,label:p.label,doneN:p.doneN,total:p.total,coreReady:p.coreReady,skippedN:p.skippedN}:null,splash:s&&s.className,appInert:!!a?.hasAttribute("inert")};});
   console.error("PRELOAD GATE DIAGNOSTIC",JSON.stringify({diagnostic,errors,consoleErrors,failedRequests,badResponses},null,2));throw error;
  }
  const preloadGate=await page.evaluate(()=>{const p=window.__UM_PRELOAD__,s=document.getElementById("splash"),a=document.getElementById("app");return{ready:!!(p&&p.done&&!p.error&&(!s||s.classList.contains("off")||getComputedStyle(s).visibility==="hidden")&&(!a||!a.hasAttribute("inert"))),done:!!(p&&p.done),error:p&&p.error,pct:p&&p.pct,label:p&&p.label,doneN:p&&p.doneN,total:p&&p.total,coreReady:p&&p.coreReady,skippedN:p&&p.skippedN,puzzleFixture:!!window.__UM_DURAK_TEST_PUZZLE_FIXTURE__,splash:!!s,splashClass:s&&s.className,appInert:!!a?.hasAttribute("inert")};});
  assert.equal(preloadGate.error,"","mandatory preload reported an error: "+JSON.stringify(preloadGate));assert.equal(preloadGate.puzzleFixture,true,"CI uses explicit local placeholder images for the ten initial puzzle slots; this does not represent live server assets");assert.equal(preloadGate.ready,true,"preload gate: "+JSON.stringify(preloadGate));assert.equal(preloadGate.pct,100);assert.equal(preloadGate.doneN,preloadGate.total);assert.match(preloadGate.label,/файлы загружены/i);
  await page.waitForFunction(()=>window.__UM_PORTAL_SHELL__&&document.querySelector("#umPortalNav"),null,{timeout:20000});
   await page.evaluate(()=>{const n=document.getElementById("umPortalNav");if(n&&n.hidden&&!Play.state)Screens.menu();});
   assert.ok(await page.locator('#umPortalNav button').count()>=6,"portal navigation buttons are attached after boot");
   const networkGuard=await page.evaluate(async()=>{if(!window.fetch.__umServerOnly)return false;try{await window.fetch("https://example.com/should-be-blocked");return false;}catch(_){return true;}});
  assert.equal(networkGuard,true,"the browser runtime rejects third-party fetches before they reach the network");
  assert.deepEqual(requests.filter(value=>{const u=new URL(value);return u.origin!==origin&&u.hostname!=="imlhbhmnmitryhonbqhl.supabase.co";}),[],"the portal must not request third-party runtime resources");

  await page.locator("#umPortalNav button").filter({hasText:"Игры"}).click();
  await page.waitForFunction(()=>document.querySelectorAll("#stage .um-game").length===39,null,{timeout:10000});
  const search=page.locator('#stage input[aria-label="Поиск игр"]');await search.fill("Дурак 3D");
  const card=page.locator("#stage .um-game").filter({hasText:"Дурак 3D"});await card.waitFor({timeout:5000});assert.equal(await card.count(),1);await card.click();
  const nameOverlay=page.locator("#ovName");if(await nameOverlay.evaluate(e=>e.classList.contains("on"))){await page.locator("#nameIn").fill("Тест");await page.locator("#nameOk").click();}
  await page.waitForFunction(()=>Play.type==="durak"&&Play.stateType==="durak"&&!!Play.state&&!!document.querySelector('#stage iframe[title="Дурак 3D — Умный мозг"]'),null,{timeout:15000});
  const selector='#stage iframe[title="Дурак 3D — Умный мозг"]',frame=page.locator(selector),durakFrame=page.frameLocator(selector);await frame.waitFor({timeout:3000});
  try{await durakFrame.locator("#loader.hide").waitFor({state:"attached",timeout:45000});}catch(error){const diagnostic=await page.evaluate(()=>{const f=document.querySelector('#stage iframe[title="Дурак 3D — Умный мозг"]'),w=f&&f.contentWindow,d=w&&w.document,l=d&&d.querySelector("#loader");return{frameSrc:f&&f.getAttribute("src"),frameReadyState:d&&d.readyState,ready:w&&w.__ready,watch:!!(w&&w.__watch),loader:l&&l.innerText,loaderClass:l&&l.className,loaderBar:d&&d.querySelector("#loaderBar")?.style.width,fatal:d&&d.querySelector("#fatalMsg")?.textContent,hasEngine:!!(w&&w.UMDurakEngine),scripts:d&&Array.from(d.scripts).map(x=>({type:x.type,src:x.src,hasInlineContent:!!x.textContent})),canvas:d&&!!d.getElementById("gl"),softwareRenderer:!!(w&&w.UMDurakEngine&&w.UMDurakEngine.world.softwareRenderer),worldRenderer:!!(w&&w.UMDurakEngine&&w.UMDurakEngine.world.r),pixelRatio:w&&w.UMDurakEngine&&w.UMDurakEngine.world.r?w.UMDurakEngine.world.r.getPixelRatio():null};});console.error("DURAK STARTUP DIAGNOSTIC",JSON.stringify({diagnostic,errors,consoleErrors,failedRequests,badResponses,frameRequests},null,2));throw error;}
  const startup=await page.evaluate(()=>{const f=document.querySelector('#stage iframe[title="Дурак 3D — Умный мозг"]'),w=f&&f.contentWindow;return{ready:!!(w&&w.__ready),renderer:!!(w&&w.UMDurakEngine&&w.UMDurakEngine.world&&w.UMDurakEngine.world.r),fatal:w&&w.document.querySelector("#fatal.show")?w.document.querySelector("#fatalMsg")?.textContent||"fatal":null};});assert.equal(startup.fatal,null,"Durak startup failed: "+JSON.stringify({startup,failedRequests,consoleErrors,errors}));assert.equal(startup.ready,true,"Durak did not finish startup: "+JSON.stringify({startup,failedRequests,consoleErrors}));
  const initial=await page.evaluate(()=>{const f=document.querySelector('#stage iframe[title="Дурак 3D — Умный мозг"]'),w=f.contentWindow,c=w.document.getElementById("gl"),r=w.UMDurakEngine.world.r;return{ready:w.__ready,renderer:r.constructor.name,softwareRenderer:!!w.UMDurakEngine.world.softwareRenderer,pixelRatio:r.getPixelRatio(),width:c.width,height:c.height,bodyTouch:getComputedStyle(w.document.body).touchAction,canvasTouch:getComputedStyle(c).touchAction,legacy:/URL:\s*['"]https?:\/\//.test(w.document.documentElement.innerHTML)||/KEY:\s*['"][^'"]+/.test(w.document.documentElement.innerHTML),dealLimits:{deck24four:w.UMDurakEngine.rules.canDeal(24,4),deck24five:w.UMDurakEngine.rules.canDeal(24,5),deck36six:w.UMDurakEngine.rules.canDeal(36,6),deck52six:w.UMDurakEngine.rules.canDeal(52,6)},touchGuards:(()=>{const d=w.document;function touch(n){const e=new w.Event("touchmove",{bubbles:true,cancelable:true});Object.defineProperty(e,"touches",{value:Array.from({length:n},()=>({}))});d.dispatchEvent(e);return e.defaultPrevented;}function gesture(type){const e=new w.Event(type,{bubbles:true,cancelable:true});d.documentElement.dispatchEvent(e);return e.defaultPrevented;}return{single:touch(1),multi:touch(2),gesture:gesture("gesturestart"),gestureChange:gesture("gesturechange")};})()};});
  assert.equal(initial.ready,true);assert.equal(initial.renderer,"WebGLRenderer");assert.ok(initial.pixelRatio>0);if(initial.softwareRenderer){assert.ok(initial.pixelRatio<=1.01,"software renderer must use a safe pixel budget: "+JSON.stringify(initial));}else{assert.ok(initial.pixelRatio>=2);assert.ok(initial.width>=3840&&initial.height>=2160,"4K buffer: "+JSON.stringify(initial));}
  assert.equal(initial.bodyTouch,"pan-x pan-y");assert.equal(initial.canvasTouch,"none");assert.equal(initial.legacy,false);
  const catalogs=await page.evaluate(()=>{const f=document.querySelector('#stage iframe[title="Дурак 3D — Умный мозг"]'),e=f&&f.contentWindow&&f.contentWindow.UMDurakEngine;return e?{tables:e.skins.tables.length,backs:e.skins.backs.length,version:e.version}:null;});
  assert.deepEqual(catalogs,{tables:20,backs:20,version:"1.1.0"});assert.deepEqual(initial.dealLimits,{deck24four:true,deck24five:false,deck36six:true,deck52six:true});assert.deepEqual(initial.touchGuards,{single:false,multi:true,gesture:true,gestureChange:true});
  const child=page.frameLocator(selector);const fatalState=await page.frameLocator(selector).locator("#fatal").evaluate(e=>({shown:e.classList.contains("show"),message:e.querySelector("#fatalMsg")?.textContent||""}));assert.equal(fatalState.shown,false,"Durak startup fatal overlay: "+fatalState.message+"; failedRequests="+JSON.stringify(failedRequests));await child.locator("#btnQuick").click();
  await page.waitForFunction(()=>{const f=document.querySelector('#stage iframe[title="Дурак 3D — Умный мозг"]'),g=f&&f.contentWindow&&f.contentWindow.UMDurakEngine&&f.contentWindow.UMDurakEngine.game;return !!(g&&g.s&&g.s.players&&g.s.players.length>=2&&g.s.phase!=="over");},null,{timeout:15000});
  const game=await page.evaluate(()=>{const f=document.querySelector('#stage iframe[title="Дурак 3D — Умный мозг"]'),g=f.contentWindow.UMDurakEngine.game,r=f.contentWindow.UMDurakEngine.rules;return{players:g.s.players.length,deck:g.s.room.deck,cards:r.validateCardConservation(g.s,g.s.room.deck),offline:f.contentWindow.document.getElementById("netLabel").textContent};});
  assert.ok(game.players>=2);assert.ok(game.cards.ok,"card conservation: "+JSON.stringify(game.cards));assert.match(game.offline,/ОФЛАЙН/);
  assert.deepEqual(errors,[]);assert.ok(!frameRequests.some(x=>/supabase\.co\/(?:rest|realtime|auth)\//i.test(x.url)),"Durak iframe must not contact Supabase data or realtime APIs: "+JSON.stringify(frameRequests));
  await page.locator(".um-durak-back").click();
  await page.waitForFunction(()=>Play.state===null&&!document.getElementById("umPortalNav")?.hidden&&!document.body.classList.contains("um-game-immersive"),null,{timeout:5000});
  assert.equal(await page.locator(selector).count(),0);assert.ok(await page.locator('#stage input[aria-label="Поиск игр"]').count());assert.deepEqual(errors,[]);
  console.log("Durak 3D browser smoke: "+entry+"; offline bot party; adaptive WebGL quality; touch/pinch guards; host catalog exit; project Storage dependency only; no Supabase data/realtime traffic.");
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
