"use strict";
const assert=require("node:assert/strict");
const D=require("../projects/mafia-durak-society/engine.js");
function checkConservation(s){
 assert.equal(D.cardCount(s),36,"all cards remain accounted for");
 const ids=[];
 s.deck.forEach(c=>ids.push(c.id));s.hands.forEach(h=>h.forEach(c=>ids.push(c.id)));s.discard.forEach(c=>ids.push(c.id));
 s.table.forEach(t=>{ids.push(t.attack.id);if(t.defense)ids.push(t.defense.id);});
 assert.equal(ids.length,36);assert.equal(new Set(ids).size,36,"no card may appear twice");
}
assert.equal(D.makeDeck().length,36);
for(const suit of D.SUITS){
 assert.equal(D.beats({r:8,s:suit},{r:9,s:suit},"♠"),true);
 assert.equal(D.beats({r:9,s:suit},{r:8,s:suit},"♠"),false);
}
assert.equal(D.beats({r:14,s:"♣"},{r:6,s:"♠"},"♠"),true);
assert.equal(D.beats({r:14,s:"♠"},{r:6,s:"♣"},"♠"),false);
assert.equal(D.beats({r:14,s:"♠"},{r:6,s:"♠"},"♠"),false);
for(let seed=1;seed<=150;seed++){
 const s=D.create(seed);D.init(s);checkConservation(s);
 assert.equal(s.hands[0].length,6);assert.equal(s.hands[1].length,6);
 assert.ok(s.trump&&s.trumpSuit);
 let guard=0;
 while(!s.finished&&guard++<1200){
   if(s.current===1){const r=D.aiStep(s);assert.equal(r.ok,true,"AI action must be legal");}
   else if(s.phase==="attack"){
     assert.ok(s.hands[0].length>0);
     const r=D.attack(s,0,s.hands[0][0].id);assert.equal(r.ok,true);
   }else if(s.phase==="defend"){
     const options=D.canBeat(s,0);
     if(options.length){const r=D.defend(s,0,options[0].id);assert.equal(r.ok,true);}
     else{const r=D.take(s,0);assert.equal(r.ok,true);}
   }else if(s.phase==="throw"){
     const options=D.canThrow(s,0);
     if(options.length&&s.random()<.45){const r=D.throwIn(s,0,options[0].id);assert.equal(r.ok,true);}
     else D.finishRound(s,false);
   }
   checkConservation(s);
 }
 assert.ok(s.finished,"game should terminate for seed "+seed);
 assert.ok(["win","draw"].includes(s.result.type));
 if(s.result.type==="win"){assert.notEqual(s.result.winner,s.result.durak);}
}
console.log("Mafia Durak Society: 36-card deck, trump rules, legal beating/throw-in, 150 complete games and card conservation verified.");
