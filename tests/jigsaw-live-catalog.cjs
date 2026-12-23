"use strict";
const fs=require("node:fs");
const vm=require("node:vm");
const source=fs.readFileSync("games/jigsaw-catalog.js","utf8");
const store={};
const localStorage={getItem(k){return store[k]||null;},setItem(k,v){store[k]=v;},removeItem(k){delete store[k];}};
const window={localStorage,fetch:(url,options)=>fetch(url,options),setTimeout,clearTimeout};
vm.runInNewContext(source,{window,URL,URLSearchParams,Promise,Error,Object,Number,String,Date});
const catalog=window.UMJigsawCatalog;
(async()=>{
 const started=Date.now();
 const result=await catalog.collectAll(p=>{
  const elapsed=Math.round((Date.now()-started)/1000);
  process.stdout.write(JSON.stringify({elapsed,category:p.index+"/"+p.total,theme:p.theme,unique:p.count,loaded:p.loaded,target:1000,complete:p.complete})+"\n");
 });
 const report=result.themes.map(t=>({theme:t.theme,count:t.uniqueCount,complete:t.complete,shortfall:t.shortfall,queries:t.queries.length}));
 console.log(JSON.stringify({total:result.uniqueCount,target:result.target,complete:result.complete,elapsedSeconds:Math.round((Date.now()-started)/1000),themes:report},null,2));
 if(!result.complete||result.uniqueCount!==1000)process.exitCode=1;
})().catch(error=>{console.error("Live Openverse catalog verification failed:",error&&error.message||error);process.exitCode=1;});
