"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright");
(async()=>{
 const browser=await chromium.launch({headless:true,args:["--no-sandbox","--enable-webgl","--use-gl=angle","--use-angle=swiftshader"]});
 const context=await browser.newContext({viewport:{width:1920,height:1080},deviceScaleFactor:2,isMobile:false,hasTouch:false,reducedMotion:"reduce"});
 const page=await context.newPage(),errors=[],requests=[];page.on("pageerror",e=>errors.push(e.stack||e.message));page.on("request",r=>requests.push(r.url()));
 const origin="http://127.0.0.1:8765",entry=process.env.PORTAL_FILE||"Hello World.html",url=origin+"/"+entry.split("/").map(encodeURIComponent).join("/");
 await page.route("**/*",async route=>{const u=new URL(route.request().url());if(u.origin===origin||u.protocol==="data:"||u.protocol==="blob:")return route.continue();if(u.hostname==="imlhbhmnmitryhonbqhl.supabase.co"&&u.pathname==="/storage/v1/object/public/game-assets/site/vendor/three.module.js"){const response=await route.fetch({url:"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js"});return route.fulfill({response});}return route.abort();});
 try{
  await page.goto(url,{waitUntil:"domcontentloaded",timeout:30000});await page.waitForFunction(()=>window.__UM_PORTAL_SHELL__&&window.META&&window.Play,null,{timeout:20000});await page.locator("#umPortalNav button").filter({hasText:"Игры"}).click();
  await page.waitForFunction(()=>document.querySelectorAll("#stage .um-game").length===39,null,{timeout:10000});
  const search=page.locator('#stage input[aria-label="Поиск игр"]');await search.fill("Дурак 3D");
  const card=page.locator("#stage .um-game").filter({hasText:"Дурак 3D"});await card.waitFor({timeout:5000});assert.equal(await card.count(),1);await card.click();
  await page.waitForFunction(()=>Play.stateType==="durak"&&!!Play.state&&document.body.classList.contains("um-game-immersive"),null,{timeout:5000});
  const selector='#stage iframe[title="Дурак 3D — Умный мозг"]',frame=page.locator(selector);await frame.waitFor({timeout:3000});
  await page.waitForFunction(()=>{const f=document.querySelector('#stage iframe[title="Дурак 3D — Умный мозг"]');return !!(f&&f.contentWindow&&f.contentWindow.__ready===true&&f.contentWindow.UMDurakEngine&&f.contentWindow.UMDurakEngine.world&&f.contentWindow.UMDurakEngine.world.r);},null,{timeout:45000});
  const initial=await page.evaluate(()=>{const f=document.querySelector('#stage iframe[title="Дурак 3D — Умный мозг"]'),w=f.contentWindow,c=w.document.getElementById("gl"),r=w.UMDurakEngine.world.r;return{ready:w.__ready,renderer:r.constructor.name,pixelRatio:r.getPixelRatio(),width:c.width,height:c.height,bodyTouch:getComputedStyle(w.document.body).touchAction,canvasTouch:getComputedStyle(c).touchAction,legacy:/URL:\s*['"]https?:\/\//.test(w.document.documentElement.innerHTML)||/KEY:\s*['"][^'"]+/.test(w.document.documentElement.innerHTML),dealLimits:{deck24four:w.UMDurakEngine.rules.canDeal(24,4),deck24five:w.UMDurakEngine.rules.canDeal(24,5),deck36six:w.UMDurakEngine.rules.canDeal(36,6),deck52six:w.UMDurakEngine.rules.canDeal(52,6)},touchGuards:(()=>{const d=w.document;function touch(n){const e=new w.Event("touchmove",{bubbles:true,cancelable:true});Object.defineProperty(e,"touches",{value:Array.from({length:n},()=>({}))});d.dispatchEvent(e);return e.defaultPrevented;}function gesture(type){const e=new w.Event(type,{bubbles:true,cancelable:true});d.documentElement.dispatchEvent(e);return e.defaultPrevented;}return{single:touch(1),multi:touch(2),gesture:gesture("gesturestart"),gestureChange:gesture("gesturechange")};})()};});
  assert.equal(initial.ready,true);assert.equal(initial.renderer,"WebGLRenderer");assert.ok(initial.pixelRatio>=2);assert.ok(initial.width>=3840&&initial.height>=2160,"4K buffer: "+JSON.stringify(initial));
  assert.equal(initial.bodyTouch,"pan-x pan-y");assert.equal(initial.canvasTouch,"none");assert.equal(initial.legacy,false);
  const catalogs=await page.evaluate(()=>{const f=document.querySelector('#stage iframe[title="Дурак 3D — Умный мозг"]'),e=f&&f.contentWindow&&f.contentWindow.UMDurakEngine;return e?{tables:e.skins.tables.length,backs:e.skins.backs.length,version:e.version}:null;});
  assert.deepEqual(catalogs,{tables:20,backs:20,version:"1.1.0"});assert.deepEqual(initial.dealLimits,{deck24four:true,deck24five:false,deck36six:true,deck52six:true});assert.deepEqual(initial.touchGuards,{single:false,multi:true,gesture:true,gestureChange:true});
  const child=page.frameLocator(selector);await child.locator("#btnQuick").click();
  await page.waitForFunction(()=>{const f=document.querySelector('#stage iframe[title="Дурак 3D — Умный мозг"]'),g=f&&f.contentWindow&&f.contentWindow.UMDurakEngine&&f.contentWindow.UMDurakEngine.game;return !!(g&&g.s&&g.s.players&&g.s.players.length>=2&&g.s.phase!=="over");},null,{timeout:15000});
  const game=await page.evaluate(()=>{const f=document.querySelector('#stage iframe[title="Дурак 3D — Умный мозг"]'),g=f.contentWindow.UMDurakEngine.game,r=f.contentWindow.UMDurakEngine.rules;return{players:g.s.players.length,deck:g.s.room.deck,cards:r.validateCardConservation(g.s,g.s.room.deck),offline:f.contentWindow.document.getElementById("netLabel").textContent};});
  assert.ok(game.players>=2);assert.ok(game.cards.ok,"card conservation: "+JSON.stringify(game.cards));assert.match(game.offline,/ОФЛАЙН/);
  assert.deepEqual(errors,[]);assert.ok(!requests.some(u=>/supabase\.co\/(?:rest|realtime|auth)\//i.test(u)),"Durak must not contact Supabase data or realtime APIs");
  await child.locator("#btnBrand").click();
  await page.waitForFunction(()=>Play.state===null&&!document.getElementById("umPortalNav")?.hidden&&!document.body.classList.contains("um-game-immersive"),null,{timeout:5000});
  assert.equal(await page.locator(selector).count(),0);assert.ok(await page.locator('#stage input[aria-label="Поиск игр"]').count());assert.deepEqual(errors,[]);
  console.log("Durak 3D browser smoke: "+entry+"; offline bot party; 4K WebGL buffer; touch/pinch guards; isolated exit; project Storage dependency only; no Supabase data/realtime traffic.");
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
