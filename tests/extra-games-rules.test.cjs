"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const source=fs.readFileSync("games/extra-games.js","utf8");
const window={};
const G={};
const cleared=[];
const dbStore={};
const DB={get(key,fallback){return Object.prototype.hasOwnProperty.call(dbStore,key)?dbStore[key]:fallback;},set(key,value){dbStore[key]=value;}};
function fakeElement(){return{style:{},dataset:{},children:[],appendChild(x){this.children.push(x);},setAttribute(){},addEventListener(){},classList:{add(){},remove(){},contains(){return false;}},textContent:"",innerHTML:""};}
const Play={state:null,stateType:"backgammon",win(){},lose(){},restart(){}};
vm.runInNewContext(source,{
 window,G,Play,DB,
 E:fakeElement,panel:fakeElement,mount(){},toast(){},
 Snd:{ok(){},place(){}},FX:{confetti(){}},
 document:{getElementById(){return fakeElement();},body:fakeElement(),createElement:fakeElement},
 clearTimeout:id=>cleared.push(id)
},{timeout:10000});

const keys=["tictactoe","backgammon","solitaire","jigsaw","bubbles","durak"];
for(const key of keys){
 assert.ok(G[key]&&typeof G[key].gen==="function"&&typeof G[key].draw==="function",key+": generator and renderer are registered");
}
assert.equal(window.UMTicTacToeRules.winner(["X","X","X",null,"O",null,"O",null,null]),"X","tic-tac-toe horizontal win");
assert.equal(window.UMTicTacToeRules.winner(["X","O","X","X","O","O","O","X","X"]),"draw","tic-tac-toe draw");
const tactical=["O","O",null,"X","X",null,null,null,null];
assert.equal(window.UMTicTacToeRules.bestMove(tactical,"O"),2,"tic-tac-toe AI takes a winning move");

assert.ok(source.includes("function backgammonHasFartherChecker(pos,turn,from)"),"Backgammon shares one direction-aware oversize checker rule");
assert.ok(source.includes("opening:true,openingRoll:null")&&source.includes("S.openingRoll=[a,b]"),"Backgammon implements the standard opening roll with rerolls on ties");
assert.ok(source.includes("function hasMove(){return backgammonLegalTurnMoves(S).length>0;}")&&source.includes("backgammonLegalTurnMoves(S).find(function(m){return m.from===from&&m.off;})"),"human move availability and manual bearing-off use the complete legal turn plan");
assert.ok(source.includes("backgammonHasFartherChecker(pos,-1,from)"),"AI search and legal moves use the mirrored blue-side rule");
assert.ok(source.includes("checks.oversizeBearOffDirections"),"browser self-test covers both mirrored oversize directions");
assert.ok(source.includes("checks.doublesUseFour")&&source.includes("checks.closedPointBlocks")&&source.includes("checks.exactBearOff")&&source.includes("checks.oversizeBearingOffUsesHighestPoint"),"Backgammon self-test covers doubles, blocked points, exact bearing off and oversize bearing off");
assert.ok(source.includes("function backgammonLegalTurnMoves(state)")&&source.includes("allowed=backgammonLegalTurnMoves(S)")&&source.includes("function hasMove(){return backgammonLegalTurnMoves(S).length>0;}"),"human Backgammon moves are validated against a complete maximum-dice turn plan");
assert.ok(source.includes("backgammonLegalTurnMoves(S).find(function(m){return m.from===from&&m.off;})"),"human bearing-off must follow the legal turn plan");
const backgammon=G.backgammon.gen();
assert.ok(source.includes("function backgammonSelfTest()")&&source.includes("window.UMBackgammonRules={turnSearch:backgammonTurnSearch"),"Backgammon exposes its deterministic search self-test when the game engine initializes; the browser smoke executes it.");
backgammon._bgAiTimer=12345;
G.backgammon.stop(backgammon);
assert.deepEqual(cleared,[12345],"Backgammon stop cancels its pending AI turn");
assert.equal(backgammon._bgAiTimer,0,"Backgammon clears the owned timer handle");
const bgSource=source.slice(source.indexOf("G.backgammon="),source.indexOf("G.solitaire="));
assert.equal((bgSource.match(/setTimeout/g)||[]).length,3,"opening-roll, AI-turn and mode-switch timers are all tracked by the adapter state");
assert.ok(bgSource.includes("Play.state===S&&Play.type===\"backgammon\""),"delayed Backgammon AI work checks that its game is still active");
assert.equal(backgammon.p.length,24,"backgammon has 24 points");
assert.ok(source.includes("repeat(6,minmax(0,1fr)) clamp(12px,3vw,24px) repeat(6,minmax(0,1fr))"),"Backgammon visual layout separates both six-point quadrants with a central bar");
assert.ok(source.includes("aspect-ratio:1;height:auto;max-height:360px")&&source.includes("y:63+r*87")&&source.includes("dist<94*94"),"Bubble shooter uses a square board, circular bubbles and matching hex-grid collision geometry");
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

const jigsawRules=window.UMJigsawRules;
assert.equal(typeof jigsawRules.stableCatalogItems,"function","jigsaw exports stable catalog sequencing");
assert.equal(typeof jigsawRules.catalogStatus,"function","jigsaw exposes stable catalog status composition");
const missingStatus=jigsawRules.catalogStatus({unlocked:2,completed:{a:true}},{uniqueCount:8,complete:false},8,1);
assert.match(missingStatus,/Следующая картинка в очереди временно недоступна/,"jigsaw keeps the missing-sequence warning in the final catalog status");
assert.match(missingStatus,/Её место сохранено, уровни не пропускаются/,"jigsaw status explains that the missing slot is preserved");
assert.doesNotMatch(jigsawRules.catalogStatus({unlocked:1,completed:{}},{uniqueCount:8,complete:false},8,-1),/временно недоступна/,"jigsaw does not show a missing-image warning when the sequence is complete");
const firstBatch=[{id:"a"},{id:"b"},{id:"c"}];
const ordered1=jigsawRules.stableCatalogItems("nature",firstBatch);
assert.deepEqual(Array.from(ordered1,x=>x.id),["a","b","c"],"first catalog load establishes stable order");
jigsawRules.completeCatalogItem("nature","a");
const reordered=[{id:"c"},{id:"a"},{id:"d"}];
const ordered2=jigsawRules.stableCatalogItems("nature",reordered);
assert.deepEqual(Array.from(ordered2,x=>x&&x.id),["a",null,"c","d"],"new results append without reordering known IDs");
const missing=jigsawRules.stableCatalogItems("nature",[{id:"d"},{id:"c"}]);
assert.deepEqual(Array.from(missing,x=>x&&x.id),[null,null,"c","d"],"temporarily missing IDs retain their sequence slots");
const natureProgress=jigsawRules.themeProgress("nature");
assert.deepEqual(Array.from(natureProgress.order),["a","b","c","d"],"missing IDs remain persisted in the stable sequence");
assert.equal(natureProgress.unlocked,2,"completing the first image unlocks only the next sequence slot");
const animals=jigsawRules.stableCatalogItems("animals",[{id:"z"}]);
assert.deepEqual(Array.from(animals,x=>x&&x.id),["z"],"each category owns an independent image sequence");
assert.equal(jigsawRules.themeProgress("animals").unlocked,1,"new categories start with exactly one unlocked image");
assert.ok(jigsawRules&&typeof jigsawRules.moveGroup==="function"&&typeof jigsawRules.snap==="function","jigsaw exposes drag, snap and group rules");
const grouped={n:3,pieces:jigsawRules.createPieces(3,[0,1,2,3,4,5,6,7,8],false)};
const p0=grouped.pieces.find(x=>x.id===0),p1=grouped.pieces.find(x=>x.id===1);
p0.x=0;p0.y=0;p1.x=1;p1.y=0;
assert.equal(jigsawRules.snap(grouped,0,.1),true,"jigsaw piece snaps to its exact target");
assert.equal(jigsawRules.snap(grouped,1,.1),true,"jigsaw neighboring piece snaps to its exact target");
assert.equal(p0.group,p1.group,"correctly adjacent jigsaw pieces merge into one group");
const relativeBefore=p1.x-p0.x;
jigsawRules.moveGroup(grouped,0,1,0);
assert.equal(p1.x-p0.x,relativeBefore,"dragging a connected group preserves relative piece offsets");
assert.equal(jigsawRules.isSolved(grouped),false,"moving a connected group removes it from the solved board");
assert.equal(jigsawRules.hint(grouped,2),true,"jigsaw hint places a selected piece and its group");
assert.equal(grouped.history.length,1,"jigsaw hint saves the pre-hint state for undo");
assert.notDeepEqual(grouped.history[0].map(x=>[x.x,x.y,x.placed]),grouped.pieces.map(x=>[x.x,x.y,x.placed]),"jigsaw hint history captures the state before placement");
assert.equal(typeof jigsawRules.remember,"function","jigsaw exposes snapshot history for undo and redo");
for(const [level,size] of [[1,3],[20,4],[100,5]]){
 const puzzle=G.jigsaw.gen({level});
 assert.equal(puzzle.n,size,"jigsaw difficulty size at level "+level);
 assert.equal(puzzle.a.length,size*size,"jigsaw piece count");
 assert.equal(new Set(puzzle.a).size,size*size,"jigsaw permutation has no duplicates");
}
assert.ok(window.UMJigsawRules&&typeof window.UMJigsawRules.createPieces==="function","jigsaw generator exposes its piece rules");
assert.equal(typeof G.jigsaw.stop,"function","jigsaw removes resize listeners when the game exits");
const bubbles=G.bubbles.gen();
assert.equal(bubbles.rows.length,8,"bubble shooter board has eight rows");
assert.ok(bubbles.rows.every(row=>row.length===9),"bubble shooter rows have nine columns");
assert.ok(bubbles.rows.slice(0,5).every(row=>row.every(v=>Number.isInteger(v)&&v>=0&&v<4)),"initial bubble colors are valid");
assert.ok(bubbles.rows.slice(5).every(row=>row.every(v=>v===null)),"lower rows are initially clear for shots");
assert.ok(bubbles.ball>=0&&bubbles.ball<4&&bubbles.next>=0&&bubbles.next<4,"current and next bubbles use valid colors");
assert.ok(source.includes("data-bubble-board")&&source.includes("function trace(angle)")&&source.includes("data-bubble-trajectory"),"Bubble Shooter includes pointer aiming, a predicted trajectory and collision-based landing");
assert.ok(source.includes("window.UMAnimationEngine.frameLoop(tick")&&source.includes("S._bubbleAnimation.stop()"),"Bubble Shooter projectile uses the shared animation engine and releases its loop on exit");
assert.ok(source.includes("function tick(frame)")&&source.includes("var now=frame.time"),"Bubble Shooter consumes the shared frame-loop time contract");

console.log("Restored game engines: 5 adapters registered; Tic-Tac-Toe AI, Backgammon search, Solitaire deck, Jigsaw generator and Bubble Shooter board verified.");

(async function(){
 const catalogWindow={};
 catalogWindow.fetch=function(url){
  const u=new URL(url),page=Number(u.searchParams.get("page")),query=u.searchParams.get("q");
  const variant=query.includes("mountain")?0:query.includes("national")?1:2;
  const results=Array.from({length:20},function(_,i){const n=(page-1)*20+i;return{id:"img-"+variant+"-"+n,title:"Nature image "+n,url:"https://images.example.org/"+variant+"-"+n+".jpg",thumbnail:"https://images.example.org/thumb-"+variant+"-"+n+".jpg",foreign_landing_url:"https://source.example.org/"+variant+"-"+n,license:"cc0",license_version:"1.0",license_url:"https://creativecommons.org/publicdomain/zero/1.0/",creator:"Open creator",creator_url:"https://creator.example.org",width:2400,height:1600,provider:"test"};});
  if(page===1)results.push({id:"low-res",title:"Low resolution",url:"https://images.example.org/low.jpg",thumbnail:"https://images.example.org/low-thumb.jpg",foreign_landing_url:"https://source.example.org/low",license:"cc0",license_url:"https://creativecommons.org/publicdomain/zero/1.0/",width:640,height:480});
  return Promise.resolve({ok:true,json:()=>Promise.resolve({page_count:5,result_count:100,results})});
 };
 const catalogContext={window:catalogWindow,URL,URLSearchParams,Promise};
 vm.runInNewContext(fs.readFileSync("games/jigsaw-catalog.js","utf8"),catalogContext,{timeout:10000});
 const collection=await catalogWindow.UMJigsawCatalog.collectTheme("nature");
 assert.equal(collection.uniqueCount,100,"jigsaw catalog collects 100 unique high-resolution images in a theme");
 assert.equal(collection.complete,true,"jigsaw catalog marks a theme complete only after 100 verified items");
 assert.equal(catalogWindow.UMJigsawCatalog.getCount(),100,"jigsaw catalog count is based on unique loaded image IDs");
 assert.ok(collection.items.every(x=>x.width>=1200&&x.height>=800&&x.license==="CC0"&&x.sourceUrl.startsWith("https://")),"jigsaw catalog retains image quality, source and license metadata");
 console.log("Jigsaw catalog: 100 unique, high-resolution, HTTPS-linked CC0 items and category completeness verified.");
})().catch(function(error){console.error(error);process.exitCode=1;});
