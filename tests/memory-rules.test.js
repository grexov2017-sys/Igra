"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
const memStart=html.indexOf("var MEM_E=",400000);
const packsEnd=html.indexOf("];",html.indexOf("var MEM_PACKS=",memStart))+2;
const genStart=html.indexOf("gen:function(c){",packsEnd);
const tapStart=html.indexOf("tap:function(S,i){",genStart);
const drawStart=html.indexOf("draw:function(S){",tapStart);
assert.ok(memStart>=0&&packsEnd>memStart&&genStart>packsEnd&&tapStart>genStart&&drawStart>tapStart);
const assets=html.slice(memStart,packsEnd);
const genBody=html.slice(genStart+"gen:function(c){".length,tapStart).replace(/},\s*$/,"");
const tapBody=html.slice(tapStart+"tap:function(S,i){".length,drawStart).replace(/},\s*$/,"");
const hashSrc=html.slice(html.indexOf("function hash(s)"),html.indexOf("function tierOf(",html.indexOf("function hash(s)")));
const ctx=new Function(assets+";"+hashSrc+
"function clamp(v,a,b){return v<a?a:v>b?b:v;}"+
"return {MEM_E:MEM_E,MEM_PACKS:MEM_PACKS,clamp:clamp,rngOf:rngOf,seedOf:seedOf};")();
const ledger={add(){}};
const gen=new Function("clamp","rngOf","seedOf","MEM_PACKS","MEM_E","Ledger","return function(c){"+genBody+"};")(
ctx.clamp,ctx.rngOf,ctx.seedOf,ctx.MEM_PACKS,ctx.MEM_E,ledger);
let checked=0;
for(let level=1;level<=3000;level++)for(let diff=0;diff<3;diff++){
 const S=gen({level,t:(level-1)/2999,diff,variant:"campaign"});
 assert.equal(S.cards.length,S.pairs*2);
 assert.ok(S.pairs>=4&&S.pairs<=12);
 assert.ok([4,5,6].includes(S.cols));
 assert.equal(S.rows,Math.ceil(S.cards.length/S.cols));
 assert.equal(S.cards.filter(c=>c.o||c.d).length,0,"cards begin face down");
 const counts=new Map();
 for(const card of S.cards){assert.equal(typeof card.e,"string");counts.set(card.e,(counts.get(card.e)||0)+1);}
 assert.equal(counts.size,S.pairs,"every pair has a distinct symbol");
 for(const count of counts.values())assert.equal(count,2,"each symbol occurs exactly twice");
 assert.equal(S.found,0);assert.equal(S.moves,0);assert.equal(S.first,null);assert.equal(S.busy,false);
 checked++;
}
let scheduled=[],draws=0,win=0,dbWrites=0,fxBursts=0;
const Play={state:null,win(){win++;}};
const G={memory:{draw(){draws++;},schedule(S,ms,fn){scheduled.push({ms,fn});}}};
const Snd={tap(){},ok(){},bad(){}};
const FX={burst(){fxBursts++;},confetti(){}};
const DB={get(){return {packs:{}};},set(){dbWrites++;}};
const env={G,Play,Snd,FX,DB,live:S=>Play.state===S&&!S.over,vibe(){},toast(){},wait(ms,fn){scheduled.push({ms,fn});},plural(){return "ходов";},fmtTime(){return "0:01";},Date};
const tap=new Function("G","Play","Snd","FX","DB","live","vibe","toast","wait","plural","fmtTime","Date","return function(S,i){"+tapBody+"};")(
G,Play,Snd,FX,DB,env.live,env.vibe,env.toast,env.wait,env.plural,env.fmtTime,env.Date);
function state(cards,pairs){return {cards:cards.map(e=>({e,o:false,d:false})),pairs,first:null,busy:false,peek:false,moves:0,found:0,combo:0,bestCombo:0,cur:0,t0:Date.now(),pack:"Тест",ui:{els:[]}};}
let S=state(["A","A","B","B"],2);Play.state=S;
tap(S,0);assert.equal(S.first,0);assert.equal(S.cards[0].o,true);assert.equal(S.moves,0);
tap(S,1);assert.equal(S.found,1);assert.equal(S.moves,1);assert.equal(S.combo,1);assert.equal(S.bestCombo,1);assert.equal(S.cards[0].d,true);assert.equal(S.cards[1].d,true);assert.equal(S.first,null);assert.equal(S.busy,false);
tap(S,2);tap(S,3);assert.equal(S.found,2);assert.equal(S.moves,2);assert.equal(win,1);assert.equal(dbWrites,1,"completed game stores a record");
S=state(["A","B","C","D"],2);Play.state=S;
tap(S,0);tap(S,1);assert.equal(S.moves,1);assert.equal(S.busy,true);assert.equal(S.combo,0);assert.equal(S.cards[0].o,true);assert.equal(S.cards[1].o,true);assert.equal(scheduled.length,1);assert.equal(scheduled[0].ms,820);
tap(S,2);assert.equal(S.cards[2].o,false,"input blocked while mismatch is waiting");
scheduled.shift().fn();assert.equal(S.cards[0].o,false);assert.equal(S.cards[1].o,false);assert.equal(S.first,null);assert.equal(S.busy,false);
S=state(["A","B"],1);Play.state=S;S.peek=true;tap(S,0);assert.equal(S.first,null,"input blocked during preview");
S.peek=false;tap(S,0);tap(S,1);const stale=scheduled.shift();Play.state={};stale.fn();assert.equal(S.cards[0].o,true);assert.equal(S.cards[1].o,true);assert.equal(S.busy,true,"stale mismatch callback cannot mutate inactive game");
console.log("Memory: "+checked+" campaign boards verified; pair matching, mismatch reset, input locks, completion and stale callback tested.");
