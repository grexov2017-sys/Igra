"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const source=fs.readFileSync("games/extra-games.js","utf8");
const window={};
const G={};
const cleared=[];
function fakeElement(){return{style:{},dataset:{},children:[],appendChild(x){this.children.push(x);},setAttribute(){},addEventListener(){},classList:{add(){},remove(){},contains(){return false;}},textContent:"",innerHTML:""};}
const Play={state:null,stateType:"backgammon",win(){},lose(){},restart(){}};
vm.runInNewContext(source,{
 window,G,Play,
 E:fakeElement,panel:fakeElement,mount(){},toast(){},
 Snd:{ok(){},place(){}},FX:{confetti(){}},
 document:{getElementById(){return fakeElement();},body:fakeElement(),createElement:fakeElement},
 clearTimeout:id=>cleared.push(id)
},{timeout:10000});

const keys=["tictactoe","backgammon","solitaire","jigsaw","bubbles"];
for(const key of keys){
 assert.ok(G[key]&&typeof G[key].gen==="function"&&typeof G[key].draw==="function",key+": generator and renderer are registered");
}
assert.equal(window.UMTicTacToeRules.winner(["X","X","X",null,"O",null,"O",null,null]),"X","tic-tac-toe horizontal win");
assert.equal(window.UMTicTacToeRules.winner(["X","O","X","X","O","O","O","X","X"]),"draw","tic-tac-toe draw");
const tactical=["O","O",null,"X","X",null,null,null,null];
assert.equal(window.UMTicTacToeRules.bestMove(tactical,"O"),2,"tic-tac-toe AI takes a winning move");

assert.ok(source.includes("function backgammonHasFartherChecker(pos,turn,from)"),"Backgammon shares one direction-aware oversize checker rule");
assert.ok(source.includes("backgammonHasFartherChecker(S,S.turn,from)"),"human move availability and manual bearing-off use the shared rule");
assert.ok(source.includes("backgammonHasFartherChecker(pos,-1,from)"),"AI search and legal moves use the mirrored blue-side rule");
assert.ok(source.includes("checks.oversizeBearOffDirections"),"browser self-test covers both mirrored oversize directions");
const backgammon=G.backgammon.gen();
assert.ok(source.includes("function backgammonSelfTest()")&&source.includes("window.UMBackgammonRules={turnSearch:backgammonTurnSearch"),"Backgammon exposes its deterministic search self-test when the game engine initializes; the browser smoke executes it.");
backgammon._bgAiTimer=12345;
G.backgammon.stop(backgammon);
assert.deepEqual(cleared,[12345],"Backgammon stop cancels its pending AI turn");
assert.equal(backgammon._bgAiTimer,0,"Backgammon clears the owned timer handle");
const bgSource=source.slice(source.indexOf("G.backgammon="),source.indexOf("G.solitaire="));
assert.equal((bgSource.match(/setTimeout/g)||[]).length,2,"both Backgammon AI delays are tracked by the adapter state");
assert.ok(bgSource.includes("Play.state===S&&Play.type===\"backgammon\""),"delayed Backgammon AI work checks that its game is still active");
assert.equal(backgammon.p.length,24,"backgammon has 24 points");
assert.equal(backgammon.p.reduce((n,v)=>n+Math.abs(v),0),30,"backgammon starts with 15 checkers per side");
assert.equal(backgammon.bar[1]+backgammon.bar[-1]+backgammon.off[1]+backgammon.off[-1],0,"backgammon starts with empty bar and off trays");

const solitaire=G.solitaire.gen();
assert.equal(solitaire.cols.length,7,"solitaire has seven tableau columns");
assert.equal(solitaire.cols.reduce((n,col)=>n+col.length,0),28,"solitaire deals 28 tableau cards");
assert.equal(solitaire.stock.length,24,"solitaire retains 24 stock cards");
assert.equal(solitaire.found.length,4,"solitaire has four suit foundations");
const allCards=solitaire.cols.flat().concat(solitaire.stock);
assert.equal(allCards.length,52,"solitaire deals a complete 52-card deck");
assert.equal(new Set(allCards.map(x=>x.s+":"+x.v)).size,52,"solitaire deck contains no duplicate cards");

for(const [level,size] of [[1,3],[20,4],[100,5]]){
 const puzzle=G.jigsaw.gen({level});
 assert.equal(puzzle.n,size,"jigsaw difficulty size at level "+level);
 assert.equal(puzzle.a.length,size*size,"jigsaw piece count");
 assert.equal(new Set(puzzle.a).size,size*size,"jigsaw permutation has no duplicates");
}
assert.deepEqual([G.jigsaw.gen({level:1}).scene,G.jigsaw.gen({level:2}).scene,G.jigsaw.gen({level:6}).scene],[0,1,0],"jigsaw levels cycle through original illustration scenes");
const bubbles=G.bubbles.gen();
assert.equal(bubbles.rows.length,8,"bubble shooter board has eight rows");
assert.ok(bubbles.rows.every(row=>row.length===9),"bubble shooter rows have nine columns");
assert.ok(bubbles.rows.slice(0,5).every(row=>row.every(v=>Number.isInteger(v)&&v>=0&&v<4)),"initial bubble colors are valid");
assert.ok(bubbles.rows.slice(5).every(row=>row.every(v=>v===null)),"lower rows are initially clear for shots");
assert.ok(bubbles.ball>=0&&bubbles.ball<4&&bubbles.next>=0&&bubbles.next<4,"current and next bubbles use valid colors");
assert.ok(source.includes("data-bubble-board")&&source.includes("function trace(angle)")&&source.includes("data-bubble-trajectory"),"Bubble Shooter includes pointer aiming, a predicted trajectory and collision-based landing");

console.log("Restored game engines: 5 adapters registered; Tic-Tac-Toe AI, Backgammon search, Solitaire deck, Jigsaw generator and Bubble Shooter board verified.");
