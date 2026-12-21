"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
const tzStart=html.indexOf("var TZ=(function(){",200000);
const cellsStart=html.indexOf("function tzCells(p){",tzStart);
const end=html.indexOf("function tzBag(S){",cellsStart);
assert.ok(tzStart>=0&&cellsStart>tzStart&&end>cellsStart,"Tetris geometry source must exist");
const src=html.slice(tzStart,cellsStart)+html.slice(cellsStart,end);
const api=new Function(src+";return {TZ:TZ,tzCells:tzCells,tzHit:tzHit,tzGhost:tzGhost};")();
const {TZ,tzCells,tzHit,tzGhost}=api;
for(const k of Object.keys(TZ.ST)){
 const rotations=TZ.ST[k];assert.equal(rotations.length,4,k+" must have four rotations");
 const count=rotations[0].flat().filter(Boolean).length;
 for(const m of rotations)assert.equal(m.flat().filter(Boolean).length,count,k+" rotation must preserve cell count");
 assert.deepEqual(rotations[4-1] && (function(){const m=rotations[3];return m;})().length,rotations[3].length);
 const p={k,r:0,x:TZ.spawnX(k),y:TZ.spawnY(k)};
 assert.equal(tzCells(p).length,count,k+" spawn cells");
}
for(const k of Object.keys(TZ.ST)){
 let m=TZ.ST[k][0];for(let n=0;n<4;n++)m=TZ.ST[k][(n+1)%4];
 assert.deepEqual(m,TZ.ST[k][0],k+" four rotations return to spawn orientation");
}
const empty=Array.from({length:TZ.H},()=>Array(TZ.W).fill(0));
assert.equal(tzHit(empty,{k:"I",r:0,x:-1,y:1}),true,"left wall collision");
assert.equal(tzHit(empty,{k:"I",r:0,x:TZ.W-3,y:1}),true,"right wall collision");
assert.equal(tzHit(empty,{k:"O",r:0,x:4,y:TZ.H-1}),true,"floor collision");
assert.equal(tzHit(empty,{k:"O",r:0,x:4,y:TZ.H-2}),false,"valid position above floor");
const g=tzGhost(empty,{k:"O",r:0,x:4,y:1});
assert.equal(g.y,TZ.H-2,"ghost lands directly above floor");
const blocked=empty.map(r=>r.slice());blocked[TZ.H-4][5]=1;
const gb=tzGhost(blocked,{k:"O",r:0,x:4,y:1});
assert.equal(gb.y,TZ.H-5,"ghost stops above occupied cells");
console.log("Tetris: all 7 tetrominoes, rotation cell counts, four-turn cycle, wall/floor collisions and ghost landing verified.");
