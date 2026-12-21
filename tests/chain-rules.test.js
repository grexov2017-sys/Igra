"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
const hideStart=html.indexOf("function chainHide(S)",400000);
const chainStart=html.indexOf("G.chain={",hideStart);
const genStart=html.indexOf("gen:function(c){",chainStart);
const drawStart=html.indexOf("draw:function(S){",genStart);
const submitStart=html.indexOf("submit:function(S){",genStart);
const keyStart=html.indexOf("key:function(S,e){",submitStart);
const stopStart=html.indexOf("stop:function(S){",keyStart);
const hintStart=html.indexOf("hint:function(S){",stopStart);
assert.ok(hideStart>=0&&chainStart>hideStart&&genStart>chainStart&&drawStart>genStart&&submitStart>drawStart&&keyStart>submitStart&&stopStart>keyStart&&hintStart>stopStart);
const timingHelpers=html.slice(hideStart,chainStart);
const genBody=html.slice(genStart+"gen:function(c){".length,drawStart).trim().replace(/,\s*$/,"").replace(/\}\s*$/,"");
const submitBody=html.slice(submitStart+"submit:function(S){".length,keyStart).trim().replace(/},\s*$/,"");
const stopBody=html.slice(stopStart+"stop:function(S){".length,hintStart).trim().replace(/},\s*$/,"");
const hashStart=html.indexOf("function hash(s)");
const hashEnd=html.indexOf("function tierOf(",hashStart);
const hashHelpers=html.slice(hashStart,hashEnd);
const clampStart=html.indexOf("function clamp(v");
const clampEnd=html.indexOf("function esc(",clampStart);
const deps=new Function(html.slice(clampStart,clampEnd)+hashHelpers+"return {clamp:clamp,rngOf:rngOf,seedOf:seedOf};")();
const gen=new Function("clamp","rngOf","seedOf","Ledger","Date",
"return function(c){"+genBody+"};")(
deps.clamp,deps.rngOf,deps.seedOf,{add(){}},Date);
let checked=0,ops={"+":0,"−":0,"×":0,"÷":0,"%":0},modes={},unique=new Set();
function isPrime(n){if(n<2)return false;for(let d=2;d*d<=n;d++)if(n%d===0)return false;return true;}
function verifyPattern(S){
 const seq=S.patternValues;
 assert.ok(Array.isArray(seq)&&seq.length>=4&&seq.length<=8);
 assert.ok(seq.every(n=>Number.isInteger(n)&&n>0&&n<=999999));
 assert.equal(S.start,seq[0]);
 assert.equal(S.steps.length,S.mode==="missing"?seq.length-1:seq.length-2);
 S.steps.forEach((st,i)=>assert.equal(st.text,String(seq[i+1])));
 if(S.mode==="missing"){
  assert.ok(S.missingIndex>=1&&S.missingIndex<=seq.length-2);
  assert.equal(S.missingStep,S.missingIndex-1);
  assert.equal(S.ans,seq[S.missingIndex]);
 }else{
  assert.equal(S.missingIndex,-1);
  assert.equal(S.missingStep,-1);
  assert.equal(S.ans,seq[seq.length-1]);
 }
 const kind=S.kind;
 if(kind==="sequence"||kind==="alternating"){
  const diffs=seq.slice(1).map((v,i)=>v-seq[i]);
  if(kind==="sequence")assert.ok(diffs.every(d=>d===diffs[0]));
  else assert.ok(diffs.every((d,i)=>i%2===0?d===diffs[0]:d===diffs[1]));
 }else if(kind==="geometric"){
  assert.ok(seq.slice(1).every((v,i)=>v/seq[i]===seq[1]/seq[0]));
 }else if(kind==="square"){
  assert.ok(seq.every((v,i)=>Math.sqrt(v)===Math.floor(Math.sqrt(v))&&Math.sqrt(v)===Math.sqrt(seq[0])+i));
 }else if(kind==="triangular"){
  assert.ok(seq.every((v,i)=>{const n=Math.sqrt(2*v+.25)-.5;return Number.isInteger(n)&&n===Math.sqrt(2*seq[0]+.25)-.5+i;}));
 }else if(kind==="fibonacci"){
  for(let i=2;i<seq.length;i++)assert.equal(seq[i],seq[i-1]+seq[i-2]);
 }else if(kind==="prime"){
  assert.ok(seq.every(isPrime));
  for(let i=1;i<seq.length;i++){let p=seq[i-1]+1;while(!isPrime(p))p++;assert.equal(seq[i],p);}
 }else assert.fail("unknown pattern kind: "+kind);
}
for(let level=1;level<=3000;level++)for(let diff=0;diff<3;diff++){
 const t=(level-1)/2999,S=gen({level,t,diff,variant:0});
 assert.ok(S.ans<=999999);assert.ok(Number.isInteger(S.ans));
 assert.equal(S.showAll,diff===0);
 assert.equal(S.phase,diff===0?"input":"show");
 assert.equal(S.revealed,diff===0?S.steps.length:0);
 assert.ok(S.showMs>=1400&&S.showMs<=3200);
 assert.ok(S.limit>=9000&&S.limit<=45000);
 if(S.mode==="arithmetic"){
  assert.ok(S.start>=2&&S.start<=20);
  assert.equal(S.steps.length,clampLen(3+Math.floor(t*4)+diff));
  let value=S.start;
  for(const st of S.steps){
   assert.ok(["+","−","×","÷","%"].includes(st.op));
   assert.equal(st.text,st.op+" "+st.v);ops[st.op]++;
   if(st.op==="+")value+=st.v;
   else if(st.op==="−"){assert.ok(value>1&&st.v>=1&&st.v<=value);value-=st.v;}
   else if(st.op==="×"){assert.ok(st.v>=2&&st.v<=6);value*=st.v;}
   else if(st.op==="÷"){assert.ok(st.v>=2&&st.v<=6&&value%st.v===0);value/=st.v;}
   else{assert.ok([10,20,25,50].includes(st.v));assert.equal(value*st.v%100,0);value=value*st.v/100;}
   assert.ok(Number.isInteger(value)&&value>=0&&value<=999999);
  }
  assert.equal(S.ans,value,"generated answer equals arithmetic replay");
 }else{
  assert.ok(["sequence","geometric","square","triangular","fibonacci","prime","alternating","missing"].includes(S.mode));
  verifyPattern(S);modes[S.mode]=(modes[S.mode]||0)+1;
 }
 const signature=S.mode==="arithmetic"?"a|"+S.start+"|"+S.steps.map(x=>x.text).join("|"):S.mode+"|"+S.kind+"|"+S.patternValues.join(",")+"|"+S.missingIndex;
 unique.add(signature);checked++;
}
for(const mode of ["sequence","geometric","square","triangular","fibonacci","prime","alternating","missing"])assert.ok(modes[mode]>300,"mode is present throughout the 3000-level campaign: "+mode);
assert.ok(unique.size>8500,"generated chain tasks should avoid repeating sequence signatures");
function clampLen(n){return Math.max(3,Math.min(10,n));}
let bads=0,wins=0,losses=0,draws=0,cleared=[];
const G={chain:{draw(){draws++;}}},Play={win(){wins++;},lose(){losses++;}};
const submit=new Function("live","bad","clearInterval","FX","Play","plural","fmtTime","G","Date",
"return function(S){"+submitBody+"};")(
()=>true,()=>{bads++;},id=>cleared.push(id),{confetti(){}},Play,()=>"действий",()=>"0:01",G,Date);
let S={over:false,input:"",ans:42,tries:0,lives:3,steps:[{op:"+",v:1}],ui:{field:{}},timer:11,_h2:12,cdT:13,t0:Date.now()};
submit(S);assert.equal(bads,1);assert.equal(S.tries,0);assert.equal(S.lives,3);
S.input="41";submit(S);assert.equal(S.tries,1);assert.equal(S.lives,2);assert.equal(S.input,"");assert.equal(draws,1);
S.input="42";submit(S);assert.equal(S.over,true);assert.equal(wins,1);assert.deepEqual(cleared,[11,12,13]);
S={over:false,input:"41",ans:42,tries:1,lives:1,steps:[{op:"+",v:1}],ui:{field:{}},timer:21,_h2:22,cdT:23,t0:Date.now()};
submit(S);assert.equal(S.over,true);assert.equal(losses,1);assert.deepEqual(cleared,[11,12,13,21,22,23],"terminal loss clears all three timers");assert.deepEqual([S.timer,S._h2,S.cdT],[0,0,0]);
let stopped=[];
const stop=new Function("clearInterval","return function(S){"+stopBody+"};")(id=>stopped.push(id));
S={timer:31,_h2:32,cdT:33};stop(S);assert.deepEqual(stopped,[31,32,33]);assert.deepEqual([S.timer,S._h2,S.cdT],[0,0,0]);
console.log("Chain: "+checked+" tasks verified across arithmetic and seven numeric patterns plus missing terms; all answers replay exactly; show/hide, input, lives and timer cleanup tested. Modes:",modes,"Operations:",ops);
