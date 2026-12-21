"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const html=fs.readFileSync("Hello World.html","utf8");
const start=html.indexOf('<script id="bspS2JS">');
const end=html.indexOf("</script>",start);
assert.ok(start>=0&&end>start,"Sea Battle Pro stage-two module must exist");
const source=html.slice(start+'<script id="bspS2JS">'.length,end);
assert.match(source,/function startWatch\(\)\{if\(D\.hidden\|\|watchTimer\)return;watchTimer=setInterval\(watchTick,250\);\}/);
assert.match(source,/function stopWatch\(\)\{if\(watchTimer\)\{clearInterval\(watchTimer\);watchTimer=0;\}\}/);
assert.match(source,/if\(!S\)\{stopWatch\(\);return;\}/);
assert.match(source,/g\.draw=function\(\)\{if\(seaState\(\)\)startWatch\(\);/);
assert.match(source,/g\.stop=function\(\)\{stopWatch\(\);/);
assert.match(source,/D\.addEventListener\("visibilitychange",watchVisibility\)/);
assert.doesNotMatch(source,/setInterval\(function\(\)\{\s*var S=seaState\(\);if\(!S\)return;/,
  "Sea Battle must not keep an unconditional 250ms poll alive outside the game");

const intervals=new Map();
let nextTimer=1;
const listeners={};
const state={my:{ships:[]},en:{ships:[]},phase:"setup",t0:1,hitsN:0,turn:"me",over:false};
let drawCalls=0,stopCalls=0;
const sea={
  fire(){},aiTurn(){},draw(){drawCalls++;return "draw-result";},
  stop(){stopCalls++;return "stop-result";}
};
const A={
  G:{sea},Play:{type:"home",state:null},
  DB:{get(){return null;},set(){}},
  UMX:{wallet(){return 0;},spend(){return false;}},
  Snd:{click(){},ok(){},tick(){},hit(){},miss(){},reveal(){},place(){}},
  toast(){},FX:{}
};
const document={
  hidden:false,
  addEventListener(name,fn){(listeners[name]||(listeners[name]=[])).push(fn);}
};
const window={__UM_DEBUG__:A,BSPro:{}};
const context={
  window,document,Date,Math,Array,Object,String,Number,Boolean,JSON,
  setInterval(fn,ms){const id=nextTimer++;intervals.set(id,{fn,ms});return id;},
  clearInterval(id){intervals.delete(id);},
  setTimeout,clearTimeout,console
};
vm.runInNewContext(source,context,{timeout:1000});
const fireVisibility=()=>{(listeners.visibilitychange||[]).forEach(fn=>fn());};
assert.equal(intervals.size,0,"no Sea Battle polling interval should run while another screen is active");
A.Play.type="sea";A.Play.state=state;
assert.equal(sea.draw(state),"draw-result");
assert.equal(drawCalls,1);
assert.equal(intervals.size,1,"entering Sea Battle should start exactly one helper interval");
assert.equal([...intervals.values()][0].ms,250);
sea.draw(state);
assert.equal(intervals.size,1,"redraw must not duplicate the helper interval");
document.hidden=true;fireVisibility();
assert.equal(intervals.size,0,"backgrounding the page must stop the helper interval");
document.hidden=false;fireVisibility();
assert.equal(intervals.size,1,"returning to an active Sea Battle should resume one interval");
A.Play.type="home";
[...intervals.values()][0].fn();
assert.equal(intervals.size,0,"the interval must self-stop if the active game changes");
A.Play.type="sea";
sea.draw(state);
assert.equal(intervals.size,1,"re-entering Sea Battle should restart the interval");
assert.equal(sea.stop(state),"stop-result");
assert.equal(stopCalls,1);
assert.equal(intervals.size,0,"leaving Sea Battle must synchronously clear the helper interval");
console.log("Sea Battle Pro lifecycle: helper polling starts only in the active game, pauses in background, and stops on exit.");
