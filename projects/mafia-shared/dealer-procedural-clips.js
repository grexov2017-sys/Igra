(function(root){
"use strict";
function create(THREE,rig,options){
 options=options||{};
 if(!THREE||typeof THREE.AnimationClip!=="function"||typeof THREE.QuaternionKeyframeTrack!=="function"||typeof THREE.Quaternion!=="function")throw new TypeError("Three.js animation clip, quaternion and quaternion track APIs are required");
 if(!rig||!rig.bones||!Array.isArray(rig.clips))throw new TypeError("a loaded dealer rig with bones and clips is required");
 var required=["Bip01 R UpperArm","Bip01 R Forearm","Bip01 R Hand"],bones=rig.bones;
 function getBone(name){return bones[name]||bones[String(name).replace(/[\\s_]+/g,"").toLowerCase()];}
 var missing=required.filter(function(name){return !getBone(name);});
 if(missing.length)throw new Error("dealer procedural deal rig is missing bones: "+missing.join(", "));
 var tracked=required.concat([
  "Bip01 R Finger0","Bip01 R Finger01","Bip01 R Finger02",
  "Bip01 R Finger1","Bip01 R Finger11","Bip01 R Finger12",
  "Bip01 R Finger2","Bip01 R Finger21","Bip01 R Finger22",
  "Bip01 R Finger3","Bip01 R Finger31","Bip01 R Finger32",
  "Bip01 R Finger4","Bip01 R Finger41","Bip01 R Finger42"
 ]).filter(function(name,index,array){return getBone(name)&&array.indexOf(name)===index;});
 var axis=new THREE.Vector3(0,0,1),base={};
 tracked.forEach(function(name){base[name]=getBone(name).quaternion.clone();});
 function rotation(name,angle){
  var delta=new THREE.Quaternion().setFromAxisAngle(axis,angle||0);
  return base[name].clone().multiply(delta);
 }
 function pose(upper,forearm,hand,curl){
  var result={
   "Bip01 R UpperArm":upper||0,
   "Bip01 R Forearm":forearm||0,
   "Bip01 R Hand":hand||0
  };
  ["1","2","3","4"].forEach(function(finger){
   result["Bip01 R Finger"+finger]=curl||0;
   result["Bip01 R Finger"+finger+"1"]=(curl||0)*0.72;
   result["Bip01 R Finger"+finger+"2"]=(curl||0)*0.48;
  });
  result["Bip01 R Finger0"]=(curl||0)*-0.58;
  result["Bip01 R Finger01"]=(curl||0)*-0.35;
  result["Bip01 R Finger02"]=(curl||0)*-0.2;
  return result;
 }
 var poses={
  rest:pose(0,0,0,0),
  reach:pose(-0.68,-0.72,0.12,0),
  grip:pose(-0.68,-0.72,0.12,-0.72),
  lift:pose(-0.48,-0.42,0.08,-0.72),
  deal:pose(-0.22,-0.28,-0.08,-0.72),
  release:pose(-0.22,-0.28,-0.08,0)
 };
 var transitions=[
  ["DealReach","rest","reach",0.62],
  ["DealGrip","reach","grip",0.34],
  ["DealLift","grip","lift",0.52],
  ["DealExtend","lift","deal",0.68],
  ["DealRelease","deal","release",0.32],
  ["DealReturn","release","rest",0.72]
 ];
 var clips=transitions.map(function(item){
  var name=item[0],from=poses[item[1]],to=poses[item[2]],duration=item[3],times=[0,duration*0.52,duration],tracks=[];
  tracked.forEach(function(boneName){
   var start=rotation(boneName,from[boneName]||0),end=rotation(boneName,to[boneName]||0),middle=start.clone().slerp(end,0.52),values=[];
   [start,middle,end].forEach(function(q){values.push(q.x,q.y,q.z,q.w);});
   tracks.push(new THREE.QuaternionKeyframeTrack(getBone(boneName).name+".quaternion",times,values));
  });
  return new THREE.AnimationClip(name,duration,tracks);
 });
 var hand=getBone("Bip01 R Hand"),card=null,resources=[];
 if(typeof THREE.Group==="function"&&typeof THREE.Mesh==="function"&&typeof THREE.BoxGeometry==="function"&&typeof THREE.MeshStandardMaterial==="function"&&typeof THREE.PlaneGeometry==="function"&&typeof THREE.MeshBasicMaterial==="function"){
  card=new THREE.Group();card.name="UMDealerCardProp";card.visible=false;
  var bodyGeometry=new THREE.BoxGeometry(0.062,0.088,0.002),bodyMaterial=new THREE.MeshStandardMaterial({color:0x742638,roughness:0.72,metalness:0.08});
  var faceGeometry=new THREE.PlaneGeometry(0.047,0.069),faceMaterial=new THREE.MeshBasicMaterial({color:0xf3e7c9});
  var sealGeometry=new THREE.PlaneGeometry(0.012,0.035),sealMaterial=new THREE.MeshBasicMaterial({color:0xc9a45b});
  resources=[bodyGeometry,bodyMaterial,faceGeometry,faceMaterial,sealGeometry,sealMaterial];
  var body=new THREE.Mesh(bodyGeometry,bodyMaterial);body.name="dealer-card-back";
  var face=new THREE.Mesh(faceGeometry,faceMaterial);face.position.z=0.0012;face.name="dealer-card-face";
  var seal=new THREE.Mesh(sealGeometry,sealMaterial);seal.position.z=0.0018;seal.name="dealer-card-seal";
  card.add(body);card.add(face);card.add(seal);
  card.position.set(0.075,0.012,0.028);
  card.rotation.set(0,0,0.08);
  hand.add(card);
 }
 var disposed=false;
 function attachCard(){if(card)card.visible=true;}
 function releaseCard(){if(card)card.visible=false;}
 function restoreCard(){if(card)card.visible=false;}
 function dispose(){
  if(disposed)return;disposed=true;
  if(card&&card.parent)card.parent.remove(card);
  if(!rig.isDisposed||!rig.isDisposed())resources.forEach(function(resource){if(resource&&typeof resource.dispose==="function")resource.dispose();});
  resources=[];
 }
 return {
  clips:clips,
  phaseClips:{REACH_DECK:"DealReach",GRIP_CARD:"DealGrip",LIFT_CARD:"DealLift",DEAL_TO_SEAT:"DealExtend",RELEASE_CARD:"DealRelease",RETURN_TO_IDLE:"DealReturn"},
  card:card,attachCard:attachCard,releaseCard:releaseCard,restoreCard:restoreCard,dispose:dispose,
  getTrackedBones:function(){return tracked.slice();}
 };
}
var api={create:create};
if(typeof module!=="undefined"&&module.exports)module.exports=api;
if(root)root.UMDealerProceduralClips=api;
})(typeof window!=="undefined"?window:null);
