"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
function extractArray(name){
 const p=html.indexOf("var "+name+"=",200000);assert.ok(p>=0,"missing "+name);
 const start=html.indexOf("[",p);let depth=0,quote="",escape=false;
 for(let i=start;i<html.length;i++){const ch=html[i];if(quote){if(escape)escape=false;else if(ch==="\\")escape=true;else if(ch===quote)quote="";continue;}if(ch==="\""||ch==="'"){quote=ch;continue;}if(ch==="[")depth++;else if(ch==="]"&&--depth===0)return new Function("return "+html.slice(start,i+1))();}
 throw new Error("unterminated array "+name);
}
function method(at,name,next){const a=html.indexOf(name+":function(",at);const b=html.indexOf(next+":function(",a);assert.ok(a>=0&&b>a,name+" source");const open=html.indexOf("{",a);return html.slice(open+1,b).trim().replace(/,\s*$/,"").replace(/\}\s*$/,"");}
function rngOf(seed){let x=seed>>>0||1;const f=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};return{int(a,b){return a+Math.floor(f()*(b-a+1));},pick(a){return a[Math.floor(f()*a.length)];},chance(p){return f()<p;},shuffle(a){const z=a.slice();for(let i=z.length-1;i>0;i--){const j=Math.floor(f()*(i+1));[z[i],z[j]]=[z[j],z[i]];}return z;}};}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function hash(s){let h=2166136261>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}return h>>>0;}
function seedOf(l,t,x){return hash(l+"|"+t+"|"+x);}
const QUOTES=extractArray("QUOTES"),STRP=extractArray("STRP");
const caPos=html.indexOf("var CA=",200000);const caMatch=/var CA="([^"]+)";/.exec(html.slice(caPos));assert.ok(caMatch);const CA=caMatch[1];
const cryptAt=html.indexOf("G.cryptogram={",200000),schulteAt=html.indexOf("G.schulte={",200000),stroopAt=html.indexOf("G.stroop={",200000);
const cryptGen=method(cryptAt,"gen","draw"),schulteGen=method(schulteAt,"gen","draw"),stroopGen=method(stroopAt,"gen","viewKey");
const used={};function pickUnused(k,pool,keyFn,rng){used[k]=used[k]||new Set();const free=pool.filter(x=>!used[k].has(keyFn(x)));if(!free.length)return null;const item=rng.pick(free);used[k].add(keyFn(item));return item;}
const Ledger={add(){}};
const src="var G={cryptogram:{gen:function(c){"+cryptGen+"}},schulte:{gen:function(c){"+schulteGen+"}},stroop:{gen:function(c){"+stroopGen+"}}};return G;";
const G=new Function("QUOTES","STRP","CA","pickUnused","Ledger","rngOf","seedOf","clamp",src)(QUOTES,STRP,CA,pickUnused,Ledger,rngOf,seedOf,clamp);
let count=0,modeCounts={},taskCounts={};
assert.ok(QUOTES.length>=10&&STRP.length>=4);
for(let level=1;level<=3000;level++)for(let diff=0;diff<3;diff++){
 const c={level,diff,t:(level-1)/2999,variant:0,rng:rngOf(level*37+diff+3)};
 const cg=G.cryptogram.gen(c);
 assert.ok(QUOTES.some(q=>q.t===cg.quote));
 assert.equal(cg.enc.length,cg.quote.length);
 for(const ch of cg.uniq){assert.ok(CA.includes(ch));assert.ok(CA.includes(cg.plain[ch]));assert.notEqual(cg.plain[ch],ch,"cipher must substitute each used letter");assert.equal(cg.inv[cg.plain[ch]],ch);}
 const decoded=cg.enc.split("").map(ch=>ch===" "?" ":cg.inv[ch]).join("");
 assert.equal(decoded,cg.quote,"cryptogram inverse must decode the full quote");
 assert.equal(new Set(Object.values(cg.plain)).size,Object.keys(cg.plain).length);
 assert.ok(cg.max>=1&&cg.max<=5);
 const sc=G.schulte.gen(c),N=sc.n*sc.n;
 assert.equal(sc.nums.length,N);assert.equal(new Set(sc.nums).size,N);
 assert.deepEqual(sc.nums.slice().sort((a,b)=>a-b),Array.from({length:N},(_,i)=>i+1));
 assert.equal(sc.seq.length,N);assert.equal(new Set(sc.seq).size,N);
 assert.ok(sc.seq.every(x=>x>=1&&x<=N));modeCounts[sc.mode]=(modeCounts[sc.mode]||0)+1;
 if(sc.mode==="up")assert.deepEqual(sc.seq,Array.from({length:N},(_,i)=>i+1));
 if(sc.mode==="down")assert.deepEqual(sc.seq,Array.from({length:N},(_,i)=>N-i));
 if(sc.mode==="rb"){assert.ok(sc.colors[1]&&sc.colors[N]);}
 const st=G.stroop.gen(c);
 assert.ok(st.trials.length>=16&&st.trials.length<=40);
 for(const t of st.trials){
  assert.ok(["word","color"].includes(t.task));
  assert.ok(STRP.some(x=>x.id===t.correct.id));
  assert.ok(t.answers.some(x=>x.id===t.correct.id),"correct color must be available");
  assert.ok(t.answers.length>=4&&t.answers.length<=6);
  assert.equal(new Set(t.answers.map(x=>x.id)).size,t.answers.length);
  assert.equal(t.congruent,t.word.id===t.ink.id);
  assert.equal(t.correct.id,(t.task==="color"?t.ink:t.word).id);
  taskCounts[t.task]=(taskCounts[t.task]||0)+1;
 }
 count++;
}
console.log("Cryptogram, Schulte and Stroop: 9000 states each; substitution decoding, number permutations, search orders and color/word answer sets verified.",{quotes:QUOTES.length,modes:modeCounts,tasks:taskCounts});
