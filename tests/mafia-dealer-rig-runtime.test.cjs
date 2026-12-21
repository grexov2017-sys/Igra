"use strict";
const assert=require("node:assert/strict");
const runtimeFactory=require("../projects/mafia-shared/dealer-rig-runtime.js");
function environment(){
 const frames=new Map(),events={},docEvents={};let next=1;
 const env={
  document:{hidden:false,addEventListener:(name,fn)=>{docEvents[name]=fn;},removeEventListener:(name,fn)=>{if(docEvents[name]===fn)delete docEvents[name];}},
  requestAnimationFrame(fn){const id=next++;frames.set(id,fn);return id;},
  cancelAnimationFrame(id){frames.delete(id);},
  addEventListener:(name,fn)=>{events[name]=fn;},
  removeEventListener:(name,fn)=>{if(events[name]===fn)delete events[name];}
 };
 return {env,frames,events,docEvents,fire(timestamp){const entry=frames.entries().next().value;if(!entry)return false;frames.delete(entry[0]);entry[1](timestamp);return true;}};
}
(function(){
 const e=environment(),deltas=[],renders=[],calls=[];
 const adapter={update:dt=>deltas.push(dt),dispose:()=>calls.push("dispose")};
 const runtime=runtimeFactory.create(adapter,e.env,{maxDelta:0.05,render:dt=>renders.push(dt)});
 assert.equal(runtime.start(),true);
 assert.equal(e.fire(1000),true);
 assert.equal(e.fire(1100),true);
 assert.equal(e.fire(2000),true);
 assert.deepEqual(deltas,[0,0.05,0.05]);
 assert.deepEqual(renders,deltas);
 e.env.document.hidden=true;e.docEvents.visibilitychange();
 assert.equal(e.frames.size,0);
 e.env.document.hidden=false;e.docEvents.visibilitychange();
 assert.equal(e.frames.size,1);
 e.fire(2500);
 assert.equal(deltas[3],0,"resume resets timestamp to avoid a giant hidden-tab delta");
 runtime.stop();assert.equal(e.frames.size,0);
 runtime.start();assert.equal(e.frames.size,1);
 e.events.pagehide();
 assert.equal(runtime.isDisposed(),true);
 assert.equal(e.frames.size,0);
 assert.equal(e.docEvents.visibilitychange,undefined);
 assert.equal(e.events.pagehide,undefined);
 assert.deepEqual(calls,["dispose"]);
 const reduced=environment(),reducedRuntime=runtimeFactory.create({update(){}},reduced.env,{reducedMotion:true});
 assert.equal(reducedRuntime.start(),false);assert.equal(reduced.frames.size,0);reducedRuntime.dispose();
 const failed=environment();let errors=0,stops=0;
 const failedRuntime=runtimeFactory.create({update(){throw new Error("render failed");},dispose(){stops++;}},failed.env,{onError:error=>{assert.match(error.message,/render failed/);errors++;}});
 failedRuntime.start();failed.fire(1);
 assert.equal(failedRuntime.isRunning(),false);assert.equal(errors,1);failedRuntime.dispose();assert.equal(stops,1);
 assert.throws(()=>runtimeFactory.create({},e.env),/adapter update/);
 console.log("Mafia dealer rig runtime: capped frame delta, visibility pause/resume, reduced motion, error fallback and teardown verified.");
})();
