"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
const start=html.indexOf("G.snake=(function(){",400000);
const loopStart=html.indexOf("function loop(S,ts){",start);
const drawStart=html.indexOf("function draw(S){",loopStart);
const pauseStart=html.indexOf("pause:function(S){",drawStart);
const phaseStart=html.indexOf("phase:function(S){",pauseStart);
assert.ok(start>0&&loopStart>start&&drawStart>loopStart&&pauseStart>drawStart&&phaseStart>pauseStart);
const loopSrc=html.slice(loopStart,drawStart);
const pauseBody=html.slice(pauseStart+"pause:function(S){".length,phaseStart).replace(/,\s*$/,"");
let nextId=1,queue=new Map(),cancelled=[];
function raf(fn){const id=nextId++;queue.set(id,fn);return id;}
function caf(id){cancelled.push(id);queue.delete(id);}
const Play={state:null},doc={hidden:false};let simN=0,paintN=0,clickN=0;
const loop=new Function("Play","requestAnimationFrame","doc","sim","paint",loopSrc+";return loop;")(Play,raf,doc,()=>simN++,()=>paintN++);
const pause=new Function("Play","requestAnimationFrame","cancelAnimationFrame","Snd","loop","return function(S){"+pauseBody+";")(Play,raf,caf,{click(){clickN++;}},loop);
const S={_raf:0,_alive:true,_over:false,_paused:false,_last:0,ui:{pz:{textContent:""},pov:{style:{}}}};
Play.state=S;
S._paused=true;loop(S,10);assert.equal(S._raf,0);assert.equal(queue.size,0,"paused snake must not schedule RAF");
S._paused=false;loop(S,20);assert.equal(queue.size,1,"active snake schedules one frame");const id=S._raf;
pause(S);assert.equal(S._paused,true);assert.equal(S._raf,0);assert.ok(cancelled.includes(id));assert.equal(queue.size,0,"pause cancels pending frame");
pause(S);assert.equal(S._paused,false);assert.notEqual(S._raf,0);assert.equal(queue.size,1,"resume schedules animation");
simN=0;paintN=0;const [rid,cb]=queue.entries().next().value;queue.delete(rid);cb(40);assert.equal(simN,1);assert.equal(paintN,1);assert.equal(queue.size,1,"running loop schedules exactly one successor");
doc.hidden=true;const [rid2,cb2]=queue.entries().next().value;queue.delete(rid2);cb2(60);assert.equal(S._raf,0);assert.equal(queue.size,0,"hidden document stops scheduling frames");
assert.equal(clickN,2);
console.log("Snake lifecycle: paused/hidden states stop RAF; pause cancels pending frame; resume starts exactly one loop.");
