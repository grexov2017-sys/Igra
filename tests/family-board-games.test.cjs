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

let sl=g.snakesInitial(4);
assert.equal(sl.positions.length,4);
assert.throws(()=>g.snakesInitial(1),/от 2 до 4/);
assert.throws(()=>g.applySnakesRoll(sl,0),/от 1 до 6/);
sl=g.applySnakesRoll(sl,2);assert.equal(sl.positions[0],38,"square 2 climbs the standard ladder to 38");assert.equal(sl.currentPlayer,1);
sl=g.applySnakesRoll(sl,6);assert.equal(sl.positions[1],6,"square 16 slides down the standard snake to 6");
let bounce=g.snakesInitial(2);bounce.positions[0]=98;bounce=g.applySnakesRoll(bounce,3);assert.equal(bounce.positions[0],98,"overshooting 100 leaves the token in place");
let win=g.snakesInitial(2);win.positions[0]=99;win=g.applySnakesRoll(win,1);assert.deepEqual(win.outcome,{type:"win",winner:0});assert.throws(()=>g.applySnakesRoll(win,1),/завершена/);
console.log("Family board games: Reversi, Gomoku and Snakes and Ladders rules: OK");

let deck=g.createDominoState(2).hands;
let order=[];for(let a=0;a<=6;a++)for(let b=a;b<=6;b++)order.push({id:a+"-"+b,a,b});
order=[order.find(t=>t.id==="6-6"),order.find(t=>t.id==="1-6"),...order.filter(t=>t.id!=="6-6"&&t.id!=="1-6")];
let domino=g.createDominoState(2,order);
assert.equal(domino.hands[0].length,7);assert.equal(domino.hands[1].length,7);assert.equal(domino.drawPile.length,14);
assert.equal(domino.openingTileId,"6-6","highest double opens");
assert.throws(()=>g.createDominoState(5),/от 2 до 4/);
assert.throws(()=>g.applyDominoOpening(domino,"0-0",domino.currentPlayer),/старший дубль/);
domino=g.applyDominoOpening(domino,"6-6",domino.currentPlayer);
assert.equal(domino.chain.length,1);assert.equal(domino.chain[0].a,6);assert.equal(domino.currentPlayer,1);
assert.deepEqual(g.dominoLegalMoves(domino).map(m=>m.tileId),["1-6"]);
assert.throws(()=>g.applyDominoPlace(domino,"0-0","left",1),/не подходит/);
domino=g.applyDominoPlace(domino,"1-6","right",1);
assert.equal(domino.chain.at(-1).b,1,"right endpoint orientation exposes the unmatched pip");
assert.equal(domino.hands[1].length,6);
assert.throws(()=>g.applyDominoPlace(domino,"1-6","right",1),/другого игрока/);
console.log("Family board games: Domino double-six dealing, opening double, legal placement and endpoint orientation: OK");
