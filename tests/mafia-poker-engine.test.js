"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("projects/mafia-poker-club/index.html","utf8");
assert.match(html,/<meta name="viewport"/);
assert.match(html,/виртуальные фишки/);
assert.ok(!html.includes('<script src="engine.js"></script>'),"Poker HTML must not depend on neighboring engine.js");
assert.ok(html.includes("const funded=s.stacks.map((stack,i)=>stack>0?i:-1).filter(i=>i>=0);"),"embedded Poker core must skip eliminated seats when rotating blinds");
assert.ok(html.includes("post(s,sb,10);post(s,bb,20);s.currentBet=s.players[bb].bet;"),"embedded Poker core must set preflop call price to the posted big blind");
assert.ok(html.includes("if(!eligible.length)eligible=live;"),"embedded Poker core must award folded-only side-pot layers");
assert.ok(html.includes("winners.sort((a,b)=>((a.i-(s.dealer+1)+4)%4)-((b.i-(s.dealer+1)+4)%4));"),"embedded Poker core must allocate odd chips clockwise from dealer");
assert.ok(html.includes("root.MafiaPokerCore=api"),"Poker engine is embedded in standalone HTML");
assert.match(html,/function canRaise\(s,i,raiseBy=40\)/,"embedded Poker UI must expose the same legal-raise check as the tested engine");
assert.match(html,/byId\("raise"\)\.disabled=!turn\|\|!P\.canRaise\(game,0,40\)/,"raise control must be disabled outside the human turn or when raising is not legal");
assert.match(html,/human\.raiseLocked&&human\.stack>need/,"a player whose raise rights are closed cannot re-raise all-in");
assert.ok(html.includes("const epoch=gameEpoch;aiTimer=setTimeout(()=>{\nif(epoch!==gameEpoch)return;"),"stale Poker AI callbacks must not act in a newer hand");
assert.ok(html.includes("function newHand(){\ngameEpoch++;if(aiTimer){clearTimeout(aiTimer);aiTimer=0;}busy=false;"),"starting a new Poker hand cancels the previous AI timer");
assert.ok(html.includes("function reset(){gameEpoch++;if(aiTimer){clearTimeout(aiTimer);aiTimer=0;}busy=false;"),"resetting Poker invalidates pending AI callbacks");
assert.ok(html.includes("if(handTimer){clearTimeout(handTimer);handTimer=0;}"),"Poker replaces the previous hand animation timeout before starting another");
assert.ok(html.includes("handTimer=setTimeout(()=>{stage.classList.remove(\\"hand-action\\");handTimer=0;},680);"),"Poker clears only the latest hand animation timeout");
const P=require("../projects/mafia-poker-club/engine.js");
const deck=P.makeDeck();
assert.equal(deck.length,52);
assert.equal(new Set(deck.map(c=>c.id)).size,52);
const C=P.SUITS;
function hand(spec){return spec.map(x=>({r:x[0],s:x[1]}));}
const cases=[
  ["high",hand([[14,C[0]],[11,C[1]],[9,C[2]],[7,C[3]],[3,C[0]]]),0],
  ["pair",hand([[14,C[0]],[14,C[1]],[9,C[2]],[7,C[3]],[3,C[0]]]),1],
  ["two pair",hand([[14,C[0]],[14,C[1]],[9,C[2]],[9,C[3]],[3,C[0]]]),2],
  ["trips",hand([[8,C[0]],[8,C[1]],[8,C[2]],[14,C[3]],[3,C[0]]]),3],
  ["straight",hand([[10,C[0]],[11,C[1]],[12,C[2]],[13,C[3]],[14,C[0]]]),4],
  ["wheel",hand([[14,C[0]],[2,C[1]],[3,C[2]],[4,C[3]],[5,C[0]]]),4],
  ["flush",hand([[2,C[0]],[5,C[0]],[8,C[0]],[11,C[0]],[14,C[0]]]),5],
  ["full",hand([[7,C[0]],[7,C[1]],[7,C[2]],[2,C[0]],[2,C[1]]]),6],
  ["quads",hand([[6,C[0]],[6,C[1]],[6,C[2]],[6,C[3]],[14,C[0]]]),7],
  ["straight flush",hand([[6,C[2]],[7,C[2]],[8,C[2]],[9,C[2]],[10,C[2]]]),8]
];
for(const [name,cards,category] of cases)assert.equal(P.vector5(cards)[0],category,name);
assert.ok(P.compare(P.vector5(hand([[14,C[0]],[14,C[1]],[13,C[2]],[9,C[3]],[2,C[0]]])),P.vector5(hand([[13,C[0]],[13,C[1]],[14,C[2]],[9,C[3]],[2,C[0]]])))>0,"pair kicker ordering");
assert.ok(P.compare(P.vector5(hand([[14,C[0]],[2,C[1]],[3,C[2]],[4,C[3]],[5,C[0]]])),P.vector5(hand([[2,C[0]],[3,C[1]],[4,C[2]],[5,C[3]],[6,C[0]]])))<0,"six-high beats wheel");
const seven=hand([[14,C[0]],[14,C[1]],[14,C[2]],[13,C[0]],[13,C[1]],[2,C[2]],[3,C[3]]]);
assert.equal(P.bestHand(seven).rank[0],6,"best five of seven");
let game=P.create(12345,[500,500,500,500]);assert.equal(P.startHand(game),true);

assert.equal(game.players.reduce((n,p)=>n+p.cards.length,0),8);
assert.equal(game.smallBlind,1,"first hand posts the small blind to the next funded seat");
assert.equal(game.bigBlind,2,"first hand posts the big blind to the second funded seat");

const bustedSeat=P.create(404,[0,500,500,500]);
bustedSeat.dealer=0;
assert.equal(P.startHand(bustedSeat),true);
assert.equal(bustedSeat.dealer,1,"dealer button skips the eliminated seat");
assert.equal(bustedSeat.smallBlind,2,"small blind skips eliminated seats");
assert.equal(bustedSeat.bigBlind,3,"big blind skips eliminated seats");
assert.equal(bustedSeat.players[0].folded,true,"eliminated seat stays out of the hand");
assert.equal(bustedSeat.players[0].bet,0,"eliminated seat must not post a blind");
assert.equal(bustedSeat.current,1,"first preflop action follows the active big blind");

const headsUp=P.create(405,[0,0,500,500]);
headsUp.dealer=1;
assert.equal(P.startHand(headsUp),true);
assert.equal(headsUp.dealer,2,"heads-up button rotates between the two funded seats");
assert.equal(headsUp.smallBlind,2,"heads-up dealer posts the small blind");
assert.equal(headsUp.bigBlind,3,"heads-up opponent posts the big blind");
assert.equal(headsUp.current,2,"heads-up dealer acts first preflop");
assert.equal(headsUp.players[2].bet,10);
assert.equal(headsUp.players[3].bet,20);

// A short big blind sets the preflop call price to the amount actually posted.
const shortBigBlind=P.create(407,[100,100,8,100]);
assert.equal(P.startHand(shortBigBlind),true);
assert.equal(shortBigBlind.bigBlind,2);
assert.equal(shortBigBlind.players[2].bet,8);
assert.equal(shortBigBlind.currentBet,8,"preflop call price must equal the short big blind actually posted");
assert.equal(shortBigBlind.players[3].bet,0);
assert.equal(shortBigBlind.current,3,"action starts immediately after the big blind");
assert.equal(P.act(shortBigBlind,3,"call").ok,true,"players may call the actual short blind amount");

// A short small blind does not reduce a full big blind's call price.
const shortSmallBlind=P.create(408,[100,5,100,100]);
assert.equal(P.startHand(shortSmallBlind),true);
assert.equal(shortSmallBlind.players[1].bet,5);
assert.equal(shortSmallBlind.players[2].bet,20);
assert.equal(shortSmallBlind.currentBet,20,"a short small blind must not lower the full big blind");

const lonePlayer=P.create(406,[0,0,500,0]);
assert.equal(P.startHand(lonePlayer),false,"a hand cannot start with only one funded player");

assert.equal(game.board.length,0);assert.equal(P.pot(game),30);
P.applyAI(game);assert.equal(game.current,0,"AI should stop at human turn");
assert.equal(P.act(game,0,"call").ok,true);
P.applyAI(game);
let guard=0;
while(!game.finished&&guard++<50){
 const i=game.current,p=game.players[i],need=game.currentBet-p.bet;
 const res=P.act(game,i,need?"call":"check");
 assert.equal(res.ok,true,"legal passive action");
 P.applyAI(game);
}
assert.ok(game.finished,"hand should reach showdown");
assert.equal(game.board.length,5);
assert.equal(game.stacks.reduce((a,b)=>a+b,0),2000,"chips conserved");
assert.ok(game.result&&game.result.winners.length>0);
let fold=P.create(7,[500,500,500,500]);P.startHand(fold);
let first=fold.current;assert.equal(P.act(fold,first,"fold").ok,true);
let next=fold.current;assert.equal(P.act(fold,next,"fold").ok,true);
let next2=fold.current;assert.equal(P.act(fold,next2,"fold").ok,true);
assert.ok(fold.finished,"last player wins by folds");
assert.equal(fold.stacks.reduce((a,b)=>a+b,0),2000);

const side={
 players:[
  {name:"You",cards:hand([[14,C[0]],[14,C[1]]]),stack:0,totalBet:100,folded:false},
  {name:"A",cards:hand([[13,C[0]],[13,C[1]]]),stack:0,totalBet:200,folded:false},
  {name:"B",cards:hand([[12,C[0]],[12,C[1]]]),stack:0,totalBet:500,folded:false},
  {name:"C",cards:hand([[11,C[0]],[11,C[1]]]),stack:0,totalBet:500,folded:false}
 ],
 board:hand([[2,C[3]],[3,C[2]],[4,C[1]],[8,C[0]],[9,C[3]]]),stacks:[0,0,0,0],finished:false,result:null
};
P.settleShowdown(side);
assert.deepEqual(side.result.winners,[0,1,2],"each side-pot winner must be reported");
assert.deepEqual(side.players.map(p=>p.stack),[400,300,600,0],"side pots must be distributed by eligible hands");
assert.equal(side.players.reduce((n,p)=>n+p.stack,0),1300,"side-pot chips conserved");

// A short all-in raise increases the call price but does not reopen raising for players who already acted.
const short=P.create(91,[1000,1000,1000,1000]);
const seat=(name,stack,bet,acted)=>({name,stack,bet,totalBet:bet,cards:hand([[14,C[0]],[13,C[1]]]),folded:false,allIn:false,acted,raiseLocked:false});
short.players=[seat("A",900,100,true),seat("B",30,100,false),seat("C",900,100,true),seat("D",900,100,true)];
short.dealer=0;short.current=1;short.currentBet=100;short.minRaise=50;short.street="preflop";short.finished=false;short.board=[];short.deck=deck.slice();
assert.equal(P.act(short,1,"allin").ok,true,"short all-in is a legal raise");
assert.equal(short.currentBet,130);
assert.equal(short.minRaise,50,"a short all-in must not lower the minimum raise");
for(const i of [0,2,3])assert.equal(short.players[i].raiseLocked,true,"players who already acted cannot re-raise");
assert.equal(P.canRaise(short,2,40),false);
assert.equal(P.act(short,2,"raise",100).ok,false,"a raise is rejected while action is not reopened");
assert.equal(P.act(short,2,"allin").ok,false,"all-in above the call amount is also a raise");
assert.equal(P.act(short,2,"call").ok,true,"a locked player may still call");
assert.equal(P.act(short,3,"call").ok,true);
assert.equal(P.act(short,0,"call").ok,true);
assert.equal(short.street,"flop","the betting round completes after all remaining players call");
assert.ok(short.players.every(p=>!p.raiseLocked),"raising rights reset on the next street");
assert.equal(P.canRaise(short,2,40),true,"raising is available again on the next street");


const foldedTop={
 players:[
  {name:"You",cards:hand([[14,C[0]],[14,C[1]]]),stack:0,totalBet:100,folded:false},
  {name:"A",cards:hand([[13,C[0]],[13,C[1]]]),stack:0,totalBet:50,folded:false},
  {name:"B",cards:hand([[12,C[0]],[12,C[1]]]),stack:0,totalBet:200,folded:true},
  {name:"C",cards:hand([[11,C[0]],[11,C[1]]]),stack:0,totalBet:0,folded:true}
 ],
 board:hand([[2,C[3]],[3,C[2]],[4,C[1]],[8,C[0]],[9,C[3]]]),stacks:[0,0,0,0],finished:false,result:null
};
P.settleShowdown(foldedTop);
assert.deepEqual(foldedTop.players.map(p=>p.stack),[350,0,0,0],"folded-only upper side-pot layer must be awarded to best live hand");
assert.equal(foldedTop.players.reduce((n,p)=>n+p.stack,0),350,"no committed chips may disappear when a top layer has only folded contributors");
assert.equal(foldedTop.result.pots.reduce((n,p)=>n+p.amount,0),350,"all side-pot layers must be represented in showdown results");


const oddSplit={
 dealer:0,
 players:[
  {name:"You",cards:hand([[2,C[0]],[3,C[1]]]),stack:0,totalBet:50,folded:false},
  {name:"A",cards:hand([[4,C[0]],[5,C[1]]]),stack:0,totalBet:50,folded:false},
  {name:"B",cards:hand([[6,C[0]],[7,C[1]]]),stack:0,totalBet:1,folded:true},
  {name:"C",cards:hand([[8,C[0]],[9,C[1]]]),stack:0,totalBet:0,folded:true}
 ],
 board:hand([[10,C[0]],[11,C[0]],[12,C[0]],[13,C[0]],[14,C[0]]]),stacks:[0,0,0,0],finished:false,result:null
};
P.settleShowdown(oddSplit);
assert.deepEqual(oddSplit.players.map(p=>p.stack),[50,51,0,0],"odd split-pot chip must go to first tied winner clockwise after the dealer");



const tournament=P.create(607,[140,140,140,140]);
const tournamentTotal=tournament.stacks.reduce((a,b)=>a+b,0);
let tournamentHands=0;
while(tournament.stacks.filter(stack=>stack>0).length>1&&tournamentHands<100){
  assert.equal(P.startHand(tournament),true,"a hand starts while at least two players have chips");
  const fundedSeats=tournament.stacks.map((stack,i)=>stack>0?i:-1).filter(i=>i>=0);
  assert.ok(fundedSeats.includes(tournament.dealer),"dealer must always be a funded player");
  assert.ok(fundedSeats.includes(tournament.smallBlind),"small blind must always be a funded player");
  assert.ok(fundedSeats.includes(tournament.bigBlind),"big blind must always be a funded player");
  assert.ok(!tournament.players.some((player,i)=>player.folded&&player.bet>0),"eliminated seats never post blinds");
  let actions=0;
  while(!tournament.finished&&actions++<200){
    const player=tournament.current;
    const decision=P.aiDecision(tournament,player);
    assert.equal(P.act(tournament,player,decision.kind,decision.raiseBy).ok,true,"automated tournament action must be legal");
  }
  assert.ok(tournament.finished,"every tournament hand must reach a result");
  assert.equal(tournament.stacks.reduce((a,b)=>a+b,0),tournamentTotal,"chip total must remain constant between hands");
  tournamentHands++;
}
assert.ok(tournamentHands<100,"short-stack tournament must terminate rather than stall");
assert.equal(tournament.stacks.filter(stack=>stack>0).length,1,"tournament ends with one funded player");

console.log("Mafia Poker Club: 52-card deck, 10 hand categories, tie-breaks, betting rounds, showdown, fold win and chip conservation verified.");
