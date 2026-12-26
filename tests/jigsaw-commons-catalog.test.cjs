"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const seedSource=fs.readFileSync("games/jigsaw-commons-catalog.js","utf8");
const catalogSource=fs.readFileSync("games/jigsaw-catalog.js","utf8");
function makeWindow(storage){
 return {localStorage:storage,fetch(){throw new Error("A complete Commons seed must not require network access.");}};
}
function storage(){
 const data={};
 return {data,getItem(k){return data[k]||null;},setItem(k,v){data[k]=v;},removeItem(k){delete data[k];}};
}
function load(win){
 const context={window:win,URL,URLSearchParams,Promise,Error,Object,Number,String,Date};
 vm.runInNewContext(seedSource,context);
 vm.runInNewContext(catalogSource,context);
 return win.UMJigsawCatalog;
}
(async()=>{
 const local=storage(),win=makeWindow(local),catalog=load(win);
 assert.equal(win.UMJigsawCommonsSeed.target,1000);
 assert.equal(catalog.targetTotal,1000);
 assert.equal(catalog.themes.length,10);
 assert.equal(catalog.getCount(),1000,"the Commons seed is available immediately");
 const allIds=[];
 for(const theme of catalog.themes){
  const collection=catalog.getCollection(theme.id);
  assert.ok(collection,"each theme has a seeded collection: "+theme.id);
  assert.equal(collection.uniqueCount,100,"each theme contains exactly 100 images");
  assert.equal(collection.complete,true,"each seeded theme is complete");
  assert.equal(collection.items.length,100);
  for(const item of collection.items){
   assert.equal(item.theme,theme.id);
   assert.ok(item.creator,"every image has creator attribution");
   assert.ok(item.attribution,"every image has credit metadata");
   assert.ok(["CC0","PDM","BY","BY-SA"].includes(item.license));
   assert.ok(item.licenseVersion,"every image has an explicit license version");
   assert.match(item.licenseUrl,/creativecommons\.org\/(?:licenses|publicdomain)/,"license URL must identify the exact license");
   assert.ok(item.imageUrl.startsWith("https://imlhbhmnmitryhonbqhl.supabase.co/storage/v1/object/public/game-assets/puzzles/"+theme.id+"/")&&item.imageUrl.endsWith(".webp"),"game image must load from the public Supabase Storage bucket");
   assert.equal(item.thumbnailUrl,item.imageUrl,"thumbnail must use the same server mirror");
   assert.ok(item.originalImageUrl.startsWith("https://upload.wikimedia.org/"),"original Wikimedia source remains attribution metadata only");
   assert.ok(item.sourceUrl.startsWith("https://")&&item.licenseUrl.startsWith("https://"),"source and license links must remain HTTPS metadata");
   assert.equal(item.serverImagePath,"assets/puzzles/"+theme.id+"/"+item.serverImagePath.split("/").pop(),"server path mapping must remain deterministic");
   assert.equal(item.imageUrl,"https://imlhbhmnmitryhonbqhl.supabase.co/storage/v1/object/public/game-assets/"+item.serverImagePath.replace(/^assets\\//,""),"public URL must map exactly to the deterministic storage key");
   assert.ok(item.width>=1600&&item.height>=1000,"Commons seed enforces minimum image dimensions");
   allIds.push(item.id);
  }
 }
 assert.equal(allIds.length,1000);
 assert.equal(new Set(allIds).size,1000,"IDs are globally unique across all ten themes");
 const result=await catalog.collectAll();
 assert.equal(result.uniqueCount,1000);
 assert.equal(result.complete,true);
 assert.ok(Object.keys(local.data).includes("um.jigsaw.catalog.v2"),"the seed is persisted under the existing compatible storage key");
 const restored=load(makeWindow(local));
 assert.equal(restored.getCount(),1000,"saved catalog restores without a network request");
 for(const theme of restored.themes)assert.equal(restored.getThemeCount(theme.id),100);
 console.log("Jigsaw Commons seed: 1,000 globally unique licensed images, ten complete themes, attribution and offline metadata restore verified.");
})().catch(error=>{console.error(error);process.exitCode=1;});
