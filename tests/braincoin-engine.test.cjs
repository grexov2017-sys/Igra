"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const source=fs.readFileSync(path.join(__dirname,"../engines/braincoin-engine.js"),"utf8"),store=new Map();
let balance=40,adds=0,spends=0;
function record(kind,amount){const rows=store.get("um16.tx")||[];rows.push({t:Date.now(),k:kind,n:amount,m:"test"});store.set("um16.tx",rows);}
const context={DB:{get:(k,d)=>store.has(k)?store.get(k):d,set:(k,v)=>store.set(k,JSON.parse(JSON.stringify(v)))},UMX:{wallet:()=>balance,add:n=>{balance+=n;adds++;record("in",n);return n;},spend:n=>{if(balance<n)return false;balance-=n;spends++;record("out",-n);return true;}},Date,Math,JSON,Number,String,Object,Array,RegExp,globalThis:null};
context.globalThis=context;vm.runInNewContext(source,context,{filename:"braincoin-engine.js"});
const coin=context.BraincoinEngine;
assert.equal(coin.version,1);assert.equal(coin.currency,"Мозгкоин");assert.equal(coin.wallet(),40);
assert.equal(coin.canAfford(40),true);assert.equal(coin.canAfford(41),false);
assert.equal(coin.spend(12,"Тестовая покупка"),true);assert.equal(balance,28);assert.equal(spends,1);
assert.equal(coin.spend(29,"Недостаточно"),false);
assert.equal(coin.awardOnce("level:demo:1",15,"Победа"),true);assert.equal(balance,43);assert.equal(adds,1);
assert.equal(coin.awardOnce("level:demo:1",15,"Повтор"),false);assert.equal(balance,43);assert.equal(adds,1);
assert.equal(coin.awardOnce("../bad",5,"bad"),false);assert.equal(coin.awardOnce("level:too-large",10001,"bad"),false);assert.equal(coin.awardOnce("level:zero",0,"bad"),false);
assert.equal(coin.ledger()["level:demo:1"].status,"credited");assert.equal(coin.history(10)[0].type,"earn");
assert.match(coin.iconMarkup(),/assets\/images\/braincoin\.svg/);
assert.match(fs.readFileSync(path.join(__dirname,"../assets/images/braincoin.svg"),"utf8"),/<svg[\s\S]*<linearGradient[\s\S]*filter id="emboss"/);
console.log("Braincoin engine: wallet, spend, idempotent rewards, ledger and coin artwork OK");
