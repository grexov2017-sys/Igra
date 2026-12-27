"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const src=fs.readFileSync("games/extra-games.js","utf8"),st=src.indexOf("G.durak={"),en=src.indexOf("\n};",st);
assert.ok(st>=0&&en>st);const adapter=src.slice(st,en+3),html=fs.readFileSync("games/durak-vip.html","utf8");
assert.ok(html.includes('<script src="durak-rules.js"></script>'));
assert.ok(html.includes("new THREE.WebGLRenderer")&&html.includes("THREE.MeshPhysicalMaterial")&&html.includes("THREE.PCFSoftShadowMap"));
assert.ok(html.includes("setPixelRatio(dpr)")&&html.includes("q==='ultra'")&&html.includes("4096/Math.max(1,innerWidth)")&&html.includes("3840*2160"),"4K render buffer must have a hard pixel and dimension cap");
assert.ok(html.includes("UMDurakRules.legalAttack")&&html.includes("UMDurakRules.legalDefense")&&html.includes("UMDurakRules.legalTransfer"));
assert.ok(html.includes("defenderStartHand")&&html.includes("UMDurakRules.defenderCap"));
assert.ok(html.includes("URL:''")&&html.includes("KEY:''"));assert.ok(html.includes("./vendor/three.module.js"),"Durak Three.js must load from its local bundled vendor path");assert.ok(html.includes("https://imlhbhmnmitryhonbqhl.supabase.co/storage/v1/object/public/game-assets/site/vendor/supabase-js.mjs"),"Durak online client must load from the project Storage bucket");const threeVendor=fs.readFileSync("games/vendor/three.module.js","utf8");assert.ok(threeVendor.includes("REVISION = '160'"),"Durak uses pinned Three.js r160");assert.doesNotMatch(html,/sb_publishable_|sb_secret_|service_role/i);
assert.ok(html.includes("document.addEventListener('touchmove',stopPinch")&&html.includes("gesturestart"));
assert.ok(html.includes("window.parent.postMessage({type:'um-durak-exit'}")&&html.includes("$d('#cOnline').disabled=true"));
assert.ok(html.includes("внутриигровой счёт"));
const G={},listeners={};function el(tag,cls,text){return{tagName:tag,className:cls||"",textContent:text||"",style:{},children:[],attrs:{},parentNode:null,src:"",srcdoc:"",contentWindow:{},setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,f){(this.events||(this.events={}))[k]=f;},appendChild(n){n.parentNode=this;this.children.push(n);return n;},removeChild(n){this.children=this.children.filter(x=>x!==n);n.parentNode=null;return n;}};}
const head=el("head"),stage=el("stage"),body=el("body"),document={head,body,baseURI:"http://127.0.0.1:8765/Hello%20World.html",createElement:t=>el(t)},window={location:{href:"http://127.0.0.1:8765/Hello%20World.html"},UMDurakHTML:'<html><script type="importmap">{"imports":{"three":"./vendor/three.module.js"}}</script>'+ "x".repeat(2000)+"</html>",UMRealismEngine:{stopWinterGameStage(){this.stopped=true;}},addEventListener(k,f){listeners[k]=f;},removeEventListener(k,f){if(listeners[k]===f)delete listeners[k];}};
const Play={state:null,stateType:"durak",lock:false,_won:false};let returned=0,mounted=null;const Screens={games(){returned++;}};
vm.runInNewContext(adapter,{G,E:el,document,window,URL,Play,Screens,mount(x){mounted=x;stage.appendChild(x);}});
const S=G.durak.gen();Play.state=S;G.durak.draw(S);assert.ok(mounted&&S._durakFrame&&S._durakStyle);assert.ok(S._durakExitButton&&S._durakExitButton.parentNode===body,"Durak exit control must be attached to document.body outside iframe/app stacking contexts");assert.ok(S._durakStyle.textContent.includes(".um-durak-back{position:fixed;z-index:2147483647"),"exit control must have a viewport-fixed, topmost stacking layer");assert.ok(S._durakFrame.srcdoc.includes("http://127.0.0.1:8765/games/vendor/three.module.js"),"srcdoc must resolve the local Three.js module against the parent portal origin");assert.ok(!S._durakFrame.srcdoc.includes('"./vendor/three.module.js"'),"srcdoc must not retain the game-folder-relative import path");
listeners.message({source:S._durakFrame.contentWindow,data:{type:"um-durak-exit"}});
assert.equal(Play.state,null);assert.equal(returned,1);assert.equal(window.UMRealismEngine.stopped,true);assert.equal(listeners.message,undefined);assert.equal(S._durakFrame,null);assert.equal(S._durakExitButton,null);assert.equal(body.children.length,0,"host exit button must be removed during teardown");assert.equal(head.children.length,0);
console.log("Durak adapter tests: embed, host exit bridge, fullscreen style and cleanup — OK");

const htmlSrc=html;
const tablePart=htmlSrc.slice(htmlSrc.indexOf('const SKINS=['),htmlSrc.indexOf('const BACKS=['));
const backPart=htmlSrc.slice(htmlSrc.indexOf('const BACKS=['),htmlSrc.indexOf('const FRPAL='));
assert.equal((tablePart.match(/\{id:/g)||[]).length,20,'20 table and chair skin variants');
assert.equal((backPart.match(/\{id:/g)||[]).length,20,'20 card back designs');
for(const art of ["pat:'skull'","pat:'pinup'","pat:'snake'","pat:'bullet'"])assert.ok(htmlSrc.includes(art),art+' art is implemented');
assert.ok(htmlSrc.includes("cv.addEventListener('pointermove',e=>{if(!drag)return")&&htmlSrc.includes('this.play(d.id)')&&htmlSrc.includes('setPointerCapture'),'card drag and swipe are wired');
