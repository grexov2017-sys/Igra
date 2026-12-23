"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const html=fs.readFileSync("Hello World.html","utf8");
const start=html.indexOf("G.memory={");
const end=html.indexOf("/* === 7. ХАНОЙСКАЯ БАШНЯ",start);
assert.ok(start>=0&&end>start,"Memory adapter source must be present");
const timers=new Map(),cleared=[];
let nextId=1;
const context={
 G:{},clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),
 seedOf:()=>1,
 rngOf:()=>({int:min=>min,shuffle:a=>a.slice(),pick:a=>a[0]}),
 Ledger:{add(){}},live:()=>true,
 Snd:{tap(){},ok(){},bad(){},hint(){},reveal(){},tick(){},place(){},click(){}},
 vibe(){},FX:{burst(){},confetti(){}},DB:{get:()=>({packs:{}}),set(){}},
 Play:{state:null,win(){}},toast(){},plural:(n,a,b,c)=>n===1?a:b,fmtTime:()=> "0:00",
 wait(ms,fn){const id=nextId++;timers.set(id,{ms,fn});return id;},
 clearTimeout(id){cleared.push(id);timers.delete(id);}
};
vm.runInNewContext(html.slice(start,end),context);
const memory=context.G.memory;
assert.equal(typeof memory.schedule,"function","Memory owns a tracked timeout scheduler");
memory.draw=function(){};
memory.gen=function(){return {cards:[{e:"A",o:false,d:false},{e:"A",o:false,d:false},{e:"B",o:false,d:false},{e:"B",o:false,d:false}],pairs:2,timers:[],peek:false,peekT:0,busy:false,first:null};};
function state(){
 const s=memory.gen({t:0,diff:0,level:1,variant:"lifecycle"});
 s.peek=false;s.peekT=0;s.busy=false;s.first=null;
 return s;
}
const mismatch=state();
mismatch.first=0;mismatch.cards[0].e="A";mismatch.cards[1].e="B";
context.Play.state=mismatch;
memory.tap(mismatch,1);
assert.equal(mismatch.busy,true,"a mismatch starts its delayed flip-back");
assert.equal(mismatch.timers.length,1,"mismatch timeout is owned by the active Memory state");
const mismatchId=mismatch.timers[0],mismatchCallback=timers.get(mismatchId).fn;
context.Play.state=null;
memory.stop(mismatch);
assert.ok(cleared.includes(mismatchId),"exit clears the pending mismatch timeout");
assert.equal(mismatch.timers.length,0,"exit empties the state's timeout registry");
mismatchCallback();
assert.equal(mismatch.busy,true,"a stale mismatch callback cannot mutate an exited game");
const hint=state();
context.Play.state=hint;
memory.hint(hint);
assert.equal(hint.busy,true,"hint locks the board while its pair is shown");
assert.equal(hint.timers.length,1,"hint timeout is also tracked by the active state");
const hintId=hint.timers[0];
memory.stop(hint);
assert.ok(cleared.includes(hintId),"exit clears the pending hint timeout");
assert.equal(hint.timers.length,0,"hint timer registry is emptied on exit");
console.log("Memory lifecycle: mismatch and hint timeouts are tracked, cleared on exit and stale callbacks are harmless.");
