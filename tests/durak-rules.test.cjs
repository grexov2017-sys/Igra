"use strict";
const assert=require("node:assert/strict"),R=require("../games/durak-rules.js");
for(const size of [24,36,52]){const d=R.createDeck(size,()=>0.5);assert.equal(d.length,size);assert.equal(new Set(d.map(c=>c.id)).size,size);assert.ok(d.every(c=>c.s>=0&&c.s<4&&c.r>=2&&c.r<=14));}
assert.throws(()=>R.createDeck(40),RangeError);
assert.equal(R.beats({s:0,r:9},{s:0,r:10},3),true);assert.equal(R.beats({s:0,r:14},{s:0,r:13},3),false);assert.equal(R.beats({s:0,r:14},{s:3,r:6},3),true);assert.equal(R.beats({s:3,r:14},{s:0,r:14},3),false);
assert.equal(R.maxCards(true),5);assert.equal(R.maxCards(false),6);assert.equal(R.defenderCap(true,6),5);assert.equal(R.defenderCap(false,4),4);
assert.equal(R.canDeal(24,4),true);assert.equal(R.canDeal(24,5),false);assert.equal(R.canDeal(36,6),true);assert.equal(R.canDeal(52,6),true);assert.equal(R.canDeal(36,7),false);
const s={phase:"attack",attacker:1,defender:2,first:true,room:{mode:"throw"},trump:{s:3},pass:[],cap:0,table:[],players:[{hand:[{id:"6_0",r:6,s:0}]},{hand:[{id:"7_0",r:7,s:0}]},{hand:[{id:"8_0",r:8,s:0}]}]};
assert.deepEqual(R.legalAttack(s,0,[0,1]),[]);assert.deepEqual(R.legalAttack(s,1,[0,1]).map(c=>c.id),["7_0"]);
s.phase="defend";s.table=[{a:{c:{id:"9_0",r:9,s:0}},d:null}];s.players[2].hand=[{id:"8_0",r:8,s:0},{id:"10_0",r:10,s:0},{id:"6_3",r:6,s:3}];
assert.deepEqual(R.legalDefense(s,2,0).map(c=>c.id),["10_0","6_3"]);assert.deepEqual(R.legalDefense(s,1,0),[]);
s.room.mode="transfer";s.players[0].hand=[{id:"9_1",r:9,s:1},{id:"7_1",r:7,s:1}];s.players[2].hand.push({id:"9_2",r:9,s:2});
assert.deepEqual(R.legalTransfer(s,2,0,5).map(c=>c.id),["9_2"]);s.players[0].hand=[];assert.deepEqual(R.legalTransfer(s,2,0,5),[]);
s.players[0].hand=[{id:"9_1",r:9,s:1},{id:"7_1",r:7,s:1}];s.table[0].d={c:{id:"10_0",r:10,s:0}};assert.deepEqual(R.legalTransfer(s,2,0,5),[]);
s.phase="taking";s.first=false;s.cap=6;s.table=[{a:{c:{id:"9_0",r:9,s:0}},d:null},{a:{c:{id:"8_0",r:8,s:0}},d:null},{a:{c:{id:"7_0",r:7,s:0}},d:null},{a:{c:{id:"6_0",r:6,s:0}},d:null},{a:{c:{id:"10_0",r:10,s:0}},d:null}];s.pass=[];s.players[1].hand=[{id:"9_1",r:9,s:1}];s.players[2].hand=[];
assert.deepEqual(R.legalAttack(s,1,[0,1]).map(c=>c.id),["9_1"],"throw-in stays legal to the round-start cap after defender spends hand");
const c={deck:[{id:"a"}],players:[{hand:[{id:"b"}]}],table:[{a:{c:{id:"c"}},d:null}],disc:[{id:"d"}]};
assert.equal(R.validateCardConservation(c,4).ok,true);assert.equal(R.validateCardConservation({...c,disc:[{id:"c"}]},4).reason,"duplicate-card");assert.equal(R.validateCardConservation({...c,disc:[]},4).reason,"card-count-mismatch");
console.log("Durak rules tests: 24/36/52 decks, trump, attack/defence/transfer, caps and card conservation — OK");
