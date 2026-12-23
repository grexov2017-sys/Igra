"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const html=fs.readFileSync("Hello World.html","utf8");
function script(id){
  const open='<script id="'+id+'">';
  const start=html.indexOf(open);
  const end=html.indexOf("</script>",start);
  assert.ok(start>=0&&end>start,"Sea Battle module "+id+" must exist");
  return html.slice(start+open.length,end);
}
const s2=script("bspS2JS"),s3=script("bspS3JS"),bsc=script("bscJS");
// Online Sea Battle's 1.5s room poll is active only while a room is owned.
assert.match(html,/function listen\(\)\{stopListen\(\);pull\(\);N\.poll=setInterval\(pull,1500\);\}/,
  "re-listening must clear the previous room poll before creating one replacement");
assert.match(html,/function stopListen\(\)\{if\(N\.poll\)\{clearInterval\(N\.poll\);N\.poll=0;\}\}/,
  "room poll teardown must clear and reset its handle");
const roomPollStart=html.indexOf("function listen(){stopListen();pull();N.poll=setInterval(pull,1500);}");
const roomLeaveStart=html.indexOf("function leave(silent,skipRestart){",roomPollStart);
assert.ok(roomLeaveStart>roomPollStart,"online room leave handler must exist after room polling setup");
assert.ok(html.slice(roomLeaveStart,roomLeaveStart+320).includes("stopListen();"),
  "leaving an online room must stop the 1.5s room poll");
const opponentClosedStart=html.indexOf('if(row.status==="closed"){',roomLeaveStart);
assert.ok(opponentClosedStart>roomLeaveStart&&html.slice(opponentClosedStart,opponentClosedStart+280).includes("stopListen();"),
  "an opponent closing the room must stop the 1.5s room poll");

const bs2Open='<script id="bs2JS" type="text/plain">';
const bs2Start=html.indexOf(bs2Open),bs2End=html.indexOf("</script>",bs2Start);
assert.ok(bs2Start>=0&&bs2End>bs2Start,"Sea Battle bonus adapter must exist");
const bs2=html.slice(bs2Start+bs2Open.length,bs2End);
assert.match(bs2,/function startWatch\(\)\{\s*if\(D\.hidden\|\|watchTimer\|\|!isSea\(\)\)return;\s*watchActive=true;watchTimer=setInterval\(watchTick,400\);\}/);
assert.match(bs2,/watchObserver=new W\.MutationObserver\(syncWatch\)/);
assert.match(bs2,/D\.addEventListener\("visibilitychange",watchVisibility\)/);
assert.match(bs2,/g\.stop=function\(\)\{stopWatch\(\);/);
assert.doesNotMatch(bs2,/setInterval\(function\(\)\{\s*if\(!isSea\(\)\)return;/,
  "Sea Battle bonus adapter must not keep a page-wide 400ms timer");
assert.match(s2,/function startWatch\(\)\{if\(D\.hidden\|\|watchTimer\)return;watchTimer=setInterval\(watchTick,250\);\}/);
assert.match(s2,/function stopWatch\(\)\{if\(watchTimer\)\{clearInterval\(watchTimer\);watchTimer=0;\}\}/);
assert.match(s2,/if\(!S\)\{stopWatch\(\);return;\}/);
assert.match(s2,/g\.draw=function\(\)\{if\(seaState\(\)\)startWatch\(\);/);
assert.match(s2,/g\.stop=function\(\)\{stopWatch\(\);/);
assert.match(s2,/D\.addEventListener\("visibilitychange",watchVisibility\)/);
assert.doesNotMatch(s2,/setInterval\(function\(\)\{\s*var S=seaState\(\);if\(!S\)return;/);

assert.match(s3,/function startWatch3\(\)\{if\(D\.hidden\|\|watchTimer\)return;watchTimer=setInterval\(watchTick3,300\);\}/);
assert.match(s3,/function stopWatch3\(\)\{if\(watchTimer\)\{clearInterval\(watchTimer\);watchTimer=0;\}\}/);
assert.match(s3,/if\(!S\)\{D\.body\.removeAttribute\("data-bsp3"\);stopWatch3\(\);return;\}/);
assert.match(s3,/g\.draw=function\(\)\{if\(seaState\(\)\)startWatch3\(\);/);
assert.match(s3,/stopWatch3\(\);/);
assert.match(s3,/D\.addEventListener\("visibilitychange",watchVisibility3\)/);
assert.doesNotMatch(s3,/setInterval\(function\(\)\{\s*var S=seaState\(\);/);

assert.match(bsc,/function startWatch\(\)\{if\(D\.hidden\|\|watchTimer\)return;watchTimer=setInterval\(watchTick,300\);\}/);
assert.match(bsc,/function stopWatch\(\)\{if\(watchTimer\)\{clearInterval\(watchTimer\);watchTimer=0;\}\}/);
assert.match(bsc,/if\(!S\)\{D\.body\.classList\.remove\("bsc-on","bsc-battle"\);close\(\);stopWatch\(\);return;\}/);
assert.match(bsc,/g\.draw=function\(\)\{if\(sea\(\)\)startWatch\(\);/);
assert.match(bsc,/g\.stop=function\(\)\{var r=typeof ostop==="function"\?ostop\.apply\(this,arguments\):undefined;stopWatch\(\);/);
assert.match(bsc,/D\.addEventListener\("visibilitychange",watchVisibility\)/);
assert.doesNotMatch(bsc,/setInterval\(function\(\)\{\s*var S=sea\(\);/);

const intervals=new Map();
let nextTimer=1;
const timeouts=new Map();
let nextTimeout=1;
const listeners={};
const observers=[];
class FakeMutationObserver{
  constructor(fn){this.fn=fn;observers.push(this);}
  observe(target,options){this.target=target;this.options=options;}
  disconnect(){this.disconnected=true;}
}
const stage={};
const state={my:{ships:[]},en:{ships:[]},phase:"setup",t0:1,hitsN:0,turn:"me",over:false};
let drawCalls=0,stopCalls=0;
const sea={
  fire(){},aiTurn(){},begin(){},finish(){},
  draw(){drawCalls++;return "draw-result";},
  stop(){stopCalls++;return "stop-result";}
};
const A={
  G:{sea},Play:{type:"home",state:null},
  E(){return {style:{},classList:classes,appendChild(){},querySelector(){return null;}}},
  DB:{get(key,fallback){return key==="um26.bs2"?{mode:"classic"}:fallback;},set(){}},
  UMX:{wallet(){return 0;},spend(){return false;},add(){}},
  Snd:{click(){},ok(){},tick(){},hit(){},miss(){},reveal(){},place(){},win(){}},
  toast(){},FX:{confetti(){}}
};
const classes={add(){},remove(){},toggle(){}};
const document={
  hidden:false,
  body:{classList:classes,setAttribute(){},removeAttribute(){}},
  getElementById(id){return id==="stage"?stage:null;},
  addEventListener(name,fn){(listeners[name]||(listeners[name]=[])).push(fn);}
};
const window={__UM_DEBUG__:A,BSPro:{},MutationObserver:FakeMutationObserver};
const context={
  window,document,Date,Math,Array,Object,String,Number,Boolean,JSON,MutationObserver:FakeMutationObserver,
  setInterval(fn,ms){const id=nextTimer++;intervals.set(id,{fn,ms});return id;},
  clearInterval(id){intervals.delete(id);},
  setTimeout(fn,ms){const id=nextTimeout++;timeouts.set(id,{fn,ms});return id;},
  clearTimeout(id){timeouts.delete(id);},console
};
vm.runInNewContext(s2,context,{timeout:1000});
vm.runInNewContext(s3,context,{timeout:1000});
vm.runInNewContext(bsc,context,{timeout:1000});
vm.runInNewContext(bs2,context,{timeout:1000});
for(const [id,t] of [...timeouts.entries()])if(t.ms===500){timeouts.delete(id);t.fn();}
const fireVisibility=()=>{(listeners.visibilitychange||[]).forEach(fn=>fn());};
assert.equal(intervals.size,0,"no Sea Battle polling intervals should run while another screen is active");
assert.equal(observers.length,1,"Sea Battle bonus adapter should observe the stage instead of polling the whole page");
assert.equal(observers[0].target,stage);
assert.equal(observers[0].options.childList,true);
assert.equal(observers[0].options.subtree,true);
A.Play.type="sea";A.Play.state=state;
assert.equal(sea.draw(state),"draw-result");
assert.equal(drawCalls,1);
assert.equal(window.BSPro._s2,1,"stage-two helper must install");
assert.equal(window.BSPro._s3,1,"stage-three helper must install");
assert.equal(window.__BSC__,1,"clean-shell helper must install");
assert.equal(intervals.size,3,"entering Sea Battle should start one timer for each active helper; active intervals: "+[...intervals.values()].map(x=>x.ms).join(","));
observers[0].fn();
assert.equal(intervals.size,4,"entering Sea Battle should start its bonus timer only after the stage becomes active");
assert.ok([...intervals.values()].some(x=>x.ms===400),"Sea Battle bonus timer should retain its 400ms gameplay cadence");
assert.deepEqual([...intervals.values()].map(x=>x.ms).sort((a,b)=>a-b),[250,300,300,400]);
sea.draw(state);
assert.equal(intervals.size,4,"redraw must not duplicate helper or bonus intervals");
[...intervals.values()].forEach(x=>x.fn());
assert.equal(intervals.size,4,"active helper ticks must remain scheduled");
document.hidden=true;fireVisibility();
assert.equal(intervals.size,0,"backgrounding the page must stop all helper and bonus intervals");
document.hidden=false;fireVisibility();
assert.equal(intervals.size,4,"returning to an active Sea Battle should resume all helper intervals and the bonus timer");
observers[0].fn();
assert.equal(intervals.size,4,"visibility and stage callbacks must not duplicate the bonus timer");
A.Play.type="home";
observers[0].fn();
assert.equal([...intervals.values()].filter(x=>x.ms===400).length,0,"leaving the Sea Battle stage should immediately stop the bonus timer");
[...intervals.values()].forEach(x=>x.fn());
assert.equal(intervals.size,0,"all helper intervals must self-stop if the active game changes");
A.Play.type="sea";
sea.draw(state);
assert.equal(intervals.size,3,"re-entering Sea Battle should restart the helper intervals");
observers[0].fn();
assert.equal(intervals.size,4,"re-entering Sea Battle should restart exactly one bonus timer");
assert.equal(sea.stop(state),"stop-result");
assert.equal(stopCalls,1);
assert.equal(intervals.size,0,"leaving Sea Battle must synchronously clear all helper and bonus intervals");
console.log("Sea Battle lifecycle: helper polls and bonus timer are scoped to active game, pause in background, and stop on exit.");
