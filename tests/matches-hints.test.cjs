"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
const tag='<script id="mtFixJS">';
const at=html.indexOf(tag),end=html.indexOf("</script>",at);
assert.ok(at>=0&&end>at,"Matches fix module exists");
const src=html.slice(at+tag.length,end);
const a=src.indexOf("function clearHint(st){"),b=src.indexOf("function tap(st,ci,k){",a);
assert.ok(a>=0&&b>a,"multi-step hint implementation is extractable");
const code=src.slice(a,b);
function harness(state){
  const timers=[],frames=[],messages=[];
  let wins=0;
  const ui={task:{textContent:""},};
  const sync=s=>frames.push({show:s.show&&JSON.parse(JSON.stringify(s.show)),preview:s.hintPreview&&JSON.parse(JSON.stringify(s.hintPreview))});
  const applyM=(cells,f,t)=>{cells.value=(cells.value||0)+1;};
  const hint=new Function("HTMR","S","UI","clearTimeout","setTimeout","clone","scan1","legal","applyM","read","truth","sync","snd","tst","win",code+";return hint;")(
    [],state,ui,()=>{},fn=>{timers.push(fn);return timers.length;},
    x=>JSON.parse(JSON.stringify(x)),()=>null,()=>true,applyM,
    cells=>String(cells.value||0),v=>v==="2",sync,()=>{},m=>messages.push(m),()=>{wins++;}
  );
  return {hint,timers,frames,messages,ui,wins:()=>wins};
}
const state={cells:{value:0},sol:[{f:[0,"a"],t:[1,"b"]},{f:[1,"b"],t:[2,"c"]}],hist:[],hintN:0,solved:false,failed:false};
const h=harness(state);
h.hint(state);
assert.equal(h.frames.length,2,"hint locks controls and immediately highlights the first solution step");
assert.equal(state.hintBusy,true,"controls are locked while the hint sequence is shown");
assert.equal(state.cells.value,0,"preview does not mutate the real puzzle");
h.timers.shift()();
assert.equal(h.frames.length,3,"second required move is highlighted after the first");
assert.equal(h.ui.task.textContent.includes("Шаг 2/2"),true,"the player sees progress through all required hints");
assert.equal(state.cells.value,0,"non-auto hint keeps the real puzzle unchanged");
h.timers.shift()();
assert.equal(state.hintBusy,false,"hint sequence releases controls when complete");
assert.equal(state.hintPreview,null,"preview is cleared after the complete sequence");
assert.equal(h.frames.length,4,"the full two-step solution was displayed");

const autoState={cells:{value:0},sol:[{f:[0,"a"],t:[1,"b"]},{f:[1,"b"],t:[2,"c"]}],hist:[],hintN:2,solved:false,failed:false};
const auto=harness(autoState);
auto.hint(autoState);
auto.timers.shift()();
auto.timers.shift()();
assert.equal(autoState.cells.value,2,"third hint applies every solution move in order");
assert.equal(auto.wins(),1,"automatic solution completes the puzzle after the final move");
console.log("Matches hints: all moves in a multi-step solution are previewed in order; third hint applies the complete solution.");
