"use strict";
const assert=require("node:assert/strict");
const adapterFactory=require("../projects/mafia-shared/dealer-rig-adapter.js");
const sequence=require("../projects/mafia-shared/dealer-sequence.js");
function fixture(){
 const listeners={};const calls=[];const clips=["Reach","Grip","Lift","Deal","Release","Return"].map(name=>({name,duration:1}));
 const mixer={
  addEventListener:(name,fn)=>{listeners[name]=fn;},
  removeEventListener:(name,fn)=>{if(listeners[name]===fn)delete listeners[name];},
  clipAction(clip){
   const action={time:0,clip,reset(){this.time=0;return this;},setLoop(){return this;},play(){calls.push("play:"+clip.name);return this;},stop(){calls.push("stop:"+clip.name);}};
   return action;
  },
  update(delta){
   const activeAction=actions[actions.length-1];
   if(!activeAction)return;
   activeAction.time+=delta;
   if(activeAction.time>=activeAction.clip.duration&&listeners.finished)listeners.finished({action:activeAction});
  },
  stopAllAction(){calls.push("stop-all");}
 };
 const actions=[];
 const original=mixer.clipAction.bind(mixer);
 mixer.clipAction=clip=>{const action=original(clip);actions.push(action);return action;};
 return {THREE:{LoopOnce:2200},rig:{mixer,clips},mixer,actions,calls,listeners};
}
(async function(){
 const f=fixture(),markers=[],cardEvents=[];
 const adapter=adapterFactory.create(f.THREE,f.rig,{
  phaseClips:{REACH_DECK:"Reach",GRIP_CARD:"Grip",LIFT_CARD:"Lift",DEAL_TO_SEAT:"Deal",RELEASE_CARD:"Release",RETURN_TO_IDLE:"Return"},
  markerAt:{grip:0.35,release:0.78},
  attachCard:(card,seat)=>cardEvents.push("attach:"+card.id+":"+seat),
  releaseCard:(card,seat)=>cardEvents.push("release:"+card.id+":"+seat),
  restoreCard:(card,seat,ctx)=>cardEvents.push("restore:"+ctx.reason)
 });
 const gripContext={markers:["grip"],mark:name=>markers.push(name)};
 const grip=adapter.animate("GRIP_CARD",gripContext);
 adapter.update(0.4);
 adapter.update(0.7);
 await grip;
 assert.deepEqual(markers,["grip"]);
 const releaseContext={markers:["release"],mark:name=>markers.push(name)};
 const release=adapter.animate("RELEASE_CARD",releaseContext);
 adapter.update(0.8);
 adapter.update(0.3);
 await release;
 assert.deepEqual(markers,["grip","release"]);
 await assert.rejects(adapter.animate("UNKNOWN",{}),/missing dealer animation/);
 const brokenMarker=adapter.animate("GRIP_CARD",{markers:["grip"],mark(){throw new Error("card attach failed");}});
 adapter.update(0.4);
 await assert.rejects(brokenMarker,/card attach failed/);
 const pending=adapter.animate("DEAL_TO_SEAT",{markers:[],mark(){}});
 adapter.stop();
 await assert.rejects(pending,/cancelled/);
 adapter.dispose();adapter.dispose();
 assert.equal(adapter.isDisposed(),true);
 adapter.update(-1);
 assert.equal(f.listeners.finished,undefined);
 assert.ok(f.calls.includes("stop-all"));
 assert.throws(()=>adapterFactory.create(null,f.rig),/THREE and a loaded dealer rig/);
 assert.throws(()=>adapterFactory.create({LoopOnce:1},{mixer:{},clips:[]}),/AnimationMixer event, clipAction and update methods/);
 const integrated=fixture(),sequenceMarkers=[],integratedCards=[];
 const integratedAdapter=adapterFactory.create(integrated.THREE,integrated.rig,{
  phaseClips:{REACH_DECK:"Reach",GRIP_CARD:"Grip",LIFT_CARD:"Lift",DEAL_TO_SEAT:"Deal",RELEASE_CARD:"Release",RETURN_TO_IDLE:"Return"},
  markerAt:{grip:0.35,release:0.78},
  attachCard:(card,seat)=>integratedCards.push("attach:"+card.id+":"+seat),
  releaseCard:(card,seat)=>integratedCards.push("release:"+card.id+":"+seat),
  restoreCard:(card,seat,ctx)=>integratedCards.push("restore:"+ctx.reason)
 });
 const flow=sequence.create(integratedAdapter,{onMarker:name=>sequenceMarkers.push(name)});
 const deal=flow.deal({id:"ace-spades"},"seat-2");
 for(let phase=0;phase<6;phase++){
  integratedAdapter.update(0.4);
  await Promise.resolve();
  integratedAdapter.update(0.7);
  await Promise.resolve();
  await Promise.resolve();
 }
 const dealt=await deal;
 assert.equal(dealt.ok,true);
 assert.equal(flow.getState(),"IDLE");
 assert.deepEqual(sequenceMarkers,["grip","release"]);
 assert.deepEqual(integratedCards,["attach:ace-spades:seat-2","release:ace-spades:seat-2"]);
 flow.destroy();
 assert.equal(flow.isDestroyed(),true);
 console.log("Mafia dealer rig adapter: clip mapping, mixer markers, completion, cancellation and teardown verified.");
})().catch(error=>{console.error(error);process.exitCode=1;});
