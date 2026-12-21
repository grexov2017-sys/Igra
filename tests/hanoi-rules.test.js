"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
const start=html.indexOf("G.hanoi=(function(){",400000);
const end=html.indexOf("/* === 8. БЫКИ И КОРОВЫ",start);
assert.ok(start>=0&&end>start);
const src=html.slice(start+"G.hanoi=".length,end).trim().replace("return api;","api.solve=solve;return api;");
const helperStart=html.indexOf("function hash(s)");
const helperEnd=html.indexOf("function tierOf(",helperStart);
const helpers=html.slice(helperStart,helperEnd);
const clampSrc=html.slice(html.indexOf("function clamp(v"),html.indexOf("function esc(",html.indexOf("function clamp(v")));
const deps=new Function(clampSrc+helpers+"return {clamp,rngOf,seedOf};")();
const calls={wins:0,places:0,clicks:0};
const env={clamp:deps.clamp,rngOf:deps.rngOf,seedOf:deps.seedOf,
 Ledger:{add(){}},live:()=>true,Date,
 Snd:{place(){calls.places++;},click(){calls.clicks++;}},
 vibe(){},bad(){},toast(){},plural(){return "дисков";},fmtTime(){return "0:00";},
 FX:{confetti(){}},Play:{win(){calls.wins++;}},wait(){return 1;},clearTimeout(){}};
const api=new Function("clamp","rngOf","seedOf","Ledger","live","Date","Snd","vibe","bad","toast","plural","fmtTime","FX","Play","wait","clearTimeout","return "+src+";")(
 env.clamp,env.rngOf,env.seedOf,env.Ledger,env.live,env.Date,env.Snd,env.vibe,env.bad,env.toast,env.plural,env.fmtTime,env.FX,env.Play,env.wait,env.clearTimeout);
let checked=0,solverChecks=0;
function clone(rods){return rods.map(r=>r.slice());}
function legalMove(rods,from,to){
 if(from===to||!rods[from].length)return false;
 const d=rods[from][rods[from].length-1],dest=rods[to];
 if(dest.length&&dest[dest.length-1]<d)return false;
 rods[to].push(rods[from].pop());return true;
}
for(let level=1;level<=3000;level++)for(let diff=0;diff<3;diff++){
 const S=api.gen({level,t:(level-1)/2999,diff,variant:"campaign"});
 assert.ok(S.d>=3&&S.d<=7);
 assert.ok(S.target>=0&&S.target<3);
 assert.equal(S.rods.length,3);
 const disks=S.rods.flat();
 assert.equal(disks.length,S.d);
 assert.deepEqual([...disks].sort((a,b)=>a-b),Array.from({length:S.d},(_,i)=>i+1));
 for(const rod of S.rods)for(let i=1;i<rod.length;i++)assert.ok(rod[i-1]>rod[i],"larger disk rests below smaller disk");
 assert.ok(S.min>0,"generated puzzle has a positive solution distance");
 if(level%90===0&&diff===2){
  const solution=api.solve(S);
  assert.ok(solution,"sample generated state must be solvable");
  assert.equal(S.min,solution.length,"stored minimum equals solver path length");
  const final=clone(S.rods);
  for(const [from,to] of solution)assert.ok(legalMove(final,from,to),"solver path must contain only legal moves");
  assert.equal(final[S.target].length,S.d,"solution places all disks on target rod");
  assert.deepEqual(final[S.target],[...Array(S.d)].map((_,i)=>S.d-i));
  solverChecks++;
 }
 checked++;
}
api.draw=()=>{};
const S={d:3,rods:[[3,2,1],[],[]],sel:null,moves:0,target:2,min:7,hist:[],demoT:0,demo:false};
const before=clone(S.rods);
assert.equal(api.move(S,0,1),true);
assert.equal(S.moves,1);assert.deepEqual(S.rods,[[3,2],[1],[]]);
assert.equal(api.move(S,0,1),false,"larger disk cannot be placed on smaller disk");
assert.deepEqual(S.rods,[[3,2],[1],[]],"illegal move leaves rods unchanged");
assert.equal(api.move(S,1,1),false,"same-rod move rejected");
assert.equal(api.move(S,2,0),false,"empty source rejected");
api.undo(S);assert.deepEqual(S.rods,before);assert.equal(S.moves,0);
const W={d:1,rods:[[1],[],[]],sel:null,moves:0,target:2,min:1,hist:[],demoT:0,demo:false};
assert.equal(api.move(W,0,2),true);assert.equal(calls.wins,1,"victory fires after all disks reach target");
console.log("Hanoi: "+checked+" campaign boards verified; "+solverChecks+" independent solver paths legal and reach target; move rejection, undo and victory tested.");
