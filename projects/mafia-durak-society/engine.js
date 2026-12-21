"use strict";
(function(root){
const SUITS=["♠","♥","♦","♣"],RANKS=[6,7,8,9,10,11,12,13,14],NAMES={11:"В",12:"Д",13:"К",14:"Т"};
function rankName(r){return NAMES[r]||String(r);}
function makeDeck(){const d=[];for(const s of SUITS)for(const r of RANKS)d.push({r,s,id:r+"-"+s});return d;}
function create(seed){
let x=seed>>>0||1;const random=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};
return{random,deck:[],hands:[[],[]],trump:null,trumpSuit:null,attacker:0,defender:1,phase:"attack",current:0,limit:6,table:[],discard:[],finished:false,result:null,round:0};
}
function shuffle(a,rng){const d=a.slice();for(let i=d.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[d[i],d[j]]=[d[j],d[i]];}return d;}
function init(s){
s.deck=shuffle(makeDeck(),s.random);s.hands=[[],[]];s.table=[];s.discard=[];s.finished=false;s.result=null;s.round=0;
for(let n=0;n<6;n++){s.hands[0].push(s.deck.pop());s.hands[1].push(s.deck.pop());}
s.trump=s.deck[s.deck.length-1];s.trumpSuit=s.trump.s;
const low=[0,1].map(i=>s.hands[i].filter(c=>c.s===s.trumpSuit).reduce((m,c)=>Math.min(m,c.r),99));
s.attacker=low[0]===low[1]?Math.floor(s.random()*2):low[0]<low[1]?0:1;
s.defender=1-s.attacker;s.current=s.attacker;s.phase="attack";s.limit=Math.min(6,s.hands[s.defender].length);sortHands(s);return s;
}
function sortHands(s){s.hands.forEach(h=>h.sort((a,b)=>(a.s===s.trumpSuit)-(b.s===s.trumpSuit)||a.r-b.r||SUITS.indexOf(a.s)-SUITS.indexOf(b.s)));}
function beats(attack,defense,trumpSuit){return attack.s===defense.s?defense.r>attack.r:defense.s===trumpSuit&&attack.s!==trumpSuit;}
function findCard(s,player,id){return s.hands[player].findIndex(c=>c.id===id);}
function removeCard(s,player,id){const i=findCard(s,player,id);if(i<0)return null;return s.hands[player].splice(i,1)[0];}
function ranksOnTable(s){const out=new Set();s.table.forEach(t=>{out.add(t.attack.r);if(t.defense)out.add(t.defense.r);});return out;}
function attackLimit(s){return Math.max(0,Math.min(6,s.limit==null?s.hands[s.defender].length:s.limit));}
function attack(s,player,id){
if(s.finished||s.phase!=="attack"||player!==s.attacker||s.table.length>=attackLimit(s))return{ok:false};
const card=removeCard(s,player,id);if(!card)return{ok:false};
s.table.push({attack:card,defense:null});s.phase="defend";s.current=s.defender;return{ok:true};
}
function defend(s,player,id){
if(s.finished||s.phase!=="defend"||player!==s.defender)return{ok:false};
const target=s.table.find(t=>!t.defense);if(!target)return{ok:false};
const card=s.hands[player][findCard(s,player,id)];if(!card||!beats(target.attack,card,s.trumpSuit))return{ok:false};
removeCard(s,player,id);target.defense=card;
if(s.table.every(t=>t.defense)){s.phase="throw";s.current=s.attacker;}
return{ok:true,roundDefended:s.phase==="throw"};
}
function take(s,player){
if(s.finished||s.phase!=="defend"||player!==s.defender)return{ok:false};
s.table.forEach(t=>{s.hands[player].push(t.attack);if(t.defense)s.hands[player].push(t.defense);});
s.table=[];finishRound(s,true);return{ok:true,pickedUp:true};
}
function throwIn(s,player,id){
if(s.finished||s.phase!=="throw"||player!==s.attacker||s.table.length>=attackLimit(s))return{ok:false};
const i=findCard(s,player,id);if(i<0)return{ok:false};
const card=s.hands[player][i];if(!ranksOnTable(s).has(card.r))return{ok:false};
s.hands[player].splice(i,1);s.table.push({attack:card,defense:null});s.phase="defend";s.current=s.defender;return{ok:true};
}
function finishRound(s,picked){
if(s.finished)return;
s.round++;
if(!picked){s.table.forEach(t=>{s.discard.push(t.attack);if(t.defense)s.discard.push(t.defense);});s.attacker=s.defender;s.defender=1-s.attacker;}
s.table=[];s.phase="attack";s.current=s.attacker;
for(const i of [s.attacker,s.defender])while(s.deck.length&&s.hands[i].length<6)s.hands[i].push(s.deck.pop());
sortHands(s);s.limit=Math.min(6,s.hands[s.defender].length);
if(!s.deck.length){
const empty=s.hands.map(h=>h.length===0);
if(empty[0]&&empty[1]){s.finished=true;s.result={type:"draw",winner:null,durak:null};}
else if(empty[0]||empty[1]){const winner=empty[0]?0:1;s.finished=true;s.result={type:"win",winner,durak:1-winner};}
}
}
function canBeat(s,player){const target=s.table.find(t=>!t.defense);if(!target)return[];return s.hands[player].filter(c=>beats(target.attack,c,s.trumpSuit));}
function canThrow(s,player){if(s.phase!=="throw"||player!==s.attacker||s.table.length>=attackLimit(s))return[];const ranks=ranksOnTable(s);return s.hands[player].filter(c=>ranks.has(c.r));}
function aiStep(s){
if(s.finished||s.current!==1)return{ok:false};
if(s.phase==="attack"){
const hand=s.hands[1];if(!hand.length){finishRound(s,false);return{ok:true};}
const card=hand.find(c=>c.s!==s.trumpSuit)||hand[0];return attack(s,1,card.id);
}
if(s.phase==="defend"){
const choices=canBeat(s,1).sort((a,b)=>(a.s===s.trumpSuit)-(b.s===s.trumpSuit)||a.r-b.r);
if(choices.length)return defend(s,1,choices[0].id);
return take(s,1);
}
if(s.phase==="throw"){
const choices=canThrow(s,1).sort((a,b)=>(a.s===s.trumpSuit)-(b.s===s.trumpSuit)||a.r-b.r);
if(choices.length)return throwIn(s,1,choices[0].id);
finishRound(s,false);return{ok:true,passed:true};
}
return{ok:false};
}
function autoAI(s,max=40){let n=0;while(!s.finished&&s.current===1&&n++<max){aiStep(s);}return n;}
function cardCount(s){return s.deck.length+s.hands[0].length+s.hands[1].length+s.discard.length+s.table.reduce((n,t)=>n+1+(t.defense?1:0),0);}
const api={SUITS,RANKS,rankName,makeDeck,create,init,shuffle,beats,attack,defend,take,throwIn,finishRound,canBeat,canThrow,aiStep,autoAI,attackLimit,ranksOnTable,cardCount,sortHands};
root.MafiaDurakCore=api;if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);