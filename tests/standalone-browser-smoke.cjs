"use strict";
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
(async()=>{
 const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const pageErrors=[];page.on("pageerror",e=>pageErrors.push(e.message));page.on("console",m=>{if(m.type()==="error")pageErrors.push(m.text());});
 const origin="http://127.0.0.1:8765";
 const puzzlePixel=Buffer.from("R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=","base64");
 await page.route("**/*",route=>{const url=new URL(route.request().url());if(url.origin===origin&&url.pathname.includes("/assets/puzzles/"))return route.fulfill({status:200,contentType:"image/gif",body:puzzlePixel});if(url.protocol==="data:"||url.protocol==="blob:"||url.origin===origin)return route.continue();return route.abort();});
 try{
  await page.goto(origin+"/dist/Igra-standalone.html",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.__UM_PRELOAD__&&(window.__UM_PRELOAD__.done||window.__UM_PRELOAD__.error),null,{timeout:35000});
  const preloadState=await page.evaluate(()=>({done:window.__UM_PRELOAD__&&window.__UM_PRELOAD__.done,error:window.__UM_PRELOAD__&&window.__UM_PRELOAD__.error,label:window.__UM_PRELOAD__&&window.__UM_PRELOAD__.label,pct:window.__UM_PRELOAD__&&window.__UM_PRELOAD__.pct,coreReady:window.__UM_PRELOAD__&&window.__UM_PRELOAD__.coreReady,skipped:window.__UM_PRELOAD__&&window.__UM_PRELOAD__.skippedN,missing:(()=>{const A=window.__UM_DEBUG__;if(!A)return "no core";const keys=Object.keys(A.META||{});return keys.filter(k=>!A.G[k]||typeof A.G[k].gen!=="function"||typeof A.G[k].draw!=="function");})(),assets:!!window.UMAssets,jigsaw:!!window.UMJigsawCatalog,slovolov:!!window.GameSlovolov}));
  assert.ok(preloadState.done,"mandatory startup gate failed: "+JSON.stringify(preloadState));
  await page.waitForFunction(()=>window.__UM_PORTAL_SHELL__&&document.getElementById("umPortalNav"),null,{timeout:20000});
  await page.waitForFunction(()=>window.BraincoinEngine&&typeof window.BraincoinEngine.iconMarkup==="function",null,{timeout:15000});
  await page.waitForFunction(()=>{const p=window.__UM_PRELOAD__,s=document.getElementById("splash"),a=document.getElementById("app");return !!(p&&p.done&&!p.error&&(!s||s.classList.contains("off")||getComputedStyle(s).visibility==="hidden")&&(!a||!a.hasAttribute("inert")));},null,{timeout:35000});
  const bundle=await page.evaluate(()=>({
   order:ORDER.filter(k=>k!=="coloring"),allOrder:ORDER.slice(),catalog:Object.keys(META),durak:!!(G.durak&&typeof G.durak.gen==="function"&&typeof G.durak.draw==="function"),durakHtml:typeof window.UMDurakHTML==="string"&&window.UMDurakHTML.includes("UMDurakRules")&&window.UMDurakHTML.includes("new THREE.WebGLRenderer"),
   missing:ORDER.filter(k=>k!=="coloring"&&(!G[k]||typeof G[k].gen!=="function"||typeof G[k].draw!=="function")),
   extraInline:Array.from(document.scripts).some(s=>s.getAttribute("data-um-bundle")==="games/extra-games.js"&&!s.src),
   extraExternal:Array.from(document.scripts).filter(s=>/games\/extra-games\.js(?:$|\?)/.test(s.src)).length
  }));
  assert.equal(bundle.order.length,38,"standalone preserves all 38 core game keys");
  assert.equal(new Set(bundle.order).size,38,"standalone core game keys are unique");
  assert.equal(bundle.allOrder.length,39,"standalone launch order includes 38 games plus coloring");
  assert.ok(bundle.allOrder.includes("coloring"),"coloring album remains an additional catalogue entry");
  assert.equal(bundle.catalog.length,40,"standalone catalog includes 38 core games, Durak 3D and coloring");
  assert.ok(bundle.durak&&bundle.durakHtml,"standalone embeds Durak adapter and 3D source");
  assert.deepEqual(bundle.missing,[],"all 38 game adapters are present in the standalone bundle");
  assert.ok(bundle.extraInline,"the shared adapter module is inlined in the standalone HTML");
  assert.equal(bundle.extraExternal,0,"standalone does not depend on games/extra-games.js as a neighboring file");
  await page.locator("#umPortalNav button").filter({hasText:"Игры"}).click();
  try{await await page.waitForFunction(()=>document.querySelectorAll("#stage .um-game").length===40,null,{timeout:15000});}catch(error){const diagnostic=await page.evaluate(()=>({bodyGame:document.body.dataset.game,bodyClass:document.body.className,state:!!Play.state,stateType:Play.stateType,navHidden:document.getElementById("umPortalNav")?.hidden,nav:Array.from(document.querySelectorAll("#umPortalNav button")).map(b=>({label:b.getAttribute("aria-label"),current:b.getAttribute("aria-current")})),stageText:document.getElementById("stage")?.innerText.slice(0,800),stageHtml:document.getElementById("stage")?.innerHTML.slice(0,1200),cardCount:document.querySelectorAll("#stage .um-game").length,portalShell:window.__UM_PORTAL_SHELL__,gamesType:typeof Screens.games,preloadDone:window.__UM_PRELOAD__?.done}));throw new Error("Standalone catalog did not mount: "+JSON.stringify(diagnostic)+"; pageErrors="+JSON.stringify(pageErrors)+"; "+error.message);}
  assert.equal(await page.locator("#stage .um-game").count(),40,"standalone exposes 38 core games, Durak 3D and coloring");
  assert.doesNotMatch(await page.locator("#stage").innerText(),/Poker|Mafia/,"standalone does not expose removed card games");
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
  assert.ok(overflow<=1,"standalone has no horizontal overflow on a 390px mobile viewport");
  console.log("Standalone browser smoke: 38 campaign adapters plus Durak 3D inlined; 40 catalogue entries incl. coloring; no external extra-games file or Poker project, mobile viewport fits.");
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
