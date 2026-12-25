(function(root,factory){
  "use strict";
  var api=factory();
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(root)root.UMDurakRules=api;
})(typeof window!=="undefined"?window:globalThis,function(){
  "use strict";
  function createDeck(size,random){
    var min=size===24?9:size===36?6:size===52?2:0;
    if(!min)throw new RangeError("Колода должна содержать 24, 36 или 52 карты");
    var cards=[];
    for(var suit=0;suit<4;suit++)for(var rank=min;rank<=14;rank++)cards.push({id:rank+"_"+suit,r:rank,s:suit});
    var rnd=typeof random==="function"?random:Math.random;
    for(var i=cards.length-1;i>0;i--){var j=Math.floor(rnd()*(i+1));var t=cards[i];cards[i]=cards[j];cards[j]=t;}
    return cards;
  }
  function beats(attack,defense,trumpSuit){if(!attack||!defense)return false;return attack.s===defense.s?defense.r>attack.r:(defense.s===trumpSuit&&attack.s!==trumpSuit);}
  function maxCards(firstAttack){return firstAttack?5:6;}
  function legalAttack(state,pid,throwers){
    if(!state||!Array.isArray(state.players)||!state.players[pid]||state.players[pid].out)return[];
    var hand=state.players[pid].hand||[];
    if(state.phase==="attack")return pid===state.attacker?hand.slice():[];
    if(state.phase!=="throw"&&state.phase!=="taking")return[];
    if(!Array.isArray(throwers)||throwers.indexOf(pid)<0||(state.pass||[]).indexOf(pid)>=0)return[];
    var cap=state.phase==="taking"?state.cap:maxCards(!!state.first);
    if((state.table||[]).length>=cap)return[];
    var ranks=new Set();(state.table||[]).forEach(function(t){if(t&&t.a&&t.a.c)ranks.add(t.a.c.r);if(t&&t.d&&t.d.c)ranks.add(t.d.c.r);});
    return hand.filter(function(c){return ranks.has(c.r);});
  }
  function legalDefense(state,pid,index){
    if(!state||state.phase!=="defend"||pid!==state.defender||!state.players[pid])return[];
    var slot=(state.table||[])[index];if(!slot||slot.d)return[];
    return(state.players[pid].hand||[]).filter(function(c){return beats(slot.a.c,c,state.trump.s);});
  }
  function legalTransfer(state,pid,nextDefender,limit){
    var mode=state&&state.room&&state.room.mode||state&&state.mode;
    if(!state||mode!=="transfer"||state.phase!=="defend"||pid!==state.defender)return[];
    var table=state.table||[];if(!table.length||table.some(function(t){return !!t.d;}))return[];
    var rank=table[0].a.c.r;if(!table.every(function(t){return t.a.c.r===rank;}))return[];
    var max=Number.isFinite(limit)?limit:maxCards(!!state.first);
    if(table.length+1>max||nextDefender===pid||!state.players[nextDefender]||(state.players[nextDefender].hand||[]).length<table.length+1)return[];
    return(state.players[pid].hand||[]).filter(function(c){return c.r===rank;});
  }
  function canDeal(deckSize,playerCount){var size=Number(deckSize),players=Number(playerCount);return[24,36,52].indexOf(size)>=0&&Number.isInteger(players)&&players>=2&&players<=6&&players*6<=size;}
  function defenderCap(firstAttack,handAtStart){var n=Number.isFinite(handAtStart)?Math.max(0,handAtStart):0;return Math.min(maxCards(!!firstAttack),n);}
  function validateCardConservation(state,deckSize){
    if(!state||!Array.isArray(state.players))return{ok:false,reason:"invalid-state",count:0};
    var ids=[];(state.deck||[]).forEach(function(c){ids.push(c&&c.id);});
    state.players.forEach(function(p){(p.hand||[]).forEach(function(c){ids.push(c&&c.id);});});
    (state.table||[]).forEach(function(t){if(t.a&&t.a.c)ids.push(t.a.c.id);if(t.d&&t.d.c)ids.push(t.d.c.id);});
    (state.disc||[]).forEach(function(c){ids.push(c&&c.id);});
    var valid=ids.every(function(id){return typeof id==="string"&&id.length>0;}),unique=new Set(ids),expected=deckSize||ids.length;
    return{ok:valid&&unique.size===ids.length&&ids.length===expected,count:ids.length,unique:unique.size,expected:expected,reason:!valid?"invalid-card-id":unique.size!==ids.length?"duplicate-card":ids.length!==expected?"card-count-mismatch":null};
  }
  return Object.freeze({createDeck:createDeck,beats:beats,maxCards:maxCards,legalAttack:legalAttack,legalDefense:legalDefense,legalTransfer:legalTransfer,canDeal:canDeal,defenderCap:defenderCap,validateCardConservation:validateCardConservation});
});