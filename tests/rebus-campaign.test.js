"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
const start=html.indexOf("window.GAME_REBUS_LOCKED = (function(){");
const end=html.indexOf("\n</script>",start);
assert.ok(start>0&&end>start,"Rebus locked module source");
const source=html.slice(start,end);
const timers=()=>1;
const storage={getItem(){return null;},setItem(){},removeItem(){}};
const document={
 getElementById(){return null;},
 createElement(tag){return {tagName:tag,id:"",textContent:"",innerHTML:"",style:{},classList:{add(){},remove(){},toggle(){}},appendChild(){},setAttribute(){},addEventListener(){},removeEventListener(){},querySelector(){return null;},querySelectorAll(){return[];}};},
 body:{appendChild(){},classList:{add(){},remove(){}}},
 head:{appendChild(){}},
 addEventListener(){},removeEventListener(){}
};
const navigator={onLine:false,vibrate(){}};
const window={__UM_DEBUG__:null,fetch:null,navigator,setTimeout:timers,clearTimeout(){},addEventListener(){},innerWidth:390,innerHeight:800};
const API=new Function("window","document","navigator","localStorage","setTimeout","clearTimeout",
 source+";return window.GAME_REBUS_LOCKED;")(window,document,navigator,storage,timers,()=>{});
assert.ok(API&&API.levels&&typeof API.levels.make==="function","Rebus level generator export");
let unique=new Set(),types={},maxBlocks=0;
for(let level=1;level<=3000;level++){
 const s=API.levels.make(level);
 assert.equal(s.lv,level);
 assert.match(s.w,/^[А-Я]{4,12}$/,"Russian answer at level "+level);
 assert.ok(s.blocks.length>=2&&s.blocks.length<=6,"block count at level "+level);
 assert.equal(s.blocks.map(b=>b.out).join(""),s.w,"visual blocks must reconstruct answer at level "+level);
 assert.equal(s.slots.length,s.w.length);assert.equal(s.lock.length,s.w.length);
 assert.ok(s.slots.every(x=>x==="")&&s.lock.every(x=>x===false));
 assert.ok(s.bank.length>=s.w.length+2&&s.bank.length<=s.w.length+6);
 for(const ch of s.w)assert.ok(s.bank.includes(ch),"letter bank contains answer");
 for(const b of s.blocks){assert.ok(b.t&&typeof b.out==="string"&&b.out.length>0);types[b.t]=(types[b.t]||0)+1;assert.ok(b.out.length<s.w.length);}
 assert.equal(s.boss,level%5===0);
 assert.ok(s.reward>=8);
 unique.add(s.w);maxBlocks=Math.max(maxBlocks,s.blocks.length);
}
console.log("Rebus: 3000 levels generated; block clues reconstruct every answer and letter banks contain all required letters.",{uniqueAnswers:unique.size,blockTypes:types,maxBlocks});
