"use strict";
const assert=require("node:assert/strict");
const g=require("../games/family-board-games.js");
let r=g.reversiInitial();
assert.equal(r.board.length,8);
assert.deepEqual(g.reversiLegalMoves(r),[[2,4],[3,5],[4,2],[5,3]]);
assert.throws(()=>g.applyReversiMove(r,0,0,1),/Недопустимый ход/);
assert.throws(()=>g.applyReversiMove(r,2,4,2),/другого игрока/);
r=g.applyReversiMove(r,2,4,1);
assert.equal(r.board[3][4],1,"captured disc flips to the moving player");
assert.deepEqual(g.reversiScore(r),{1:4,2:1});
assert.equal(r.currentPlayer,2);
assert.equal(g.reversiLegalMoves(r,2).length,3,"the next player has legal replies");
assert.throws(()=>g.applyReversiMove(r,2,4,2),/Недопустимый ход/);
let m=g.gomokuInitial();
assert.equal(m.size,15);
for(let c=3;c<7;c++){m=g.applyGomokuMove(m,7,c,1);m=g.applyGomokuMove(m,8,c,2);}
m=g.applyGomokuMove(m,7,7,1);
assert.deepEqual(m.outcome,{type:"win",winner:1});
assert.throws(()=>g.applyGomokuMove(m,0,0,2),/завершена/);
assert.throws(()=>g.applyGomokuMove(m,0,0,2),/завершена/);
let d=g.gomokuInitial(9);
for(let c=0;c<4;c++){d=g.applyGomokuMove(d,0,c,1);d=g.applyGomokuMove(d,1,c,2);}
d=g.applyGomokuMove(d,0,4,1);
assert.deepEqual(d.outcome,{type:"win",winner:1});
let v=g.gomokuInitial(9);
for(let r0=2;r0<6;r0++){v=g.applyGomokuMove(v,r0,0,1);v=g.applyGomokuMove(v,r0,1,2);}
v=g.applyGomokuMove(v,6,0,1);
assert.deepEqual(v.outcome,{type:"win",winner:1},"Gomoku vertical five is detected");
let x=g.gomokuInitial(9);
for(let i=0;i<4;i++){x=g.applyGomokuMove(x,i,i,1);x=g.applyGomokuMove(x,i,8-i,2);}
x=g.applyGomokuMove(x,4,4,1);
assert.deepEqual(x.outcome,{type:"win",winner:1},"Gomoku diagonal five is detected");
console.log("Family board games: Reversi legal moves/captures and Gomoku horizontal/vertical/diagonal wins: OK");
