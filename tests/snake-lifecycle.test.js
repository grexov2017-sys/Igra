"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
const start=html.indexOf("G.snake=(function(){",400000);
const speedStart=html.indexOf("function speedFor(c,lvl,round){",start);
const speedEnd=html.indexOf("function gen(c){",speedStart);
assert.ok(speedStart>start&&speedEnd>speedStart,"snake speed policy is present");
const speedFor=new Function(html.slice(speedStart,speedEnd)+";return speedFor;")();
assert.equal(speedFor({diff:0,t:.3},1,0),225,"first level starts at a calmer pace");
assert.equal(speedFor({diff:2,t:.9},1,0),225,"difficulty does not raise first-level speed");
assert.equal(speedFor({diff:0,t:.3},2,0),228,"next level accelerates gradually");
assert.equal(speedFor({diff:2,t:.9},2,0),230,"higher difficulty accelerates faster after level one");
assert.equal(speedFor({diff:0,t:.3},40,0),330,"level acceleration is capped");
assert.equal(speedFor({diff:0,t:.3},0,0),225,"free-play starts at a calmer pace");
assert.equal(speedFor({diff:0,t:.3},0,2),231,"free-play rounds accelerate");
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


/* The active 2D Snake adapter is installed by sn2JS and owns state.sn, not the legacy state shape. */
const sn2Open='<script id="sn2JS">';
const sn2Start=html.indexOf(sn2Open);
const sn2End=html.indexOf("</script>",sn2Start);
assert.ok(sn2Start>=0&&sn2End>sn2Start,"active Snake 2D adapter script exists");
const sn2=html.slice(sn2Start+sn2Open.length,sn2End);
assert.match(sn2,/function loop\(K,ts\)\{\s*if\(!\(A\.Play\.state&&A\.Play\.state\.sn===K\)\|\|K\.paused\|\|K\.over\|\|D\.hidden\)\{K\.raf=0;return;\}/,
  "active Snake RAF must stop when paused, finished, hidden or no longer active");
assert.match(sn2,/function pause\(K\)\{[\s\S]*?K\.paused=true;[\s\S]*?cancelAnimationFrame\(K\.raf\);K\.raf=0;/,
  "active Snake pause must cancel its pending animation frame");
assert.match(sn2,/function resume\(K\)\{[\s\S]*?K\.paused=false;K\.last=0;[\s\S]*?requestAnimationFrame\(function\(t\)\{loop\(K,t\);\}\);/,
  "active Snake resume must restart exactly one animation loop");
assert.match(sn2,/pause:function\(S\)\{var K=S&&S\.sn;if\(K\)pause\(K\);\}/,
  "active Snake adapter must expose the pause hook used by the portal");
assert.match(sn2,/resume:function\(S\)\{var K=S&&S\.sn;if\(K\)resume\(K\);\}/,
  "active Snake adapter must expose its resume hook");
assert.ok(html.includes('if(activeType==="snake"){if(S.sn&&!S.sn.over&&!S.sn.paused){S._snakeHiddenPaused=true;G.snake.pause(S);}else if(S._alive&&!S._over&&!S._paused&&G.snake.pause){S._snakeHiddenPaused=true;G.snake.pause(S);}}'),
  "global background lifecycle must pause only a running Snake instance and preserve legacy fallback");
assert.ok(html.includes('if(activeType==="snake"&&S._snakeHiddenPaused){S._snakeHiddenPaused=false;if(G.snake&&G.snake.resume)G.snake.resume(S);}'),
  "global foreground lifecycle must resume only a Snake instance paused by backgrounding");
