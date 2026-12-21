"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
const helperStart=html.indexOf("function reactWait(S,ms,fn)",400000);
const reactStart=html.indexOf("G.react={",helperStart);
const startStart=html.indexOf("startRound:function(S){",reactStart);
const goStart=html.indexOf("go:function(S){",startStart);
const reactEnd=html.indexOf("var Chess3D=(function(){",reactStart);
assert.ok(helperStart>=0&&reactStart>helperStart&&startStart>reactStart&&goStart>startStart&&reactEnd>goStart);
const helper=html.slice(helperStart,reactStart);
const startBody=html.slice(startStart+"startRound:function(S){".length,goStart).trim().replace(/},\s*$/,"");
const reactionModule=html.slice(reactStart,reactEnd);
assert.equal((reactionModule.match(/\bwait\(/g)||[]).length,0,"all Reaction delays must use lifecycle-guarded reactWait");
assert.ok((reactionModule.match(/reactWait\(S,/g)||[]).length>=5,"all delayed callbacks should route through reactWait");
let nextId=0,timers=[],cleared=[];
const Play={state:null};
const wait=(ms,fn)=>{const id=++nextId;timers.push({id,ms,fn});return id;};
const clearTimeout=id=>{cleared.push(id);};
const reactWait=new Function("wait","Play",helper+";return reactWait;")(wait,Play);
let goCalls=0;
const G={react:{go(S){goCalls++;S.phase="go";}}};
function ui(){return {pad:{className:""},ico:{textContent:""},t:{textContent:""},s:{textContent:""},ms:{textContent:""}};}
const startRound=new Function("G","Play","Math","clearTimeout","reactWait",
"return function(S){"+startBody+"};")(G,Play,{random:()=>0.1,max:Math.max},clearTimeout,reactWait);
function fakeMath(values){const a=values.slice();return{random(){return a.length?a.shift():0.1;},max:Math.max};}
let S={over:false,idx:0,rounds:5,falseSig:true,falseP:.4,phase:"idle",timer:0,ui:ui(),_lifeToken:0};
Play.state=S;
const runFalse=new Function("G","Play","Math","clearTimeout","reactWait","return function(S){"+startBody+"};")(
G,Play,fakeMath([.1,.2,.5]),clearTimeout,reactWait);
runFalse(S);
assert.equal(S.phase,"wait");assert.equal(timers[0].ms,850,"false signal delay");
const first=timers.shift();first.fn();
assert.equal(S.phase,"false");assert.equal(timers[0].ms,420,"false flash duration");
const stale=timers.shift();
S._lifeToken++;clearTimeout(S.timer);S.timer=0;S.phase="idle";
const countBefore=timers.length;stale.fn();
assert.equal(S.phase,"idle","stale false-signal callback cannot restore wait phase");
assert.equal(timers.length,countBefore,"stale callback cannot schedule another green signal");
assert.equal(goCalls,0);
S={over:false,idx:0,rounds:5,falseSig:true,falseP:.4,phase:"idle",timer:0,ui:ui(),_lifeToken:0};
Play.state=S;
const runFalseAgain=new Function("G","Play","Math","clearTimeout","reactWait","return function(S){"+startBody+"};")(G,Play,fakeMath([.1,.2,.5]),clearTimeout,reactWait);
runFalseAgain(S);
timers.shift().fn();assert.equal(S.phase,"false");
timers.shift().fn();assert.equal(S.phase,"wait");assert.equal(timers[0].ms,630);
timers.shift().fn();assert.equal(S.phase,"go");assert.equal(goCalls,1,"normal false-to-green sequence reaches green once");
S={over:false,idx:0,rounds:5,falseSig:false,phase:"idle",timer:0,ui:ui(),_lifeToken:0};
Play.state=S;
const normal=new Function("G","Play","Math","clearTimeout","reactWait","return function(S){"+startBody+"};")(
G,Play,{random:()=>.5,max:Math.max},clearTimeout,reactWait);
normal(S);assert.equal(timers[0].ms,2600);const stalePlay=timers.shift();
Play.state={};stalePlay.fn();assert.equal(goCalls,1,"callback after leaving game cannot trigger green");
console.log("Reaction: every delayed callback uses lifecycle token; stale false-signal and post-exit callbacks are ignored; normal false-to-green sequence remains intact.");
