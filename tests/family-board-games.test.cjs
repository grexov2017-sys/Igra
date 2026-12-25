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

let order=[];for(let a=0;a<=6;a++)for(let b=a;b<=6;b++)order.push({id:a+"-"+b,a,b});
let domino=g.createDominoState(2,order);
assert.equal(domino.hands[0].length,7);assert.equal(domino.hands[1].length,7);assert.equal(domino.drawPile.length,14);
let doubles=domino.hands.flat().filter(t=>t.a===t.b).sort((a,b)=>b.a-a.a);
let highest=doubles[0]||domino.hands.flat().slice().sort((a,b)=>(b.a+b.b)-(a.a+a.b))[0];
assert.equal(domino.openingTileId,highest.id,"highest double (or highest tile when no double is dealt) opens");
assert.ok(domino.hands[domino.currentPlayer].some(t=>t.id===domino.openingTileId),"opening tile belongs to the starting player");
assert.throws(()=>g.createDominoState(5),/от 2 до 4/);
const dominoFixture={version:1,kind:"domino",playerCount:2,hands:[[{id:"6-6",a:6,b:6}],[{id:"1-6",a:1,b:6}]],drawPile:[],chain:[],currentPlayer:0,openingTileId:"6-6",passes:0,turns:0,outcome:null};
let opened=g.applyDominoOpening(dominoFixture,"6-6",0);
assert.equal(opened.chain.length,1);assert.equal(opened.currentPlayer,1);
const openedForMove={...opened,hands:[[],[{id:"1-6",a:1,b:6}]],currentPlayer:1,outcome:null};
assert.equal(g.dominoLegalMoves(openedForMove).filter(m=>m.tileId==="1-6").length,2,"a matching tile may be placed on either end of a double");
assert.throws(()=>g.applyDominoPlace(openedForMove,"0-0","left",1),/не подходит/);
let placed=g.applyDominoPlace(openedForMove,"1-6","right",1);
assert.equal(placed.chain.at(-1).b,1,"right endpoint orientation exposes the unmatched pip");
assert.equal(placed.hands[1].length,0);
assert.deepEqual(placed.outcome,{type:"win",winner:1,pips:[0,0]});
assert.throws(()=>g.applyDominoPlace(placed,"1-6","right",1),/завершена/);
assert.throws(()=>g.applyDominoPlace(openedForMove,"1-6","middle",1),/Сторона/);
console.log("Family board games: Domino double-six dealing, opening double, legal placement and endpoint orientation: OK");
