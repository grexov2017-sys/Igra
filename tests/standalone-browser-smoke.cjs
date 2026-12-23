"use strict";
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
(async()=>{
 const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const origin="http://127.0.0.1:8765";
 await page.route("**/*",route=>{const url=route.request().url();if(url.startsWith("data:")||url.startsWith("blob:")||new URL(url).origin===origin)return route.continue();return route.abort();});
 try{
  await page.goto(origin+"/dist/Igra-standalone.html",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.__UM_PORTAL_SHELL__&&document.getElementById("umPortalNav"));
  const bundle=await page.evaluate(()=>({
   order:ORDER.filter(k=>k!=="coloring"),allOrder:ORDER.slice(),catalog:Object.keys(META),
   missing:ORDER.filter(k=>k!=="coloring"&&(!G[k]||typeof G[k].gen!=="function"||typeof G[k].draw!=="function")),
   extraInline:Array.from(document.scripts).some(s=>s.getAttribute("data-um-bundle")==="games/extra-games.js"&&!s.src),
   extraExternal:Array.from(document.scripts).filter(s=>/games\/extra-games\.js(?:$|\?)/.test(s.src)).length
  }));
  assert.equal(bundle.order.length,37,"standalone preserves all 37 core game keys");
  assert.equal(new Set(bundle.order).size,37,"standalone core game keys are unique");
  assert.equal(bundle.allOrder.length,38,"standalone launch order includes 37 games plus coloring");
  assert.ok(bundle.allOrder.includes("coloring"),"coloring album remains an additional catalogue entry");
  assert.equal(bundle.catalog.length,38,"standalone catalog includes 37 games plus coloring");
  assert.deepEqual(bundle.missing,[],"all 37 game adapters are present in the standalone bundle");
  assert.ok(bundle.extraInline,"the five restored game adapters are inlined in the standalone HTML");
  assert.equal(bundle.extraExternal,0,"standalone does not depend on games/extra-games.js as a neighboring file");
  await page.locator("#umPortalNav button").filter({hasText:"Игры"}).click();
  assert.equal(await page.locator("#stage .um-game").count(),38,"standalone exposes 37 core games plus coloring");
  assert.doesNotMatch(await page.locator("#stage").innerText(),/Poker|Дурак|Mafia/,"standalone does not expose removed card games");
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
  assert.ok(overflow<=1,"standalone has no horizontal overflow on a 390px mobile viewport");
  console.log("Standalone browser smoke: all 37 core adapters inlined; 38 catalogue entries incl. coloring; no external extra-games file, Poker/Durak absent, mobile viewport fits.");
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
