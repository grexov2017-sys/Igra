"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const seedSource=fs.readFileSync("games/jigsaw-commons-catalog.js","utf8");
const catalogSource=fs.readFileSync("games/jigsaw-catalog.js","utf8");
const localData={};
const localStorage={getItem(k){return localData[k]||null;},setItem(k,v){localData[k]=v;},removeItem(k){delete localData[k];}};
let externalRequests=0;
const window={localStorage,fetch(){externalRequests++;return Promise.reject(new Error("External network is forbidden in game runtime"));}};
const context={window,URL,URLSearchParams,Promise,Error,Object,Number,String,Date};
vm.runInNewContext(seedSource,context);
vm.runInNewContext(catalogSource,context);
const catalog=window.UMJigsawCatalog;
(async()=>{
 assert.equal(catalog.targetTotal,1000);
 assert.equal(catalog.themes.length,10);
 assert.equal(catalog.getCount(),1000);
 const all=await catalog.collectAll();
 assert.equal(all.uniqueCount,1000);
 assert.equal(all.complete,true);
 for(const theme of catalog.themes){
  const c=await catalog.collectTheme(theme.id);
  assert.equal(c.uniqueCount,100);
  assert.equal(c.complete,true);
  assert.equal(c.items.length,100);
  assert.ok(c.items.every(x=>x.imageUrl.startsWith("https://imlhbhmnmitryhonbqhl.supabase.co/storage/v1/object/public/game-assets/puzzles/"+theme.id+"/")&&x.thumbnailUrl===x.imageUrl));
 }
 const result=await catalog.search("nature",1);
 assert.equal(result.items.length,100);
 assert.equal(externalRequests,0,"puzzle image catalog must never call Openverse or any third-party endpoint");
 const restored={localStorage,fetch(){externalRequests++;throw new Error("restored catalog must not fetch");}};
 const restoredContext={window:restored,URL,URLSearchParams,Promise,Error,Object,Number,String,Date};
 vm.runInNewContext(seedSource,restoredContext);
 vm.runInNewContext(catalogSource,restoredContext);
 assert.equal(restored.UMJigsawCatalog.getCount(),1000);
 assert.equal(externalRequests,0);
 console.log("Jigsaw catalog: all 1,000 server-seeded images across ten themes load without third-party network access.");
})().catch(error=>{console.error(error);process.exitCode=1;});
