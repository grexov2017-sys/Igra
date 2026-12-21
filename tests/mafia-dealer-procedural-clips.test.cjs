"use strict";
const assert=require("node:assert/strict");
const factory=require("../projects/mafia-shared/dealer-procedural-clips.js");
class Quaternion{
 constructor(x=0,y=0,z=0,w=1){this.x=x;this.y=y;this.z=z;this.w=w;}
 clone(){return new Quaternion(this.x,this.y,this.z,this.w);}
 setFromAxisAngle(axis,angle){const half=angle/2,s=Math.sin(half);this.x=axis.x*s;this.y=axis.y*s;this.z=axis.z*s;this.w=Math.cos(half);return this;}
 multiply(q){const x=this.x,y=this.y,z=this.z,w=this.w;this.x=x*q.w+w*q.x+y*q.z-z*q.y;this.y=y*q.w+w*q.y+z*q.x-x*q.z;this.z=z*q.w+w*q.z+x*q.y-y*q.x;this.w=w*q.w-x*q.x-y*q.y-z*q.z;return this;}
 slerp(q,t){this.x+=(q.x-this.x)*t;this.y+=(q.y-this.y)*t;this.z+=(q.z-this.z)*t;this.w+=(q.w-this.w)*t;return this;}
}
class Track{constructor(name,times,values){this.name=name;this.times=times;this.values=values;}}
class Clip{constructor(name,duration,tracks){this.name=name;this.duration=duration;this.tracks=tracks;}}
class Group{constructor(){this.children=[];this.visible=true;this.position={set:(...v)=>{this.position.values=v;}};this.rotation={set:(...v)=>{this.rotation.values=v;}};}
 add(child){this.children.push(child);child.parent=this;}
 remove(child){this.children=this.children.filter(x=>x!==child);child.parent=null;}
}
class Mesh{constructor(geometry,material){this.geometry=geometry;this.material=material;this.position={z:0};this.name="";}}
function resource(){return {disposed:false,dispose(){this.disposed=true;}};}
function makeRig(){
 const names=["Bip01 R UpperArm","Bip01 R Forearm","Bip01 R Hand","Bip01 R Finger0","Bip01 R Finger01","Bip01 R Finger02"];
 for(let i=1;i<=4;i++)names.push("Bip01 R Finger"+i,"Bip01 R Finger"+i+"1","Bip01 R Finger"+i+"2");
 const bones={};names.forEach(name=>bones[name]={name,quaternion:new Quaternion(),children:[],add(child){this.children.push(child);child.parent=this;},remove(child){this.children=this.children.filter(x=>x!==child);child.parent=null;}});
 return {bones,clips:[]};
}
const THREE={
 Quaternion,Vector3:class{constructor(x,y,z){this.x=x;this.y=y;this.z=z;}},
 QuaternionKeyframeTrack:Track,AnimationClip:Clip,Group,Mesh,
 BoxGeometry:class{constructor(...args){this.args=args;Object.assign(this,resource());}},
 PlaneGeometry:class{constructor(...args){this.args=args;Object.assign(this,resource());}},
 MeshStandardMaterial:class{constructor(args){this.args=args;Object.assign(this,resource());}},
 MeshBasicMaterial:class{constructor(args){this.args=args;Object.assign(this,resource());}}
};
const rig=makeRig(),created=factory.create(THREE,rig);
assert.equal(created.clips.length,6);
assert.deepEqual(created.clips.map(x=>x.name),["DealReach","DealGrip","DealLift","DealExtend","DealRelease","DealReturn"]);
assert.deepEqual(Object.keys(created.phaseClips),["REACH_DECK","GRIP_CARD","LIFT_CARD","DEAL_TO_SEAT","RELEASE_CARD","RETURN_TO_IDLE"]);
for(const clip of created.clips){
 assert.ok(clip.duration>0);
 assert.equal(clip.tracks.length,rig.bones?Object.keys(rig.bones).length:0);
 for(const track of clip.tracks){assert.ok(track.name.endsWith(".quaternion"));assert.equal(track.times.length,3);assert.equal(track.values.length,12);}
}
assert.ok(created.card,"a visible card prop is authored for the dealer hand");
assert.equal(created.card.visible,false);
created.attachCard();assert.equal(created.card.visible,true);
created.releaseCard();assert.equal(created.card.visible,false);
created.attachCard();created.restoreCard();assert.equal(created.card.visible,false);
const geometriesAndMaterials=created.card.children.flatMap(mesh=>[mesh.geometry,mesh.material]);
created.dispose();created.dispose();
assert.equal(created.card.parent,null);
assert.ok(geometriesAndMaterials.every(x=>x.disposed),"card prop resources are disposed exactly once");
assert.throws(()=>factory.create(THREE,{bones:{},clips:[]}),/missing bones/);
console.log("Mafia procedural dealer clips: six linked skeletal phases, finger curl tracks, hand-held card visibility and resource cleanup verified.");
