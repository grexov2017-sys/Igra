"use strict";
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
(async()=>{
 const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true});
 const page=await context.newPage(),pageErrors=[],failed=[];
 page.on("pageerror",e=>{pageErrors.push(e.stack||e.message);console.error("PAGE_ERROR",e.stack||e.message);});
 page.on("requestfailed",r=>failed.push(r.url()+": "+r.failure()?.errorText));
 await page.addInitScript(()=>{let seed=0x5a17;Math.random=function(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};});
 const origin="http://127.0.0.1:8765";
 await page.route("**/*",route=>{const u=new URL(route.request().url());return u.origin===origin?route.continue():route.abort();});
 try{
  await page.goto(origin+"/dist/Igra-standalone.html",{waitUntil:"domcontentloaded",timeout:30000});
  await page.waitForFunction(()=>window.__UM_PORTAL_SHELL__&&document.getElementById("umPortalNav"),null,{timeout:20000});
  assert.equal(await page.locator('script[src]').count(),0,"standalone has no external script files");
  await page.locator("#umPortalNav button").filter({hasText:"Ещё"}).click();
  await page.locator("#stage .um-actions button").filter({hasText:"Mafia Poker Club"}).click();
  await page.waitForFunction(()=>{const l=document.getElementById("umMafiaLayer"),f=document.getElementById("umMafiaFrame");return l&&!l.hidden&&f&&f.contentDocument&&f.contentDocument.getElementById("topSeats");},null,{timeout:10000});
  assert.equal(await page.frameLocator("#umMafiaFrame").locator("#topSeats").count(),1);
  assert.match(await page.frameLocator("#umMafiaFrame").locator("body").innerText(),/MAFIA POKER CLUB/i);
  await page.locator("#umMafiaClose").click();
  await page.waitForFunction(()=>document.getElementById("umMafiaLayer").hidden);
  assert.equal(await page.locator("#umPortalNav").isVisible(),true,"portal navigation restored after Poker closes");
  await page.locator("#stage .um-actions button").filter({hasText:"Mafia Durak Society"}).click();
  await page.waitForFunction(()=>{const l=document.getElementById("umMafiaLayer"),f=document.getElementById("umMafiaFrame");return l&&!l.hidden&&f&&f.contentDocument&&f.contentDocument.getElementById("opponent");},null,{timeout:10000});
  assert.equal(await page.frameLocator("#umMafiaFrame").locator("#opponent").count(),1);
  assert.match(await page.frameLocator("#umMafiaFrame").locator("body").innerText(),/MAFIA DURAK SOCIETY/i);
  await page.locator("#umMafiaClose").click();
  await page.waitForFunction(()=>document.getElementById("umMafiaLayer").hidden);
  assert.equal(await page.locator("#umPortalNav").isVisible(),true,"portal navigation restored after Durak closes");
  assert.deepEqual(pageErrors,[],"no uncaught runtime errors in standalone portal or embedded games");
  console.log("Standalone mobile smoke passed: one HTML file boots offline, opens embedded Poker and Durak, and closes both cleanly.",{failedRequests:failed.length});
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
