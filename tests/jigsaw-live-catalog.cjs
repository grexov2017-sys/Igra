"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const store={};
const localStorage={getItem(k){return store[k]||null;},setItem(k,v){store[k]=v;},removeItem(k){delete store[k];}};
const window={localStorage,fetch(){throw new Error("A complete curated catalog must not depend on Openverse network access.");}};
const context={window,URL,URLSearchParams,Promise,Error,Object,Number,String,Date};
vm.runInNewContext(fs.readFileSync("games/jigsaw-commons-catalog.js","utf8"),context,{timeout:10000});
vm.runInNewContext(fs.readFileSync("games/jigsaw-catalog.js","utf8"),context,{timeout:10000});
const seed=window.UMJigsawCommonsSeed,catalog=window.UMJigsawCatalog;
assert.ok(seed&&seed.themes,"curated Wikimedia Commons seed is loaded before the runtime catalog");
assert.equal(seed.target,1000,"seed target is 1,000 images");
assert.equal(catalog.themes.length,10,"runtime catalog exposes ten themes");
assert.equal(catalog.targetTotal,1000,"runtime catalog target is 1,000 images");
(async()=>{
 const expectedThemes=Array.from(catalog.themes,t=>t.id);
 assert.deepEqual(Object.keys(seed.themes).sort(),expectedThemes.slice().sort(),"seed themes match the runtime catalog exactly");
 const allIds=new Set(),allUrls=new Set(),summary=[];
 for(const theme of catalog.themes){
  const raw=seed.themes[theme.id];
  assert.equal(raw.length,100,theme.id+": exactly 100 curated source records");
  for(const item of raw){
   assert.equal(item.theme,theme.id,theme.id+": source record belongs to its declared theme");
   assert.ok(item.id&&item.creator,theme.id+": stable image ID and creator attribution are present");
   assert.ok(/^https:\/\//.test(item.imageUrl)&&/^https:\/\//.test(item.sourceUrl)&&/^https:\/\//.test(item.licenseUrl),theme.id+": image, source and license links use HTTPS");
   assert.ok(["BY","BY-SA","CC0","PDM"].includes(item.license),theme.id+": supported license is explicit");
   assert.ok(item.licenseVersion,theme.id+": license version is explicit");
   assert.ok(item.licenseUrl.includes("/"+item.licenseVersion),theme.id+": license version matches its canonical license URL");
   assert.ok(item.width>=1200&&item.height>=800,theme.id+": minimum source dimensions are met");
   assert.ok(!allIds.has(item.id),"image IDs are globally unique: "+item.id);
   assert.ok(!allUrls.has(item.imageUrl),"image URLs are globally unique: "+item.imageUrl);
   allIds.add(item.id);allUrls.add(item.imageUrl);
  }
  const normalized=catalog.getCollection(theme.id);
  assert.ok(normalized,theme.id+": production catalog loader accepted the curated theme");
  assert.equal(normalized.uniqueCount,100,theme.id+": production catalog retains all 100 normalized images");
  assert.equal(normalized.complete,true,theme.id+": theme is complete at exactly 100 images");
  summary.push({theme:theme.id,images:normalized.uniqueCount,licenses:[...new Set(normalized.items.map(x=>x.license))]});
 }
 assert.equal(allIds.size,1000,"all ten themes contain 1,000 globally unique IDs");
 assert.equal(allUrls.size,1000,"all ten themes contain 1,000 globally unique image URLs");
 const result=await catalog.collectAll(progress=>process.stdout.write(JSON.stringify({theme:progress.theme,count:progress.count,complete:progress.complete})+"\n"));
 assert.equal(result.uniqueCount,1000,"runtime collectAll returns the full curated collection");
 assert.equal(result.target,1000,"runtime target remains 1,000");
 assert.equal(result.complete,true,"runtime reports the full collection complete");
 assert.equal(catalog.getCount(),1000,"runtime unique count includes all 1,000 curated images");
 const saved=JSON.parse(store["um.jigsaw.catalog.v2"]);
 assert.equal(Object.keys(saved.themes).length,10,"all ten normalized themes are persisted");
 assert.equal(Object.values(saved.themes).reduce((n,x)=>n+x.items.length,0),1000,"persisted catalog retains all 1,000 records");
 const restoredWindow={localStorage,fetch(){throw new Error("Restored complete catalog must not issue network requests.");}};
 const restoredContext={window:restoredWindow,URL,URLSearchParams,Promise,Error,Object,Number,String,Date};
 vm.runInNewContext(fs.readFileSync("games/jigsaw-commons-catalog.js","utf8"),restoredContext,{timeout:10000});
 vm.runInNewContext(fs.readFileSync("games/jigsaw-catalog.js","utf8"),restoredContext,{timeout:10000});
 const restored=await restoredWindow.UMJigsawCatalog.collectAll();
 assert.equal(restored.uniqueCount,1000,"all 1,000 images restore from local storage without network");
 assert.equal(restored.complete,true,"restored offline catalog remains complete");
 console.log(JSON.stringify({status:"PASS",provider:"Wikimedia Commons curated seed",total:result.uniqueCount,uniqueIds:allIds.size,uniqueImageUrls:allUrls.size,themes:summary,offlineRestore:true,openverseFallback:"separately covered by mocked API, retry and rate-limit tests"},null,2));
})().catch(error=>{console.error("Curated puzzle catalog integration failed:",error&&error.stack||error);process.exitCode=1;});
