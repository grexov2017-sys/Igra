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
const genBody=html.slice(genStart+"gen:function(c){".length,drawStart).trim().replace(/,\s*$/,"").replace(/\}\s*$/,"");
const submitBody=html.slice(submitStart+"submit:function(S){".length,keyStart).trim().replace(/},\s*$/,"");
const stopBody=html.slice(stopStart+"stop:function(S){".length,hintStart).trim().replace(/},\s*$/,"");
const hashStart=html.indexOf("function hash(s)");
const hashEnd=html.indexOf("function tierOf(",hashStart);
const hashHelpers=html.slice(hashStart,hashEnd);
const clampStart=html.indexOf("function clamp(v");
const clampEnd=html.indexOf("function esc(",clampStart);
const deps=new Function(html.slice(clampStart,clampEnd)+hashHelpers+"return {clamp:clamp,rngOf:rngOf,seedOf:seedOf};")();
const gen=new Function("clamp","rngOf","seedOf","Ledger","Date","return function(c){"+genBody+"};")(
 deps.clamp,deps.rngOf,deps.seedOf,{add(){}},Date);
let checked=0,ops={"+":0,"−":0,"×":0,"÷":0,"%":0},unique=new Set();
for(let level=1;level<=3000;level++)for(let diff=0;diff<3;diff++){
 const t=(level-1)/2999,S=gen({level,t,diff,variant:0});
 assert.ok(Number.isInteger(S.ans)&&S.ans>=0&&S.ans<=999999);
 assert.ok(S.start>=2&&S.start<=20);
 assert.equal(S.steps.length,Math.max(3,Math.min(10,3+Math.floor(t*4)+diff)));
 assert.equal(S.showAll,diff===0);
 assert.equal(S.phase,diff===0?"input":"show");
 assert.equal(S.revealed,diff===0?S.steps.length:0);
 assert.ok(S.showMs>=1400&&S.showMs<=3200);
 assert.ok(S.limit>=9000&&S.limit<=45000);
 assert.equal(S.lives,3);assert.equal(S.tries,0);assert.equal(S.max,2);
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
 unique.add(S.start+"|"+S.steps.map(x=>x.text).join("|"));checked++;
}
assert.ok(unique.size>8500,"generated arithmetic chains should avoid repeated signatures");
for(const op of ["+","−","×","÷","%"])assert.ok(ops[op]>0,"operation appears in the campaign: "+op);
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
console.log("Chain: "+checked+" arithmetic chains replay exactly; five operations, lives, input validation and timer cleanup verified.",ops);
