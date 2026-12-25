(function(root){
"use strict";
var API_KEY="um.braincoin.ledger.v1",MAX_REWARDS=500,MAX_AMOUNT=10000;
function validAmount(n){n=Number(n);return Number.isSafeInteger(n)&&n>0&&n<=MAX_AMOUNT?n:0;}
function storage(){return root.DB&&typeof root.DB.get==="function"&&typeof root.DB.set==="function"?root.DB:null;}
function economy(){return root.UMX&&typeof root.UMX.wallet==="function"&&typeof root.UMX.add==="function"&&typeof root.UMX.spend==="function"?root.UMX:null;}
function wallet(){var e=economy();return e?Math.max(0,Math.floor(Number(e.wallet())||0)):0;}
function canAfford(n){n=Number(n);return Number.isSafeInteger(n)&&n>=0&&wallet()>=n;}
function spend(n,note){var e=economy();n=Number(n);if(!e||!Number.isSafeInteger(n)||n<0)return false;return e.spend(n,String(note||"Покупка").slice(0,60));}
function ledger(){var db=storage(),v=db&&db.get(API_KEY,{});return v&&typeof v==="object"&&!Array.isArray(v)?v:{};}
function awardOnce(eventId,amount,note){
var db=storage(),e=economy(),id=String(eventId||"").trim(),n=validAmount(amount);
if(!db||!e||!n||id.length<3||id.length>120||!/^[a-zA-Z0-9._:-]+$/.test(id))return false;
var entries=ledger();if(entries[id])return false;
entries[id]={status:"pending",amount:n,createdAt:Date.now()};
var keys=Object.keys(entries);
if(keys.length>MAX_REWARDS){keys.sort(function(a,b){return (entries[a].createdAt||0)-(entries[b].createdAt||0);});while(keys.length>MAX_REWARDS)delete entries[keys.shift()];}
db.set(API_KEY,entries);
try{
var credited=e.add(n,String(note||"Награда").slice(0,60));
if(credited!==n)return false;
entries=ledger();entries[id]={status:"credited",amount:n,createdAt:Date.now()};db.set(API_KEY,entries);return true;
}catch(err){return false;}
}
function history(limit){
var db=storage(),rows=db&&db.get("um16.tx",[]);if(!Array.isArray(rows))return [];
limit=Math.max(1,Math.min(50,Math.floor(Number(limit)||20)));
return rows.slice(-limit).reverse().map(function(x){return{time:Number(x.t)||0,type:x.k==="out"?"spend":"earn",amount:Number(x.n)||0,note:String(x.m||"")};});
}
var SVG_SRC="assets/images/braincoin.svg";
function iconMarkup(extraClass){return '<img class="um-braincoin-inline'+(extraClass?" "+String(extraClass).replace(/[^a-zA-Z0-9_-]/g,""):"")+'" src="'+SVG_SRC+'" alt="Мозгкоин" width="24" height="24" loading="eager" decoding="async">';}
function decorate(scope){
var doc=root.document;if(!doc||!scope)return 0;
var walker=doc.createTreeWalker(scope,4),nodes=[],n;
while((n=walker.nextNode()))if(n.nodeValue&&n.nodeValue.indexOf("🪙")>=0)nodes.push(n);
nodes.forEach(function(textNode){
var parts=textNode.nodeValue.split("🪙");if(parts.length<2)return;var frag=doc.createDocumentFragment();
parts.forEach(function(part,i){if(part)frag.appendChild(doc.createTextNode(part));if(i<parts.length-1){var img=doc.createElement("img");img.className="um-braincoin-inline";img.src=SVG_SRC;img.alt="Мозгкоин";img.width=24;img.height=24;img.decoding="async";frag.appendChild(img);}});
if(textNode.parentNode)textNode.parentNode.replaceChild(frag,textNode);
});return nodes.length;
}
function boot(){
if(!root.document||!root.MutationObserver)return;var stage=root.document.getElementById("stage");if(!stage)return;
decorate(stage);
var observer=new root.MutationObserver(function(records){for(var i=0;i<records.length;i++){if(records[i].type==="characterData"||records[i].addedNodes.length){decorate(stage);break;}}});
observer.observe(stage,{subtree:true,childList:true,characterData:true});API.observer=observer;
}
var API={version:1,currency:"Мозгкоин",wallet:wallet,canAfford:canAfford,spend:spend,awardOnce:awardOnce,history:history,iconMarkup:iconMarkup,decorate:decorate,ledger:function(){return JSON.parse(JSON.stringify(ledger()));},destroy:function(){if(API.observer){API.observer.disconnect();API.observer=null;}}};
root.BraincoinEngine=API;
if(root.document){if(root.document.readyState==="loading")root.document.addEventListener("DOMContentLoaded",boot,{once:true});else boot();}
})(typeof window!=="undefined"?window:globalThis);
