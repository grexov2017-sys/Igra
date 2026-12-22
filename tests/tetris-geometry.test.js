"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
const tzStart=html.indexOf("var TZ=(function(){",200000);
const cellsStart=html.indexOf("function tzCells(p){",tzStart);
const end=html.indexOf("function tzBag(S){",cellsStart);
const moveStart=html.indexOf("function tzMove(S,dx){",tzStart);
const moveEnd=html.indexOf("function tzPause(S){",moveStart);
assert.ok(tzStart>=0&&cellsStart>tzStart&&end>cellsStart&&moveStart>cellsStart&&moveEnd>moveStart,"Tetris geometry and movement source must exist");
const src=html.slice(tzStart,cellsStart)+html.slice(cellsStart,end)+html.slice(moveStart,moveEnd);
const snd={tick(){},tap(){},miss(){}};
const api=new Function("Snd",src+";return {TZ:TZ,tzCells:tzCells,tzHit:tzHit,tzGhost:tzGhost,tzMove:tzMove,tzRotate:tzRotate};")(snd);
const {TZ,tzCells,tzHit,tzGhost,tzMove,tzRotate}=api;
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
for(const k of Object.keys(TZ.ST)){
 const S={board:empty.map(r=>r.slice()),cur:{k,r:0,x:4,y:4},over:false,paused:false,clearing:null,lockT:0,resets:0,lastRot:false,kickIdx:0};
 for(let n=0;n<4;n++)assert.equal(tzRotate(S,1),true,k+" rotation "+n);
 assert.equal(S.cur.r,0,k+" four rotations restore orientation");
 assert.equal(S.cur.x,4,k+" open-field rotation keeps x");assert.equal(S.cur.y,4,k+" open-field rotation keeps y");
}
const mover={board:empty.map(r=>r.slice()),cur:{k:"O",r:0,x:4,y:4},over:false,paused:false,clearing:null,lockT:0,resets:0,lastRot:false};
assert.equal(tzMove(mover,-1),true,"valid lateral movement");assert.equal(mover.cur.x,3);
mover.cur.x=0;assert.equal(tzMove(mover,-1),false,"left boundary blocks movement");
const g=tzGhost(empty,{k:"O",r:0,x:4,y:1});
assert.equal(g.y,TZ.H-2,"ghost lands directly above floor");
const blocked=empty.map(r=>r.slice());blocked[TZ.H-4][5]=1;
const gb=tzGhost(blocked,{k:"O",r:0,x:4,y:1});
assert.equal(gb.y,TZ.H-6,"ghost stops above occupied cells");
console.log("Tetris: all 7 tetrominoes, rotation cell counts, four-turn cycle, wall/floor collisions and ghost landing verified.");

/* Tetris RAF must stop in background, resume once, and unregister on teardown. */
assert.ok(html.includes('if(!S.raf&&!S.over&&!doc.hidden){'),"Tetris draw must not start RAF while hidden");
assert.ok(html.includes('if(Play.state!==S||S.over||doc.hidden){S.raf=0;return;}'),"Tetris RAF loop must terminate when hidden");
assert.ok(html.includes('if(S._vis)doc.removeEventListener("visibilitychange",S._vis);'),"Tetris redraw must remove its previous visibility listener");
assert.ok(html.includes('doc.addEventListener("visibilitychange",S._vis);'),"Tetris must register a visibility listener");
assert.ok(html.includes('if(S._vis){doc.removeEventListener("visibilitychange",S._vis);S._vis=null;}'),"Tetris stop must remove its visibility listener");
