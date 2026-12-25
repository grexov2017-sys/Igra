"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const source=fs.readFileSync("games/jigsaw-catalog.js","utf8");
const urls=[];
const stored={};
const localStorage={getItem(key){return stored[key]||null;},setItem(key,value){stored[key]=value;},removeItem(key){delete stored[key];}};
const window={localStorage,fetch(url){
 urls.push(url);
 return Promise.resolve({ok:true,json:()=>Promise.resolve({page_count:5,result_count:100,results:[
 {id:"ok",title:"Alpine lake",creator:"Photographer",creator_url:"https://example.test/creator",url:"https://images.example.test/alpine.jpg",thumbnail:"https://images.example.test/thumb.jpg",foreign_landing_url:"https://commons.wikimedia.org/wiki/File:Alpine.jpg",license:"by-sa",license_url:"https://creativecommons.org/licenses/by-sa/4.0/",width:2400,height:1600,provider:"Wikimedia Commons"},
 {id:"small",url:"https://images.example.test/small.jpg",foreign_landing_url:"https://example.test/small",license:"by",license_url:"https://creativecommons.org/licenses/by/4.0/",width:800,height:500},
 {id:"missing-license",url:"https://images.example.test/x.jpg",foreign_landing_url:"https://example.test/x",width:2400,height:1600}
 ]})});
}};
vm.runInNewContext(source,{window,URL,URLSearchParams,Promise,Error,Object,Number,String});
const c=window.UMJigsawCatalog;
assert.equal(c.targetTotal,1000);
assert.equal(c.themes.length,10);
assert.equal(c.targetPerTheme,100);
assert.equal(c.pageSize,20);
(async()=>{
 const first=await c.search("nature",1);
 assert.equal(first.items.length,1);
 assert.equal(first.items[0].license,"BY-SA");
 assert.equal(first.items[0].licenseVersion,"4.0","license version is recovered from the exact license URL when the API omits it");
 assert.equal(first.items[0].creator,"Photographer");
 assert.equal(first.items[0].sourceUrl,"https://commons.wikimedia.org/wiki/File:Alpine.jpg");
 assert.equal(first.items[0].licenseUrl,"https://creativecommons.org/licenses/by-sa/4.0/");
 assert.equal(c.getCount(),1);
 assert.equal(await c.search("nature",1),first);
 assert.equal(urls.length,1);
 const nature=await c.collectTheme("nature");
 assert.equal(nature.uniqueCount,1);
 assert.equal(JSON.parse(stored["um.jigsaw.catalog.v2"]).version,2);
 const restoredWindow={localStorage,fetch(){throw new Error("A restored collection must not refetch.");}};
 vm.runInNewContext(source,{window:restoredWindow,URL,URLSearchParams,Promise,Error,Object,Number,String,Date});
 const restored=restoredWindow.UMJigsawCatalog;
 assert.equal(restored.getCollection("nature").uniqueCount,1);
 assert.equal(restored.getCount(),1);
 assert.equal(restored.getCollection("nature").items[0].id,"ok","an incomplete restored collection is available before its retry");
 const query=new URL(urls[0]);
 assert.equal(query.origin,"https://api.openverse.org");
 assert.equal(query.searchParams.get("license_type"),"commercial");
 assert.equal(query.searchParams.get("size"),"large");
 assert.equal(query.searchParams.has("aspect_ratio"),false,"catalog accepts both landscape and portrait photographs while enforcing minimum dimensions");
 assert.equal(query.searchParams.get("mature"),"false");
 console.log("Jigsaw catalog: 1,000-image target, ten themes, license/resolution filters, attribution, paging cache and collection persistence verified.");
})().catch(error=>{console.error(error);process.exitCode=1;});


// A partially collected theme must survive a failed request and resume after reload.
(async()=>{
 const partialStore={};
 const partialStorage={getItem(k){return partialStore[k]||null;},setItem(k,v){partialStore[k]=v;},removeItem(k){delete partialStore[k];}};
 let failPageTwo=true;
 const requestedPages=[];
 function partialFetch(url){
  const u=new URL(url),page=Number(u.searchParams.get("page")),token=u.searchParams.get("q").split(" ")[0];
  requestedPages.push({token,page});
  if(page===2&&failPageTwo){failPageTwo=false;return Promise.resolve({ok:false,status:503,json:()=>Promise.resolve({})});}
  const results=Array.from({length:20},(_,i)=>({id:token+"-"+page+"-"+i,title:"Image "+i,url:"https://images.example.test/"+token+"-"+page+"-"+i+".jpg",thumbnail:"https://images.example.test/thumb-"+token+"-"+page+"-"+i+".jpg",foreign_landing_url:"https://source.example.test/"+token+"-"+page+"-"+i,license:"cc0",license_url:"https://creativecommons.org/publicdomain/zero/1.0/",creator:"Creator",creator_url:"https://creator.example.test",width:2400,height:1600}));
  return Promise.resolve({ok:true,json:()=>Promise.resolve({page_count:5,result_count:100,results})});
 }
 const partialWindow={localStorage:partialStorage,fetch:partialFetch};
 vm.runInNewContext(source,{window:partialWindow,URL,URLSearchParams,Promise,Error,Object,Number,String,Date});
 await assert.rejects(partialWindow.UMJigsawCatalog.collectTheme("nature"),/503/);
 assert.equal(partialWindow.UMJigsawCatalog.getCollection("nature").uniqueCount,20,"partial image results are retained after a later page fails");
 assert.equal(JSON.parse(partialStore["um.jigsaw.catalog.v2"]).themes.nature.items.length,20,"partial collection is persisted before retry");
 const resumedWindow={localStorage:partialStorage,fetch:partialFetch};
 vm.runInNewContext(source,{window:resumedWindow,URL,URLSearchParams,Promise,Error,Object,Number,String,Date});
 const resumed=await resumedWindow.UMJigsawCatalog.collectTheme("nature");
 assert.equal(resumed.uniqueCount,100,"a partial category resumes and fills its remaining slots after reload");
 assert.equal(resumed.complete,true,"resumed collection is marked complete only at 100 images");
 assert.equal(requestedPages.filter(x=>x.token==="mountain"&&x.page===1).length,1,"resume must not refetch the already completed first page");
 assert.equal(requestedPages.filter(x=>x.token==="mountain"&&x.page===2).length,2,"only the failed page is retried");
 const persisted=JSON.parse(partialStore["um.jigsaw.catalog.v2"]).themes.nature.queries;
 assert.ok(persisted.some(x=>x.variant===0&&x.page===1&&x.pageCount===5),"successful page metadata includes pageCount for safe resume");
 console.log("Jigsaw catalog recovery: successful pages are checkpointed and only unfinished pages are fetched after reload.");
})().catch(error=>{console.error(error);process.exitCode=1;});

// Deterministic full-catalog simulation: ten independent categories, 100 items each.
(async()=>{
 const store={};
 const local={getItem(k){return store[k]||null;},setItem(k,v){store[k]=v;},removeItem(k){delete store[k];}};
 const allWindow={localStorage:local,fetch(url){
  const u=new URL(url),page=Number(u.searchParams.get("page")),token=u.searchParams.get("q").split(" ")[0];
  const results=Array.from({length:20},(_,i)=>({id:token+"-"+page+"-"+i,title:token+" image "+i,url:"https://images.example.test/"+token+"-"+page+"-"+i+".jpg",thumbnail:"https://images.example.test/thumb-"+token+"-"+page+"-"+i+".jpg",foreign_landing_url:"https://source.example.test/"+token+"-"+page+"-"+i,license:"by",license_url:"https://creativecommons.org/licenses/by/4.0/",creator:"Creator",creator_url:"https://creator.example.test",width:3000,height:2000}));
  return Promise.resolve({ok:true,json:()=>Promise.resolve({page_count:5,result_count:100,results})});
 }};
 vm.runInNewContext(source,{window:allWindow,URL,URLSearchParams,Promise,Error,Object,Number,String,Date});
 const all=await allWindow.UMJigsawCatalog.collectAll();
 assert.equal(all.themes.length,10,"full jigsaw catalog includes all ten themes");
 assert.equal(all.uniqueCount,1000,"full jigsaw catalog reaches 1,000 globally unique image IDs");
 assert.equal(all.target,1000,"full jigsaw catalog target is exactly 1,000");
 assert.equal(all.complete,true,"full catalog is complete only when all ten themes reach 100");
 assert.ok(all.themes.every(x=>x.uniqueCount===100&&x.complete),"every theme contains exactly 100 validated images");
 assert.equal(new Set(all.themes.flatMap(x=>x.items.map(y=>y.id))).size,1000,"image IDs are unique across all categories");
 assert.equal(allWindow.UMJigsawCatalog.getCount(),1000,"loaded count reflects the 1,000 unique image collection");
 const fullRestoreWindow={localStorage:local,fetch(){throw new Error("A complete restored collection must not refetch.");}};
 vm.runInNewContext(source,{window:fullRestoreWindow,URL,URLSearchParams,Promise,Error,Object,Number,String,Date});
 const restoredComplete=await fullRestoreWindow.UMJigsawCatalog.collectTheme("nature");
 assert.equal(restoredComplete.uniqueCount,100,"a complete persisted category restores without network access");
 console.log("Jigsaw catalog: all ten themes reached 100 unique high-resolution, licensed images in deterministic API simulation.");
})().catch(error=>{console.error(error);process.exitCode=1;});


// Concurrent requests for the same theme share one collection promise and cannot overwrite each other's IDs.
(async()=>{
 const localStore={};
 const local={getItem(k){return localStore[k]||null;},setItem(k,v){localStore[k]=v;},removeItem(k){delete localStore[k];}};
 const concurrentWindow={localStorage:local,fetch(url){
  const u=new URL(url),page=Number(u.searchParams.get("page")),token=u.searchParams.get("q").split(" ")[0];
  const results=Array.from({length:20},(_,i)=>({id:token+"-"+page+"-"+i,title:"Image "+i,url:"https://images.example.test/"+token+"-"+page+"-"+i+".jpg",thumbnail:"https://images.example.test/thumb-"+token+"-"+page+"-"+i+".jpg",foreign_landing_url:"https://source.example.test/"+token+"-"+page+"-"+i,license:"cc0",license_url:"https://creativecommons.org/publicdomain/zero/1.0/",creator:"Creator",creator_url:"https://creator.example.test",width:2400,height:1600}));
  return Promise.resolve({ok:true,json:()=>Promise.resolve({page_count:5,result_count:100,results})});
 }};
 vm.runInNewContext(source,{window:concurrentWindow,URL,URLSearchParams,Promise,Error,Object,Number,String,Date});
 const first=concurrentWindow.UMJigsawCatalog.collectTheme("nature");
 const second=concurrentWindow.UMJigsawCatalog.collectTheme("nature");
 assert.strictEqual(first,second,"simultaneous collection requests for one theme share the same in-flight promise");
 const results=await Promise.all([first,second]);
 assert.equal(results[0].uniqueCount,100,"concurrent theme collection retains all 100 verified items");
 assert.equal(concurrentWindow.UMJigsawCatalog.getThemeCount("nature"),100,"concurrent collection cannot overwrite the complete result with an empty partial result");
 console.log("Jigsaw catalog concurrency: simultaneous requests share one in-flight category collection.");
})().catch(error=>{console.error(error);process.exitCode=1;});


// Live request scheduler spaces API calls to stay below the anonymous burst limit.
(async()=>{
 const delays=[],local={getItem(){return null;},setItem(){},removeItem(){}};
 const rateWindow={localStorage:local,setTimeout(fn,ms){delays.push(ms);fn();},fetch(){return Promise.resolve({ok:true,json:()=>Promise.resolve({page_count:1,result_count:0,results:[]})});}};
 vm.runInNewContext(source,{window:rateWindow,URL,URLSearchParams,Promise,Error,Object,Number,String,Date});
 await rateWindow.UMJigsawCatalog.search("nature",1,0);
 await rateWindow.UMJigsawCatalog.search("nature",1,1);
 assert.ok(delays.some(ms=>ms>=3000),"Openverse requests are spaced below 20 requests per minute");
 console.log("Jigsaw catalog: Openverse request queue respects the anonymous burst interval.");
})().catch(error=>{console.error(error);process.exitCode=1;});


// A 429 response honors Retry-After and retries within the serialized request queue.
(async()=>{
 const delays=[],calls=[];
 const local={getItem(){return null;},setItem(){},removeItem(){}};
 let attempts=0;
 const retryWindow={localStorage:local,setTimeout(fn,ms){delays.push(ms);fn();},fetch(url){
  calls.push(url);attempts++;
  if(attempts===1)return Promise.resolve({ok:false,status:429,headers:{get(name){return name==="Retry-After"?"2":null;}},json:()=>Promise.resolve({})});
  return Promise.resolve({ok:true,status:200,json:()=>Promise.resolve({page_count:1,result_count:1,results:[{id:"retry-ok",title:"Retry image",url:"https://images.example.test/retry.jpg",thumbnail:"https://images.example.test/retry-thumb.jpg",foreign_landing_url:"https://source.example.test/retry",license:"cc0",license_url:"https://creativecommons.org/publicdomain/zero/1.0/",width:2400,height:1600}]})});
 }};
 vm.runInNewContext(source,{window:retryWindow,URL,URLSearchParams,Promise,Error,Object,Number,String,Date});
 const result=await retryWindow.UMJigsawCatalog.search("nature",1,0);
 assert.equal(attempts,2,"429 is retried once before success");
 assert.equal(result.items.length,1,"successful retry returns validated catalog items");
 assert.ok(delays.includes(2000),"Retry-After seconds are respected exactly");
 console.log("Jigsaw catalog retry: HTTP 429 honors Retry-After and recovers without discarding results.");
})().catch(error=>{console.error(error);process.exitCode=1;});
