"use strict";
const assert=require("node:assert/strict");
const game=require("../games/family-games.js");
let s=game.createConnectFourState();
assert.equal(s.board.length,6);
assert.deepEqual(game.getLegalMoves(s),[0,1,2,3,4,5,6]);
assert.throws(()=>game.applyConnectFourMove(s,7,1),/Недопустимый столбец/);
assert.throws(()=>game.applyConnectFourMove(s,0,2),/другого игрока/);
for(const [col,player] of [[0,1],[0,2],[1,1],[1,2],[2,1],[2,2],[3,1]])s=game.applyConnectFourMove(s,col,player);
assert.deepEqual(s.outcome,{type:"win",winner:1});
assert.deepEqual(game.getLegalMoves(s),[]);
assert.throws(()=>game.applyConnectFourMove(s,4,2),/завершена/);
let v=game.createConnectFourState();
for(let i=0;i<3;i++){v=game.applyConnectFourMove(v,0,1);v=game.applyConnectFourMove(v,1,2);}
v=game.applyConnectFourMove(v,0,1);
assert.deepEqual(v.outcome,{type:"win",winner:1});
console.log("Connect Four rules: legal drops, turn order, horizontal/vertical wins and terminal-state lock: OK");
