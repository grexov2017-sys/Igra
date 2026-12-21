"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
const start=html.indexOf("G.sokoban=(function(){",400000);
const end=html.indexOf("G.schulte={",start);
assert.ok(start>=0&&end>start);
const src=html.slice(start+"G.sokoban=".length,end).trim().replace("return api;","api._test={solve:solve,parse:parse,deadMap:deadMap,solved:solved,reach:reach,wall:wall,bIdx:bIdx};return api;");
const helperStart=html.indexOf("function clamp(v");
const helperEnd=html.indexOf("function esc(",helperStart);
const helpers=html.slice(helperStart,helperEnd);
const hashStart=html.indexOf("function hash(s)");
const hashEnd=html.indexOf("function tierOf(",hashStart);
const hashHelpers=html.slice(hashStart,hashEnd);
const d4Start=html.indexOf("var D4=");
const d4End=html.indexOf(";",d4Start)+1;
const D4=new Function(html.slice(d4Start,d4End)+"return D4;")();
const deps=new Function(helpers+hashHelpers+"return {clamp:clamp,rngOf:rngOf,seedOf:seedOf};")();
const calls={wins:0,places:0};
const env={clamp:deps.clamp,rngOf:deps.rngOf,seedOf:deps.seedOf,D4,Date,
 Ledger:{has(){return false;},add(){}},live:()=>true,
 Snd:{place(){calls.places++;},click(){}},vibe(){},toast(){},
 plural(){return "ходов";},bad(){},FX:{confetti(){}},Play:{win(){calls.wins++;}},
};
const api=new Function("clamp","rngOf","seedOf","D4","Ledger","Date","live","Snd","vibe","toast","plural","bad","FX","Play",
"return "+src+";")(env.clamp,env.rngOf,env.seedOf,env.D4,env.Ledger,env.Date,env.live,env.Snd,env.vibe,env.toast,env.plural,env.bad,env.FX,env.Play);
api.draw=()=>{};
let checked=0;
for(const level of [1,2,80,399,400,900,1399,1400,2000,2500,2999,3000]){
 for(let diff=0;diff<3;diff++){
  const S=api.gen({level,t:(level-1)/2999,diff,variant:"campaign-test"});
  assert.ok(S.rows>=5&&S.rows<=9&&S.cols>=6&&S.cols<=10);
  assert.ok(S.boxes.length>=1&&S.boxes.length<=5);
  assert.equal(S.goals.length,S.boxes.length);
  assert.ok(S.par>=1,"generator records a positive push minimum");
  const boxKeys=new Set(S.boxes.map(b=>b.join(",")));
  assert.equal(boxKeys.size,S.boxes.length,"boxes occupy distinct cells");
  for(const [r,c] of S.boxes)assert.notEqual(S.base[r][c],"#");
  assert.notEqual(S.base[S.pr][S.pc],"#");
  assert.equal(boxKeys.has(S.pr+","+S.pc),false,"player does not overlap a box");
  assert.equal(api._test.solved(S,S.boxes),false,"campaign starts unsolved");
  const solution=api._test.solve(S,9000);
  assert.ok(solution&&solution.n>=1,"sampled campaign state is solvable");
  assert.equal(solution.n,S.par,"stored push minimum matches solver");
  checked++;
 }
}
const S=api._test.parse(["#######","#     #","#@$.  #","#     #","#######"]);
S.moves=0;S.pushes=0;S.hist=[];S.par=1;S._dead=api._test.deadMap(S);
assert.equal(api.move(S,0,1),true,"player pushes box onto goal");
assert.deepEqual(S.boxes,[[2,3]]);
assert.equal(S.pushes,1);assert.equal(S.moves,1);
assert.equal(calls.wins,1,"solving all boxes triggers victory");
api.undo(S);
assert.deepEqual(S.boxes,[[2,2]]);
assert.equal(S.pr,2);assert.equal(S.pc,1);
assert.equal(S.pushes,0);assert.equal(S.moves,0);
const before=S.boxes.map(b=>b.slice());
assert.equal(api.move(S,0,-1),false,"wall blocks player");
assert.deepEqual(S.boxes,before);
console.log("Sokoban: "+checked+" campaign states verified; solver push minima, box/player placement, push-to-goal, wall collision, undo and victory tested.");
