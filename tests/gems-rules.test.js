"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
const start=html.indexOf("G.gems=(function(){",400000);
const idxStart=html.indexOf("function idx(r,c)",start);
const campStart=html.indexOf("function campCfg(level)",idxStart);
const campEnd=html.indexOf("function goalMet(S)",campStart);
const swapStart=html.indexOf("function trySwap(S,a,b)",campEnd);
const inputStart=html.indexOf("function bindInput(S)",swapStart);
assert.ok(start>=0&&idxStart>start&&campStart>idxStart&&campEnd>campStart&&swapStart>campEnd&&inputStart>swapStart);
const gridHelpers=html.slice(idxStart,campStart);
const cfgHelper=html.slice(campStart,campEnd);
const swapHelper=html.slice(swapStart,inputStart);
const hashStart=html.indexOf("function hash(s)");
const hashEnd=html.indexOf("function tierOf(",hashStart);
const hashHelpers=html.slice(hashStart,hashEnd);
const clampStart=html.indexOf("function clamp(v");
const clampEnd=html.indexOf("function esc(",clampStart);
const deps=new Function(html.slice(clampStart,clampEnd)+hashHelpers+"return {clamp:clamp,rngOf:rngOf,seedOf:seedOf};")();
const core=new Function("N","NT","MAXLV","clamp","rngOf","seedOf",
"return (function(){"+gridHelpers+cfgHelper+"return {idx:idx,newCell:newCell,genBoard:genBoard,findRuns:findRuns,hasMove:hasMove,campCfg:campCfg};})();")(
8,6,3000,deps.clamp,deps.rngOf,deps.seedOf);
let checked=0,goalCounts={score:0,color:0,keys:0,clear:0};
for(let level=1;level<=3000;level++){
 const cfg=core.campCfg(level);
 assert.ok(["score","color","keys","clear"].includes(cfg.goal));
 goalCounts[cfg.goal]++;
 assert.ok(cfg.nt>=4&&cfg.nt<=6);assert.ok(cfg.moves>=12&&cfg.moves<=40);
 assert.ok(cfg.ice>=0&&cfg.ice<=8);assert.ok(cfg.stone>=0&&cfg.stone<=6);
 if(cfg.goal==="score")assert.ok(cfg.target>0);
 if(cfg.goal==="keys")assert.ok(cfg.keys>=1&&cfg.keys<=3&&cfg.stone<=1&&cfg.ice<=2);
 if(cfg.goal==="color")assert.ok(cfg.need>=12&&cfg.ct>=0&&cfg.ct<cfg.nt);
 if(cfg.goal==="clear")assert.ok(cfg.ice+cfg.stone>=2);
 const R=deps.rngOf(deps.seedOf(level,"gemsCampB",3));
 let b=core.genBoard(R,0,{nt:cfg.nt,ice:cfg.ice,st:cfg.stone}),tries=0;
 while(!core.hasMove(b)&&tries++<25)b=core.genBoard(R,0,{nt:cfg.nt,ice:cfg.ice,st:cfg.stone});
 assert.equal(b.length,64);
 assert.equal(core.findRuns(b).length,0,"generated board starts without a match");
 assert.ok(core.hasMove(b),"generated board has at least one legal swap");
 for(const cell of b){
  assert.ok(cell&&typeof cell.ice==="boolean"&&typeof cell.stone==="boolean");
  if(cell.stone)assert.equal(cell.t,-1);else assert.ok(cell.t>=0&&cell.t<cfg.nt);
 }
 checked++;
}
const base=Array.from({length:64},(_,i)=>core.newCell((((i/8)|0)*2+i%8)%6));
base[0].t=0;base[1].t=1;base[2].t=0;base[9].t=0;
assert.equal(core.findRuns(base).length,0);
const before=base.map(x=>x.t);
let S={b:base,state:"IDLE",over:false,moves:10,combo:2};
let timers=[],miss=0,render=0,resolveCalls=0,arm=0;
const Play={state:S},Snd={miss(){miss++;}},env={Play,Snd,wait(ms,fn){timers.push({ms,fn});return timers.length;},renderGems(){render++;},clearHint(){},armHint(){arm++;},resolve(s,b){resolveCalls++;s.state="CHECKING";s.lastSwap=b;},expandSpecials(){},clearSet(){},syncHud(){},fall(){}};
const swap=new Function("N","idx","findRuns","Play","Snd","wait","renderGems","clearHint","armHint","resolve","expandSpecials","clearSet","syncHud","fall",
swapHelper+";return trySwap;")(8,core.idx,core.findRuns,env.Play,env.Snd,env.wait,env.renderGems,env.clearHint,env.armHint,env.resolve,env.expandSpecials,env.clearSet,env.syncHud,env.fall);
swap(S,0,1);assert.equal(S.state,"SWAPPING");assert.equal(timers[0].ms,180);
timers.shift().fn();assert.deepEqual(S.b.map(x=>x.t),before,"invalid swap restores original board");assert.equal(S.state,"IDLE");assert.equal(S.moves,10);assert.equal(miss,1);assert.equal(arm,1);
S={b:base.map(x=>({...x})),state:"IDLE",over:false,moves:10,combo:0};Play.state=S;
swap(S,1,9);assert.equal(S.state,"SWAPPING");timers.shift().fn();
assert.equal(resolveCalls,1,"valid swap resolves matched board");assert.equal(S.moves,9);assert.equal(S.lastSwap,9);
S={b:base.map(x=>({...x})),state:"IDLE",over:false,moves:10,combo:0};S.b[0].ice=true;Play.state=S;
const queued=timers.length;swap(S,0,1);assert.equal(timers.length,queued,"ice blocks the swap before animation");assert.equal(S.state,"IDLE");
/* Hint timers must be cancelled on stop/clear and stale callbacks must not touch a later game. */
assert.match(html,/function armHint\(S\)\{\nclearHint\(S\);/);
assert.match(html,/S\._hintClearT=wait\(1600,function\(\)\{\nS\._hintClearT=0;\nif\(Play\.state!==S\)return;/);
assert.match(html,/function clearHint\(S\)\{\nclearTimeout\(S\._hintT\);S\._hintT=0;\nclearTimeout\(S\._hintClearT\);S\._hintClearT=0;/);
assert.match(html,/stop:function\(S\)\{\nif\(!S\)return;\nclearTimeout\(S\._hintT\);S\._hintT=0;\nclearTimeout\(S\._hintClearT\);S\._hintClearT=0;\nif\(S\._raf\)/);
assert.match(html,/S\._hintClearT=wait\(1800,function\(\)\{S\._hintClearT=0;if\(Play\.state!==S\)return;/);
console.log("Gems: "+checked+" campaign configurations and initial boards verified; all four goal types, legal-swap availability, match detection, invalid-swap rollback and ice lock tested. Goals:",goalCounts);
