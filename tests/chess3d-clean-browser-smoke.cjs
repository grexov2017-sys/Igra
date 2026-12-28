"use strict";
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
(async()=>{
 const file=process.env.PORTAL_FILE||"clean/Umny-Mozg/index.html";
 const url="http://127.0.0.1:8765/"+file.split("/").map(encodeURIComponent).join("/");
 const browser=await chromium.launch({headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--use-gl=swiftshader","--enable-webgl","--ignore-gpu-blocklist"]});
 const page=await browser.newPage({viewport:{width:1280,height:900},deviceScaleFactor:1});
 const pageErrors=[];
 page.on("pageerror",e=>pageErrors.push(String(e&&e.stack||e)));
 try{
  await page.goto(url,{waitUntil:"domcontentloaded",timeout:60000});
  await page.waitForFunction(()=>document.getElementById("load-percent")?.textContent.trim()==="100%",null,{timeout:60000});
  await page.locator("#start").click();
  await page.waitForFunction(()=>document.getElementById("catalog")&&!document.getElementById("catalog").hidden,null,{timeout:15000});
  await page.waitForSelector('.game-card[aria-label="Шахматы"]',{timeout:30000});
  await page.locator('.game-card[aria-label="Шахматы"]').click();
  await page.waitForFunction(()=>document.getElementById("um-chess")?.classList.contains("open"),null,{timeout:15000});
  async function check(stage){
   await page.waitForFunction(()=>window.umChess3D&&window.umChess3D.diagnostics().ready===true,null,{timeout:30000});
   await page.waitForTimeout(1800);
   const d=await page.evaluate(()=>window.umChess3D.diagnostics());
   console.log(stage+" scene tree diagnostics",JSON.stringify(d));
   assert.equal(d.groups,32,stage+": 32 scene groups");
   assert.equal(d.pieces,32,stage+": 32 tracked pieces");
   assert.equal(d.uniqueGroups,32,stage+": 32 unique Group objects");
   assert.equal(d.visibleGroups,32,stage+": 32 visible groups");
   assert.equal(d.nonZeroScale,32,stage+": non-zero scales");
   assert.equal(d.white,16,stage+": 16 white pieces");
   assert.equal(d.black,16,stage+": 16 black pieces");
   assert.equal(d.uniqueCells,32,stage+": 32 unique squares");
   assert.equal(d.uniqueCoordinates,32,stage+": 32 unique X/Z coordinates");
   assert.equal(d.pieceTypeCount,6,stage+": all six chess piece types");
   for(const t of ["1","2","3","4","5","6"])assert.ok(d.pieceTypeCounts[t]>0,stage+": type "+t);
   assert.equal(d.allMaterialsVisible,true,stage+": materials visible");
   assert.equal(d.errors.length,0,stage+": no piece build/input errors: "+JSON.stringify(d.errors));
   assert.ok(d.geometryTypes.LatheGeometry>0&&d.geometryTypes.ExtrudeGeometry>0&&d.geometryTypes.TubeGeometry>0,stage+": original sculpted geometry families present");
   assert.ok(d.positions.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.z)),stage+": finite piece coordinates");
   const whiteRows=[...new Set(d.positions.filter(p=>p.color==="w").map(p=>p.row))].sort();
   const blackRows=[...new Set(d.positions.filter(p=>p.color==="b").map(p=>p.row))].sort();
   assert.deepEqual(whiteRows,[0,1],stage+": white home ranks");
   assert.deepEqual(blackRows,[6,7],stage+": black home ranks");
   console.log(stage,JSON.stringify({groups:d.groups,white:d.white,black:d.black,types:d.pieceTypeCounts,geometryTypes:Object.keys(d.geometryTypes),visibleMeshes:d.visibleMeshes,positions:d.positions.length}));
  }
  await page.locator("#um-view").click();
  await page.waitForSelector("#um-chess-3d canvas",{timeout:30000});
  await check("startup");
  await page.locator("#um-new").click();
  await page.locator("#um-modal-actions button").filter({hasText:"2 игрока"}).click();
  await check("new-game");
  await page.locator("#um-view").click();
  await page.waitForFunction(()=>!document.querySelector("#um-chess-3d canvas"),null,{timeout:15000});
  await page.locator("#um-view").click();
  await page.waitForSelector("#um-chess-3d canvas",{timeout:30000});
  await check("after-2D-3D-toggle");
  assert.deepEqual(pageErrors,[],"no uncaught browser errors: "+pageErrors.join("\n"));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
