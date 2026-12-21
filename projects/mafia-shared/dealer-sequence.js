(function(root){
"use strict";
function createDealerSequence(adapter,options){
 adapter=adapter||{};
 options=options||{};
 var state="IDLE",generation=0,destroyed=false,attached=null;
 var onState=typeof options.onState==="function"?options.onState:function(){};
 var onMarker=typeof options.onMarker==="function"?options.onMarker:function(){};
 var phases=[
  {state:"REACH_DECK"},
  {state:"GRIP_CARD",marker:"grip"},
  {state:"LIFT_CARD"},
  {state:"DEAL_TO_SEAT"},
  {state:"RELEASE_CARD",marker:"release"},
  {state:"RETURN_TO_IDLE"}
 ];
 function setState(next,context){state=next;onState(next,context||{});}
 function restore(context){
  if(attached){
   try{if(typeof adapter.restoreCard==="function")adapter.restoreCard(attached.card,attached.seat,context||{});}catch(e){}
   attached=null;
  }
 }
 function cancel(){
  generation++;
  try{if(typeof adapter.stop==="function")adapter.stop();}catch(e){}
  restore({reason:"cancelled"});
  if(!destroyed)setState("IDLE",{cancelled:true});
 }
 async function deal(card,seat){
  if(destroyed)throw new Error("dealer sequence destroyed");
  if(!card||seat===undefined||seat===null)throw new TypeError("card and seat are required");
  cancel();
  var token=generation,context={card:card,seat:seat};
  try{
   for(var i=0;i<phases.length;i++){
    if(destroyed||token!==generation)throw new Error("dealer sequence cancelled");
    var phase=phases[i],marked=false;
    setState(phase.state,context);
    if(typeof adapter.animate==="function"){
     await adapter.animate(phase.state,{
      card:card,seat:seat,
      markers:phase.marker?[phase.marker]:[],
      mark:function(name){
       if(destroyed||token!==generation)return;
       if(!phase.marker||name!==phase.marker)throw new Error("unexpected dealer marker: "+name);
       if(marked)throw new Error("duplicate dealer marker: "+name);
       marked=true;
       if(name==="grip"){
        if(typeof adapter.attachCard==="function")adapter.attachCard(card,seat,context);
        attached={card:card,seat:seat};
       }else if(name==="release"){
        if(typeof adapter.releaseCard==="function")adapter.releaseCard(card,seat,context);
        attached=null;
       }
       onMarker(name,context);
      }
     });
    }
    if(phase.marker&&!marked)throw new Error("missing dealer marker: "+phase.marker);
   }
   if(destroyed||token!==generation)throw new Error("dealer sequence cancelled");
   setState("IDLE",context);
   return {ok:true,state:state,card:card,seat:seat};
  }catch(error){
   if(token===generation){restore({reason:"failed",error:error});setState("IDLE",{error:error});}
   throw error;
  }
 }
 function destroy(){
  if(destroyed)return;
  cancel();destroyed=true;
  try{if(typeof adapter.dispose==="function")adapter.dispose();}catch(e){}
 }
 return {
  deal:deal,cancel:cancel,destroy:destroy,
  getState:function(){return state;},
  isDestroyed:function(){return destroyed;}
 };
}
var api={create:createDealerSequence};
if(typeof module!=="undefined"&&module.exports)module.exports=api;
if(root)root.UMDealerSequence=api;
})(typeof window!=="undefined"?window:null);
