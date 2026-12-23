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
 {id:"ok",title:"Alpine lake",creator:"Photographer",creator_url:"https://example.test/creator",url:"https://images.example.test/alpine.jpg",thumbnail:"https://images.example.test/thumb.jpg",foreign_landing_url:"https://commons.wikimedia.org/wiki/File:Alpine.jpg",license:"by-sa",license_version:"4.0",license_url:"https://creativecommons.org/licenses/by-sa/4.0/",width:2400,height:1600,provider:"Wikimedia Commons"},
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
 assert.equal((await restored.collectTheme("nature")).items[0].id,"ok");
 const query=new URL(urls[0]);
 assert.equal(query.origin,"https://api.openverse.org");
 assert.equal(query.searchParams.get("license_type"),"commercial");
 assert.equal(query.searchParams.get("size"),"large");
 assert.equal(query.searchParams.get("aspect_ratio"),"wide");
 assert.equal(query.searchParams.get("mature"),"false");
 console.log("Jigsaw catalog: 1,000-image target, ten themes, license/resolution filters, attribution, paging cache and collection persistence verified.");
})().catch(error=>{console.error(error);process.exitCode=1;});
