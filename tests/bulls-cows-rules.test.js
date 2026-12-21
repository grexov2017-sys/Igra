"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
const scoreStart=html.indexOf("function bullsScore(guess,secret)",400000);
const allStart=html.indexOf("function bullsAll(len)",scoreStart);
const probeStart=html.indexOf("function bullsProbe(S)",allStart);
const gameStart=html.indexOf("G.bulls={",probeStart);
const genStart=html.indexOf("gen:function(c){",gameStart);
const submitStart=html.indexOf("submit:function(S){",genStart);
const probeMethod=html.indexOf("probe:function(S){",submitStart);
assert.ok(scoreStart>=0&&allStart>scoreStart&&probeStart>allStart&&gameStart>probeStart&&genStart>gameStart&&submitStart>genStart&&probeMethod>submitStart);
const scoreSrc=html.slice(scoreStart,allStart);
const allSrc=html.slice(allStart,probeStart);
const genBody=html.slice(genStart+"gen:function(c){".length,submitStart).trim().replace(/,\s*$/,"").replace(/\}\s*$/,"");
const submitBody=html.slice(submitStart+"submit:function(S){".length,probeMethod).trim().replace(/},\s*$/,"");
const hashStart=html.indexOf("function hash(s)");
const hashEnd=html.indexOf("function tierOf(",hashStart);
const hashHelpers=html.slice(hashStart,hashEnd);
const clampStart=html.indexOf("function clamp(v");
const clampEnd=html.indexOf("function esc(",clampStart);
const deps=new Function(html.slice(clampStart,clampEnd)+hashHelpers+"return {clamp:clamp,rngOf:rngOf,seedOf:seedOf};")();
const core=new Function("clamp","rngOf","seedOf","return (function(){"+scoreSrc+allSrc+"return {bullsScore:bullsScore,bullsAll:bullsAll};})();")(
deps.clamp,deps.rngOf,deps.seedOf);
const factorialPerm=n=>[10,9,8,7,6].slice(0,n).reduce((a,b)=>a*b,1);
for(let len=3;len<=5;len++){
 const codes=core.bullsAll(len);
 assert.equal(codes.length,factorialPerm(len));
 assert.equal(new Set(codes).size,codes.length);
 for(const code of codes){assert.equal(code.length,len);assert.equal(new Set(code).size,len);assert.ok(/^\d+$/.test(code));}
}
function ref(guess,secret){let b=0,c=0;for(let i=0;i<secret.length;i++){if(guess[i]===secret[i])b++;else if(secret.includes(guess[i]))c++;}return{b,c};}
const codes3=core.bullsAll(3);
for(const a of codes3)for(const b of codes3)assert.deepEqual(core.bullsScore(a,b),ref(a,b),"3-digit feedback must count bulls and cows exactly");
const codes4=core.bullsAll(4),codes5=core.bullsAll(5);
for(let i=0;i<15000;i++){
 const a=codes4[(i*37)%codes4.length],b=codes4[(i*101+13)%codes4.length];
 assert.deepEqual(core.bullsScore(a,b),ref(a,b));
 const x=codes5[(i*97)%codes5.length],y=codes5[(i*211+17)%codes5.length];
 assert.deepEqual(core.bullsScore(x,y),ref(x,y));
}
const DB={};const ledger={add(){}};
const gen=new Function("clamp","rngOf","seedOf","Ledger","Date","bullsAll","return function(c){"+genBody+"};")(
deps.clamp,deps.rngOf,deps.seedOf,ledger,Date,core.bullsAll);
for(const c of [
 {level:1,t:0,diff:0,variant:0},
 {level:1500,t:.5,diff:1,variant:0},
 {level:3000,t:1,diff:2,variant:0}
]){
 const S=gen(c);assert.equal(S.secret.length,S.len);assert.equal(new Set(S.secret).size,S.len);
 assert.ok(S.len>=3&&S.len<=5);assert.ok(S.max>=5&&S.max<=10);
 assert.ok(S.cands.includes(S.secret));assert.equal(S.cands.length,factorialPerm(S.len));
}
let bads=0,wins=0,losses=0,draws=0,places=0;
const G={bulls:{draw(){draws++;}}},Play={state:null,win(){wins++;},lose(){losses++;}},Snd={place(){places++;}};
const submit=new Function("bullsScore","live","bad","Snd","vibe","G","Play","FX","plural","fmtTime","Date",
"return function(S){"+submitBody+"};")(
core.bullsScore,()=>true,()=>{bads++;},Snd,()=>{},G,Play,{confetti(){}},()=> "попытку",()=> "0:01",Date);
let S={over:false,cur:["1","","3"],len:3,secret:"123",rows:[],tries:0,cands:codes3.slice(),max:8,t0:Date.now()};
Play.state=S;submit(S);assert.equal(bads,1);assert.equal(S.tries,0);assert.equal(S.rows.length,0);
S.cur=["1","1","3"];submit(S);assert.equal(bads,2);assert.equal(S.tries,0);
S.cur=["1","4","5"];submit(S);assert.equal(S.tries,1);assert.deepEqual(S.rows[0],{g:"145",b:1,c:0});
assert.ok(S.cands.every(cd=>{const z=core.bullsScore("145",cd);return z.b===1&&z.c===0;}));
assert.equal(S.cur.join(""),"");
S={over:false,cur:["1","2","3"],len:3,secret:"123",rows:[],tries:0,cands:codes3.slice(),max:8,t0:Date.now()};
Play.state=S;submit(S);assert.equal(S.over,true);assert.equal(wins,1);
S={over:false,cur:["4","5","6"],len:3,secret:"123",rows:[],tries:0,cands:codes3.slice(),max:1,t0:Date.now()};
Play.state=S;submit(S);assert.equal(S.over,true);assert.equal(losses,1);
console.log("Bulls & Cows: code permutations (720/5040/30240), exhaustive 3-digit scoring, 30,000 sampled 4/5-digit comparisons, generator and submit validation/win/loss tested.");
