"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
function extractArray(name){
 const marker="var "+name+"=";const p=html.indexOf(marker);assert.ok(p>=0,"missing "+name);
 const start=html.indexOf("[",p);let depth=0,quote="",escape=false;
 for(let i=start;i<html.length;i++){
  const ch=html[i];
  if(quote){if(escape)escape=false;else if(ch==="\\")escape=true;else if(ch===quote)quote="";continue;}
  if(ch==="\""||ch==="'"){quote=ch;continue;}
  if(ch==="[")depth++;else if(ch==="]"&&--depth===0)return new Function("return "+html.slice(start,i+1))();
 }
 throw new Error("unterminated array "+name);
}
function extractMethod(objectStart,methodName,nextMethod){
 const a=html.indexOf(methodName+":function(c){",objectStart);
 const b=html.indexOf(nextMethod+":function(",a);
 assert.ok(a>=0&&b>a,methodName+" extraction");
 return html.slice(a+(methodName+":function(c){").length,b).trim().replace(/,\s*$/,"").replace(/\}\s*$/,"");
}
const ANAGRAMS=extractArray("ANAGRAMS"),RIDDLES=extractArray("RIDDLES");
const anagramAt=html.indexOf("G.anagram={",200000),riddlesAt=html.indexOf("G.riddles={",200000);
const anagramBody=extractMethod(anagramAt,"gen","place");
const riddlesBody=extractMethod(riddlesAt,"gen","submit");
function harness(){
 const used={};
 function pickUnused(game,pool,keyFn,rng){used[game]=used[game]||new Set();const free=pool.filter(x=>!used[game].has(keyFn(x)));if(!free.length)return null;const item=rng.pick(free);used[game].add(keyFn(item));return item;}
 function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
 function norm(s){return String(s||"").toUpperCase().replace(/Ё/g,"Е").replace(/[^А-Я0-9]/g,"");}
 function rng(seed){let x=seed>>>0||1;const f=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};return{int(a,b){return a+Math.floor(f()*(b-a+1));},pick(a){return a[Math.floor(f()*a.length)];},chance(p){return f()<p;},shuffle(a){const z=a.slice();for(let i=z.length-1;i>0;i--){const j=Math.floor(f()*(i+1));[z[i],z[j]]=[z[j],z[i]];}return z;}};}
 const Ledger={add(){}};
 const src="var G={anagram:{gen:function(c){"+anagramBody+"}},riddles:{gen:function(c){"+riddlesBody+"}}};return G;";
 return{G:new Function("ANAGRAMS","RIDDLES","pickUnused","clamp","norm","rng","Ledger",src)(ANAGRAMS,RIDDLES,pickUnused,clamp,norm,rng,Ledger),rng};
}
const {G,rng}=harness();
assert.ok(ANAGRAMS.length>=20&&RIDDLES.length>=20,"content banks should be populated");
for(const x of ANAGRAMS){assert.match(x.w,/^[А-ЯЁ]+$/);assert.ok(x.clue&&x.clue.length>3);}
for(const x of RIDDLES){assert.ok(x.q&&x.a);assert.match(x.a,/^[А-ЯЁ ]+$/);}
let generatedAnagrams=0,generatedRiddles=0;
for(let level=1;level<=3000;level++){
 for(let diff=0;diff<3;diff++){
  const c={level,diff,t:(level-1)/2999,variant:0,rng:rng(level*7+diff+1)};
  const a=G.anagram.gen(c);
  assert.ok(ANAGRAMS.some(x=>x.w===a.w),"anagram answer exists");
  assert.equal(a.letters.length,a.w.length);
  assert.equal(a.letters.slice().sort().join(""),a.w.split("").sort().join(""),"letters must be an exact permutation");
  assert.equal(a.slots.length,a.w.length);assert.equal(a.used.length,a.w.length);
  assert.ok(a.max>=1&&a.max<=4);generatedAnagrams++;
  const r=G.riddles.gen(c);
  assert.ok(RIDDLES.some(x=>x.q===r.r.q),"riddle must come from content bank");
  assert.ok(r.r.a&&r.r.q);assert.ok(r.max>=2&&r.max<=4);assert.equal(r.tries,0);
  generatedRiddles++;
 }
}
console.log("Anagram and Riddles: "+generatedAnagrams+" generated states each; word permutations, clue banks, answer keys and attempt limits verified.");
