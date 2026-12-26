"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const seedSource=fs.readFileSync("games/jigsaw-commons-catalog.js","utf8");
const catalogSource=fs.readFileSync("games/jigsaw-catalog.js","utf8");
function makeWindow(localStorage){return{localStorage,fetch(){throw new Error("Generated puzzle artwork must not require network access.");}};}
function storage(){const data={};return{data,getItem(k){return data[k]||null;},setItem(k,v){data[k]=v;},removeItem(k){delete data[k];}};}
function load(win){const context={window:win,URL,URLSearchParams,Promise,Error,Object,Number,String,Date};vm.runInNewContext(seedSource,context);vm.runInNewContext(catalogSource,context);return win.UMJigsawCatalog;}
(async()=>{
 const local=storage(),win=makeWindow(local),catalog=load(win);
 assert.equal(win.UMJigsawCommonsSeed.target,1000);
 assert.equal(catalog.targetTotal,1000);
 assert.equal(catalog.themes.length,10);
 assert.equal(catalog.getCount(),1000,"the 1,000-image catalog is available immediately");
 const allIds=[],allUris=[];
 for(const theme of catalog.themes){
  const collection=catalog.getCollection(theme.id);
  assert.ok(collection,"each theme has a generated collection: "+theme.id);
  assert.equal(collection.uniqueCount,100,"each theme contains exactly 100 illustrations");
  assert.equal(collection.complete,true,"each generated theme is complete");
  assert.equal(collection.items.length,100);
  for(const item of collection.items){
   assert.equal(item.theme,theme.id);
   assert.equal(item.creator,"Команда проекта «Умный мозг»");
   assert.equal(item.attribution,"Оригинальная процедурная иллюстрация проекта");
   assert.equal(item.license,"MIT");
   assert.equal(item.licenseVersion,"1.0");
   assert.equal(item.licenseUrl,"https://opensource.org/license/mit");
   assert.ok(item.imageUrl.startsWith("data:image/svg+xml;charset=utf-8,"),"puzzle artwork must be self-contained and offline");
   assert.equal(item.thumbnailUrl,item.imageUrl);
   assert.ok(item.originalImageUrl.startsWith("https://upload.wikimedia.org/"),"original Commons image metadata is retained separately");
   assert.ok(item.sourceCreator&&item.sourceAttribution,"original source creator and attribution remain available");
   assert.ok(["CC0","PDM","BY","BY-SA"].includes(item.sourceLicense),"original source license metadata is retained");
   assert.ok(item.sourceLicenseUrl.startsWith("https://creativecommons.org/"));
   assert.ok(item.originalSourceUrl.startsWith("https://commons.wikimedia.org/"));
   assert.equal(item.serverImagePath,"generated:"+theme.id+":"+collection.items.indexOf(item));
   assert.equal(item.width,1200);assert.equal(item.height,800);
   allIds.push(item.id);allUris.push(item.imageUrl);
  }
 }
 assert.equal(allIds.length,1000);
 assert.equal(new Set(allIds).size,1000,"source IDs remain globally unique");
 assert.equal(new Set(allUris).size,1000,"all generated illustrations are globally unique");
 const result=await catalog.collectAll();
 assert.equal(result.uniqueCount,1000);assert.equal(result.complete,true);
 assert.deepEqual(Object.keys(local.data),[],"large data-URI art must not be copied into localStorage");
 const restored=load(makeWindow(local));
 assert.equal(restored.getCount(),1000,"catalog deterministically regenerates without a network request");
 for(const theme of restored.themes)assert.equal(restored.getThemeCount(theme.id),100);
 console.log("Jigsaw catalog: 1,000 unique offline generated illustrations, ten complete themes, and original Commons credits retained.");
})().catch(error=>{console.error(error);process.exitCode=1;});
