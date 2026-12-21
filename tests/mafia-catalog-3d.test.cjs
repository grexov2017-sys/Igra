"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const shell=fs.readFileSync("portal/portal-shell.js","utf8");
const durak=fs.readFileSync("projects/mafia-durak-society/index.html","utf8");
const poker=fs.readFileSync("projects/mafia-poker-club/index.html","utf8");
const webglRenderer=fs.readFileSync("projects/mafia-shared/webgl-renderer.js","utf8");
assert.match(webglRenderer,/getContext\("webgl"/,"shared Mafia renderer must attempt a WebGL context");
assert.match(webglRenderer,/data-renderer.*fallback|data-renderer","fallback/,"renderer must expose its CSS fallback state");
assert.match(webglRenderer,/webglcontextlost/,"renderer must handle WebGL context loss");
assert.match(webglRenderer,/visibilitychange/,"renderer must pause while the document is hidden");
assert.match(webglRenderer,/pagehide/,"renderer must dispose on iframe/page teardown");
assert.match(webglRenderer,/ResizeObserver/,"renderer must resize with its table container");
assert.match(webglRenderer,/cancelAnimationFrame/,"renderer must cancel its animation frame when paused");
assert.match(webglRenderer,/prefers-reduced-motion/,"renderer must respect reduced-motion preferences");
assert.match(shell,/Poker · клубы/,"portal shop exposes a dedicated Poker club category");
assert.match(shell,/Дурак · клубы/,"portal shop exposes a dedicated Durak club category");
for(const key of ["pokerRoom","pokerTable","pokerBack","durakRoom","durakTable","durakBack"])assert.ok(shell.includes(key),"dedicated Mafia cosmetic catalog: "+key);
assert.match(shell,/list\[0\]\.id===id&&!MAFIA_COSMETICS\[kind\]/,"premium Mafia catalogs must not grant the first item for free");
assert.match(shell,/list\.length&&!MAFIA_COSMETICS\[kind\]\?list\[0\]\.id/,"premium Mafia catalogs must not auto-equip an unpurchased item");
for(const id of ["poker_room_skyline","poker_table_gold","poker_back_royal","durak_room_rooftop","durak_table_midnight","durak_back_legend"])assert.ok(shell.includes(id),"premium Mafia cosmetic: "+id);
assert.match(shell,/--um-club-bg/,"equipped club interiors are applied to the isolated Mafia game");
assert.match(poker,/background:var\(--um-club-bg/,"Poker supports equipped club interiors");
assert.match(poker,/var\(--um-table-bg,linear-gradient\(135deg,#0b4838/,"Poker felt uses the equipped table surface");
assert.match(poker,/\.card\.back\{background:var\(--um-card-back/,"Poker card backs use the equipped deck design");
assert.match(durak,/background:var\(--um-club-bg/,"Durak supports equipped club interiors");
assert.match(durak,/var\(--um-table-bg,linear-gradient\(135deg,#0b4638/,"Durak playing field uses the equipped table surface");
assert.match(durak,/\.deck\{[^}]*background:var\(--um-card-back/,"Durak deck uses the equipped card back");
assert.match(poker,/src="\.\.\/mafia-shared\/webgl-renderer\.js"/,"Poker must load the shared renderer");
assert.match(durak,/src="\.\.\/mafia-shared\/webgl-renderer\.js"/,"Durak must load the shared renderer");
assert.match(shell,/var categories=\["Все".*"Карточные"\]/);
assert.match(shell,/W\.ORDER\.length\+2/,"the unified catalog must count the 32 core games and both card projects");
assert.match(shell,/name:"Mafia Poker Club"/);
assert.match(shell,/name:"Mafia Durak Society"/);
assert.match(shell,/openProject\(g\.id\)/,"catalog cards must launch the embedded project");
assert.match(shell,/filter!=="Карточные"/,"card projects must be filterable as a category");
for(const [name,html] of [["Durak",durak],["Poker",poker]]){
 assert.match(html,/perspective:\s*1[45]00px|perspective:\s*1600px/i,name+" must use a real CSS 3D perspective");
 assert.match(html,/transform-style:\s*preserve-3d/i,name+" table must preserve 3D transforms");
 assert.match(html,/translateZ\(/i,name+" must layer game pieces in depth");
 assert.match(html,/prefers-reduced-motion/i,name+" must respect reduced-motion preferences");
 assert.match(html,/IMMERSIVE PRIVATE CLUB/,name+" must use the dedicated mafia lounge scene");
 assert.match(html,/repeating-linear-gradient\(90deg/,name+" must include architectural walnut wall panel texture");
 assert.match(html,/linear-gradient\(135deg,#f1d59a/,name+" must include a layered brass/leather table edge");
 assert.match(html,/class="live-hand"/,name+" must render an illustrated hand holding the player's cards");
 assert.match(html,/handBreath/,name+" must animate the hand subtly");
 assert.match(html,/dealFromHand/,name+" must animate cards as they are dealt");
 assert.match(html,/class="player-hand-stage"|class="hand-stage"/,name+" must mount the hand stage beside the actual game hand");

 assert.match(html,/viewport-fit=cover/i,name+" must remain mobile viewport aware");
}
assert.match(durak,/gameEpoch\+\+;if\(aiTimer\)\{clearTimeout\(aiTimer\);aiTimer=0;\}/,"restarting Durak invalidates and cancels pending AI turns");
assert.match(durak,/const epoch=gameEpoch;aiTimer=setTimeout\(\(\)=>\{\s*if\(epoch!==gameEpoch\)return;/,"stale AI callbacks must not mutate a newer Durak game");
 assert.match(durak,/if\(handTimer\)\{clearTimeout\(handTimer\);handTimer=0;\}/,"Durak replaces the previous hand animation timeout before starting another");
 assert.match(durak,/handTimer=setTimeout\(\(\)=>\{stage\.classList\.remove\("hand-action"\);handTimer=0;\},680\)/,"Durak clears only the latest hand animation timeout");
assert.match(durak,/Подкидывание/i);
assert.match(poker,/виртуальные фишки/i);
assert.match(poker,/Последняя раздача в клубе «Мрамор»/,"Poker has its own cinematic crime story");
assert.match(durak,/Дурак не тот, кто проиграл/,"Durak has a separate character-driven story");
for(const [name,html,key] of [["Poker",poker,"mafia-poker-story-v1"],["Durak",durak,"mafia-durak-story-v1"]]){
 assert.ok(html.includes(key),name+" story progress uses a separate offline storage namespace");
 assert.match(html,/role="dialog" aria-modal="true"/,name+" story scene is an accessible modal");
 assert.match(html,/Начать фильм/,"story prologue has an explicit start action");
 assert.match(html,/Пропустить вступление/,"story prologue can be skipped");
 assert.match(html,/window\.MafiaStory\.afterGame\(\)/,name+" first completed game advances to a role-play choice scene");
 assert.match(html,/chapterSeen=true/,name+" role choice is saved locally");
 assert.match(html,/gamesCompleted>=3/,name+" unlocks a second story chapter after additional completed games");
 assert.match(html,/gamesCompleted>=5/,name+" unlocks a distinct season finale");
 assert.match(html,/chapterTwoSeen=true/,name+" records the second chapter locally");
 assert.match(html,/finaleChoice=v/,name+" persists the final branch choice");
 assert.match(html,/ФИНАЛ СЕЗОНА/,name+" presents a finale scene");
 assert.match(html,/Офлайн-история/,"story runtime declares local offline progress");
}


const pokerCoreSource=poker.match(/<script>\s*("use strict";[\s\S]*?)<\/script>/);
assert.ok(pokerCoreSource,"Poker core script must be extractable for deterministic logic tests");
const pokerModule={exports:{}};
vm.runInNewContext(pokerCoreSource[1],{module:pokerModule,globalThis:{}});
const core=pokerModule.exports;
const c=(r,s)=>({r,s,id:r+"-"+s});
const showdown={players:[
 {stack:0,cards:[c(14,"♠"),c(14,"♥")],totalBet:100,folded:false},
 {stack:0,cards:[c(13,"♠"),c(13,"♥")],totalBet:50,folded:false},
 {stack:0,cards:[c(12,"♠"),c(12,"♥")],totalBet:200,folded:true},
 {stack:0,cards:[c(11,"♠"),c(11,"♥")],totalBet:0,folded:true}
],board:[c(2,"♣"),c(3,"♦"),c(4,"♣"),c(5,"♦"),c(9,"♣")],stacks:[],finished:false};
core.settleShowdown(showdown);
assert.equal(showdown.result.awards.reduce((a,b)=>a+b,0),core.pot(showdown),"all committed chips must be awarded across main/side pots");
assert.equal(showdown.result.awards[0],350,"folded-only upper contribution layers must remain dead money for live showdown players");
assert.equal(showdown.players.reduce((n,p)=>n+p.stack,0),350,"showdown must not create or destroy chips");

const embeddedHeadsUp=core.create(902,[0,0,500,500]);
embeddedHeadsUp.dealer=1;
assert.equal(core.startHand(embeddedHeadsUp),true);
assert.equal(embeddedHeadsUp.dealer,2,"embedded Poker must rotate the button to a funded seat");
assert.equal(embeddedHeadsUp.smallBlind,2,"embedded heads-up button posts the small blind");
assert.equal(embeddedHeadsUp.bigBlind,3,"embedded heads-up opponent posts the big blind");
assert.equal(embeddedHeadsUp.current,2,"embedded heads-up button acts first preflop");

const durakCoreSource=durak.match(/<script>\s*("use strict";[\s\S]*?)<\/script>/);
assert.ok(durakCoreSource,"Durak core script must be extractable for deterministic simulation tests");
const durakModule={exports:{}};
vm.runInNewContext(durakCoreSource[1],{module:durakModule,globalThis:{}});
const D=durakModule.exports;
assert.equal(D.makeDeck().length,36,"Durak must use a 36-card deck");
assert.equal(new Set(D.makeDeck().map(card=>card.id)).size,36,"Durak deck card IDs must be unique");
for(let seed=1;seed<=100;seed++){
 const game=D.init(D.create(seed));
 assert.equal(D.cardCount(game),36,"all cards must be accounted for after dealing");
 let steps=0;
 while(!game.finished&&steps++<1200){
  if(game.current===1){D.autoAI(game,40);}
  else if(game.phase==="attack"){
   const card=game.hands[0][0];
   assert.ok(card,"human attacker must have a playable card");
   assert.equal(D.attack(game,0,card.id).ok,true,"legal human attack must succeed");
  }else if(game.phase==="defend"){
   const choices=D.canBeat(game,0);
   if(choices.length)assert.equal(D.defend(game,0,choices[0].id).ok,true,"legal defence must succeed");
   else assert.equal(D.take(game,0).ok,true,"taking an undefendable attack must succeed");
  }else if(game.phase==="throw"){
   const choices=D.canThrow(game,0);
   if(choices.length)assert.equal(D.throwIn(game,0,choices[0].id).ok,true,"legal rank-matched throw-in must succeed");
   else D.finishRound(game,false);
  }else assert.fail("unknown Durak phase: "+game.phase);
  assert.equal(D.cardCount(game),36,"Durak must conserve all 36 cards after every action");
 }
 assert.ok(game.finished,"seeded Durak game must reach a terminal state without stalling");
}

console.log("Mafia CSS 3D, shared WebGL felt renderer lifecycle/fallback, poker side pots and 100 full Durak simulations verified; rigged hand remains out of scope.");
