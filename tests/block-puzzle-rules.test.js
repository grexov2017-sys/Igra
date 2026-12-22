"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
const shapeStart=html.indexOf("var BP_SHAPES=");
const shapeEnd=html.indexOf("})();",shapeStart)+5;
const pieceStart=html.indexOf("function bpPiece(S)",shapeEnd);
const chestStart=html.indexOf("function bpChest(S)",pieceStart);
const blockStart=html.indexOf("G.block={",chestStart);
const genStart=html.indexOf("gen:function(c){",blockStart);
const drawStart=html.indexOf("draw:function(S){",genStart);
const placeStart=html.indexOf("function bpPlace(S,ti,r,c)",chestStart);
const rotateStart=html.indexOf("function bpRotate(S)",placeStart);
assert.ok(shapeStart>=0&&shapeEnd>shapeStart&&pieceStart>shapeEnd&&chestStart>pieceStart&&placeStart>chestStart&&rotateStart>placeStart&&blockStart>rotateStart&&genStart>blockStart&&drawStart>genStart);
const shapes=html.slice(shapeStart,shapeEnd);
const helpers=html.slice(pieceStart,chestStart);
const genBody=html.slice(genStart+"gen:function(c){".length,drawStart).trim().replace(/,\s*$/,"").replace(/\}\s*$/,"");
const place=html.slice(placeStart,rotateStart);
const hashStart=html.indexOf("function hash(s)");
const hashEnd=html.indexOf("function tierOf(",hashStart);
const hashHelpers=html.slice(hashStart,hashEnd);
const clampStart=html.indexOf("function clamp(v");
const clampEnd=html.indexOf("function esc(",clampStart);
const clampSrc=html.slice(clampStart,clampEnd);
const deps=new Function(clampSrc+hashHelpers+"return {clamp:clamp,rngOf:rngOf,seedOf:seedOf};")();
const BP_SHAPES=new Function(shapes+"return BP_SHAPES;")();
const core=new Function("BP_SHAPES","clamp","rngOf","seedOf","return (function(){"+helpers+"return {bpPiece:bpPiece,bpRefill:bpRefill,bpFits:bpFits,bpAny:bpAny,bpClears:bpClears};})();")(
BP_SHAPES,deps.clamp,deps.rngOf,deps.seedOf);
const store={};
const DB={get(k,d){return store[k]||d;},set(k,v){store[k]=v;}};
const ledger={add(){}};
const gen=new Function("DB","Ledger","bpRefill","rngOf","seedOf","clamp","return function(c){"+genBody+"};")(
DB,ledger,core.bpRefill,deps.rngOf,deps.seedOf,deps.clamp);
let boards=0;
for(let level=1;level<=3000;level++)for(let diff=0;diff<3;diff++){
 const S=gen({level,t:(level-1)/2999,diff,variant:0});
 assert.equal(S.g.length,100);assert.ok(S.g.every(x=>x===0),"board starts empty");
 assert.equal(S.tray.length,3);
 for(const p of S.tray){
  assert.equal(p.used,false);assert.ok(p.c>=1&&p.c<=6);
  assert.ok(p.m.length>=1&&p.m.length<=5);
  assert.ok(p.m[0].length>=1&&p.m[0].length<=5);
  assert.ok(p.m.every(row=>row.length===p.m[0].length));
  assert.ok(p.m.flat().every(v=>v===0||v===1));
  assert.ok(p.m.flat().some(v=>v===1));
 }
 assert.equal(S.goal,2000+diff*1000);boards++;
}
const empty=new Array(100).fill(0);
assert.equal(core.bpFits(empty,[[1,1],[1,0]],0,0),true);
assert.equal(core.bpFits(empty,[[1]],-1,0),false);
assert.equal(core.bpFits(empty,[[1]],0,-1),false);
assert.equal(core.bpFits(empty,[[1,1]],9,9),false);
const occupied=empty.slice();occupied[0]=4;
assert.equal(core.bpFits(occupied,[[1]],0,0),false,"overlap rejected");
assert.equal(core.bpAny(occupied,[[1]]),true);
const blocked=new Array(100).fill(1);
assert.equal(core.bpAny(blocked,[[1]]),false,"no fitting placement detected");
const rowGrid=new Array(100).fill(0);for(let c=0;c<9;c++)rowGrid[20+c]=1;
const bothGrid=new Array(100).fill(0);for(let c=0;c<10;c++)bothGrid[40+c]=1;for(let r=0;r<10;r++)bothGrid[r*10+7]=1;
bothGrid[47]=0;
assert.deepEqual(core.bpClears(rowGrid),{rows:[],cols:[]},"row clears only after the final empty cell is filled");
assert.deepEqual(core.bpClears(bothGrid),{rows:[],cols:[]},"cross clears only after the missing intersection is filled");
let scheduled=[],draws=0,after=0,placeSounds=0;
const G={block:{draw(){draws++;}}},Play={state:null};
const Snd={place(){placeSounds++;},line(){},merge(){}};
const env={G,Play,Snd,vibe(){},wait(ms,fn){scheduled.push({ms,fn});},FX:{burst(){}},E(){return {parentNode:null};},toast(){},plural(){return "линий";},fmtTime(){return "0:00";},Date};
const bpPlace=new Function("bpFits","bpClears","bpAfter","G","Play","Snd","vibe","wait","FX","E","toast","plural","fmtTime","Date",
helpers+place+";return bpPlace;")(
core.bpFits,core.bpClears,()=>{after++;},env.G,env.Play,env.Snd,env.vibe,env.wait,env.FX,env.E,env.toast,env.plural,env.fmtTime,env.Date);
function game(grid,piece){return {g:grid.slice(),tray:[{m:piece,c:2,used:false}],score:0,best:0,busy:false,over:false,combo:0,maxCombo:0,multi:0,lines:0,_boom:null,sel:0,_hint:null,ui:{grid:{},wrap:null}};}
let S=game(empty,[[1]]);Play.state=S;
assert.equal(bpPlace(S,0,0,0),true);assert.equal(S.g[0],2);assert.equal(S.score,2);assert.equal(S.tray[0].used,true);assert.equal(after,1);
const before=S.g.slice();assert.equal(bpPlace(S,0,0,0),false,"used piece cannot be placed again");assert.deepEqual(S.g,before);
S=game(rowGrid,[[1]]);Play.state=S;
assert.equal(bpPlace(S,0,2,9),true);assert.equal(S.busy,true);assert.equal(S.lines,1);assert.equal(S.combo,1);assert.equal(S.score,2);assert.equal(scheduled.length,1);assert.equal(scheduled[0].ms,270);
assert.equal(bpPlace(S,0,0,0),false,"placement locked during line-clear animation");
scheduled.shift().fn();assert.equal(S.busy,false);assert.equal(S.g.slice(20,30).every(v=>v===0),true);assert.equal(S.score,102);assert.equal(after,2);
S=game(bothGrid,[[1]]);Play.state=S;
assert.equal(bpPlace(S,0,4,7),true);assert.equal(S.lines,2);assert.equal(S.multi,2);scheduled.shift().fn();
assert.equal(S.g[47],0);assert.equal(S.g[40+7],0);assert.equal(S.score,402);
console.log("Block Puzzle: "+boards+" campaign boards verified; 3-piece trays, shape validity, placement bounds/overlap, no-fit detection, row/column and cross clears, scoring and animation input lock verified.");
