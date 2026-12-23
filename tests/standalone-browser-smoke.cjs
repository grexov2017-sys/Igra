"use strict";
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
(async()=>{
 const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 try{
  await page.goto("http://127.0.0.1:8765/dist/Igra-standalone.html",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.__UM_PORTAL_SHELL__&&document.getElementById("umPortalNav"));
  await page.locator("#umPortalNav button").filter({hasText:"Игры"}).click();
  assert.equal(await page.locator("#stage .um-game").count(),39,"standalone exposes 38 core games plus coloring");
  assert.doesNotMatch(await page.locator("#stage").innerText(),/Poker|Дурак|Mafia/,"standalone does not expose removed card games");
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
  assert.ok(overflow<=1,"standalone has no horizontal overflow on a 390px mobile viewport");
  console.log("Standalone browser smoke: 38 core games plus coloring; Poker/Durak absent; mobile viewport fits.");
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
