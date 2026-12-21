"use strict";
const assert=require("node:assert/strict");
const sequence=require("../projects/mafia-shared/dealer-sequence.js");

(async function(){
 const calls=[],states=[],markers=[];
 const adapter={
  animate:async function(state,ctx){calls.push(state);if(state==="GRIP_CARD")ctx.mark("grip");if(state==="RELEASE_CARD")ctx.mark("release");},
  attachCard:(card,seat)=>calls.push("attach:"+card.id+":"+seat),
  releaseCard:(card,seat)=>calls.push("release:"+card.id+":"+seat),
  restoreCard:(card,seat,ctx)=>calls.push("restore:"+card.id+":"+seat+":"+ctx.reason),
  stop:()=>calls.push("stop"),
  dispose:()=>calls.push("dispose")
 };
 const controller=sequence.create(adapter,{onState:s=>states.push(s),onMarker:m=>markers.push(m)});
 const card={id:"card-7"};
 const result=await controller.deal(card,2);
 assert.equal(result.ok,true);
 assert.deepEqual(calls,["stop","REACH_DECK","GRIP_CARD","attach:card-7:2","LIFT_CARD","DEAL_TO_SEAT","RELEASE_CARD","release:card-7:2","RETURN_TO_IDLE"]);
 assert.deepEqual(markers,["grip","release"]);
 assert.equal(controller.getState(),"IDLE");
 assert.deepEqual(states,["IDLE","REACH_DECK","GRIP_CARD","LIFT_CARD","DEAL_TO_SEAT","RELEASE_CARD","RETURN_TO_IDLE","IDLE"]);

 let finishGrip;
 const pending=sequence.create({
  animate:(state,ctx)=>new Promise(resolve=>{if(state==="GRIP_CARD"){ctx.mark("grip");finishGrip=resolve;}else resolve();}),
  attachCard:()=>calls.push("pending-attach"),
  restoreCard:(c,s,ctx)=>calls.push("pending-restore:"+ctx.reason),
  stop:()=>calls.push("pending-stop")
 });
 const inFlight=pending.deal({id:"slow"},1);
 await Promise.resolve();await Promise.resolve();await Promise.resolve();
 pending.cancel();
 finishGrip();
 await assert.rejects(inFlight,/cancelled/);
 assert.equal(pending.getState(),"IDLE");
 assert.ok(calls.includes("pending-restore:cancelled"),"cancel restores a card held by the dealer");

 const broken=sequence.create({animate:async(state,ctx)=>{if(state==="GRIP_CARD")ctx.mark("grip");}});
 await assert.rejects(broken.deal({id:"broken"},0),/missing dealer marker: release/);
 assert.equal(broken.getState(),"IDLE");

 const invalid=sequence.create({});
 await assert.rejects(invalid.deal(null,0),/card and seat are required/);
 controller.destroy();
 controller.destroy();
 assert.equal(controller.isDestroyed(),true);
 assert.ok(calls.includes("dispose"),"destroy disposes the renderer adapter exactly once");
 await assert.rejects(controller.deal({id:"late"},0),/destroyed/);
 console.log("Mafia dealer sequence: deal markers, card ownership, cancellation, failure recovery and teardown verified.");
})().catch(error=>{console.error(error);process.exitCode=1;});
