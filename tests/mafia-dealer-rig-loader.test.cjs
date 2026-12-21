"use strict";
const assert=require("node:assert/strict");
const rigLoader=require("../projects/mafia-shared/dealer-rig-loader.js");

function fixture(){
 const calls=[];
 const hand={name:"RightHand",isBone:true};
 const forearm={name:"RightForeArm",isBone:true};
 const geometry={dispose:()=>calls.push("geometry-dispose")};
 const texture={isTexture:true,dispose:()=>calls.push("texture-dispose")};
 const material={map:texture,normalMap:texture,dispose:()=>calls.push("material-dispose")};
 const skeleton={bones:[hand,forearm],dispose:()=>calls.push("skeleton-dispose")};
 const mesh={name:"DealerMesh",isMesh:true,isSkinnedMesh:true,skeleton,geometry,material};
 const scene={traverse(fn){[hand,forearm,mesh].forEach(fn);}};
 const gltf={scene,animations:[{name:"Idle"},{name:"Walk"}]};
 class Mixer{
  constructor(root){this.root=root;calls.push("mixer-create");}
  stopAllAction(){calls.push("stop-actions");}
  uncacheRoot(root){assert.equal(root,scene);calls.push("uncache");}
 }
 return {calls,scene,gltf,hand,forearm,THREE:{AnimationMixer:Mixer},loader:{loadAsync:async path=>{calls.push("load:"+path);return gltf;}}};
}
(async function(){
 const f=fixture();
 const loader=rigLoader.create(f.THREE,()=>f.loader);
 assert.equal(loader.isLocalAsset("assets/dealer.glb"),true);
 for(const unsafe of ["https://example.com/dealer.glb","//cdn.example/dealer.glb","/absolute/dealer.glb","data:model/gltf-binary;base64,abc","../outside.glb","assets/../../outside.glb","assets\\..\\outside.glb","assets\\\\..\\\\outside.glb","assets/%2e%2e/outside.glb","assets/%5c%5coutside.glb","./dealer.glb","%2e%2e/outside.glb","assets/%2e%2e/outside.glb","assets%2f..%2foutside.glb","javascript:alert(1)"])assert.equal(loader.isLocalAsset(unsafe),false,"remote/absolute/data asset must be rejected");
 await assert.rejects(loader.load("https://cdn.invalid/model.glb"),/bundled relative/);
 const rig=await loader.load("assets/dealer.glb",{requiredBones:["RightHand","RightForeArm"],requiredClips:["Idle"]});
 assert.equal(rig.scene,f.scene);
 assert.equal(rig.skinnedMeshes.length,1);
 assert.equal(rig.bones.RightHand.name,"RightHand");
 assert.deepEqual(rig.clipNames,["Idle","Walk"]);
 assert.equal(f.calls[0],"load:assets/dealer.glb");
 const skeletonOnly=fixture();
 skeletonOnly.hand.isBone=false;skeletonOnly.forearm.isBone=false;
 skeletonOnly.hand.name="Bip01_R_Hand";skeletonOnly.forearm.name="Bip01_R_Forearm";
 const skeletonOnlyLoader=rigLoader.create(skeletonOnly.THREE,()=>skeletonOnly.loader);
 const skeletonOnlyRig=await skeletonOnlyLoader.load("assets/skeleton-bones.glb",{requiredBones:["Bip01 R Hand","Bip01 R Forearm"]});
 assert.equal(skeletonOnlyRig.bones["Bip01 R Hand"],skeletonOnly.hand,"source bone names with spaces must resolve to Three.js sanitized underscore names");
 assert.equal(skeletonOnlyRig.bones["Bip01_R_Hand"],skeletonOnly.hand,"runtime bone name must remain available as an exact key");
 skeletonOnlyRig.dispose();
 rig.dispose();rig.dispose();
 assert.equal(rig.isDisposed(),true);
 for(const name of ["stop-actions","uncache","skeleton-dispose","geometry-dispose","texture-dispose","material-dispose"])assert.equal(f.calls.filter(x=>x===name).length,1,"resource disposed once: "+name);

 const shared=fixture();
 const secondMesh={name:"SecondMesh",isMesh:true,isSkinnedMesh:true,skeleton:shared.gltf.scene&&shared.gltf.scene.traverse?null:null,geometry:null,material:null};
 shared.gltf.scene.traverse(function(node){if(node.name==="DealerMesh"){secondMesh.skeleton=node.skeleton;secondMesh.geometry=node.geometry;secondMesh.material=node.material;}});
 const originalTraverse=shared.gltf.scene.traverse.bind(shared.gltf.scene);
 shared.gltf.scene.traverse=function(fn){originalTraverse(fn);fn(secondMesh);};
 const sharedLoader=rigLoader.create(shared.THREE,()=>shared.loader);
 const sharedRig=await sharedLoader.load("assets/shared.glb");sharedRig.dispose();
 for(const name of ["skeleton-dispose","geometry-dispose","texture-dispose","material-dispose"])assert.equal(shared.calls.filter(x=>x===name).length,1,"shared GPU resource disposed once: "+name);

 const external=fixture();
 const animationGeometry={dispose:()=>external.calls.push("animation-geometry-dispose")};
 const animationMaterial={dispose:()=>external.calls.push("animation-material-dispose")};
 const animationScene={traverse(fn){fn({name:"Bip01",isBone:true});fn({name:"AnimationSourceMesh",isMesh:true,geometry:animationGeometry,material:animationMaterial});}};
 const animationGltf={scene:animationScene,animations:[{name:"Take 001"}]};
 const externalLoader=rigLoader.create(external.THREE,()=>({loadAsync:async path=>{external.calls.push("load:"+path);return path==="assets/dealer.glb"?external.gltf:animationGltf;}}));
 await assert.rejects(externalLoader.load("assets/dealer.glb",{animationPaths:["https://cdn.invalid/deal.glb"]}),/bundled relative paths/);
 const externalRig=await externalLoader.load("assets/dealer.glb",{animationPaths:["assets/deal.glb"],animationClipNames:[["Deal"]],requiredClips:["Idle","Deal"]});
 assert.deepEqual(externalRig.clipNames,["Idle","Walk","Deal"]);
 assert.equal(animationGltf.animations[0].name,"Take 001","source clip name is not mutated when assigning semantic aliases");
 const aliasMismatch=fixture();
 const mismatchScene={traverse(fn){fn({name:"Bip01",isBone:true});}};
 const mismatchGltf={scene:mismatchScene,animations:[{name:"Take 001"}]};
 const aliasLoader=rigLoader.create(aliasMismatch.THREE,()=>({loadAsync:async path=>path==="assets/dealer.glb"?aliasMismatch.gltf:mismatchGltf}));
 await assert.rejects(aliasLoader.load("assets/dealer.glb",{animationPaths:["assets/deal.glb"],animationClipNames:[["Deal","Extra"]]}),/alias count does not match/);
 assert.equal(externalRig.animationScenes[0],animationScene);
 externalRig.dispose();
 assert.equal(external.calls.filter(x=>x==="animation-geometry-dispose").length,1);
 assert.equal(external.calls.filter(x=>x==="animation-material-dispose").length,1);
 const invalidAnimation=fixture();
 const invalidScene={traverse(fn){fn({name:"bad",isMesh:true,geometry:{dispose:()=>invalidAnimation.calls.push("bad-animation-dispose")}});}};
 const invalidLoader=rigLoader.create(invalidAnimation.THREE,()=>({loadAsync:async path=>path==="assets/dealer.glb"?invalidAnimation.gltf:{scene:invalidScene,animations:[]}}));
 await assert.rejects(invalidLoader.load("assets/dealer.glb",{animationPaths:["assets/empty.glb"]}),/no scene or animation clips/);
 assert.ok(invalidAnimation.calls.includes("bad-animation-dispose"),"invalid animation scene must be cleaned up");
 const missingBone=fixture();
 const boneLoader=rigLoader.create(missingBone.THREE,()=>missingBone.loader);
 await assert.rejects(boneLoader.load("assets/dealer.glb",{requiredBones:["LeftHand"]}),/missing required bones: LeftHand/);
 assert.ok(missingBone.calls.includes("skeleton-dispose"),"invalid rig must release skeleton resources");
 const missingClip=fixture();
 const clipLoader=rigLoader.create(missingClip.THREE,()=>missingClip.loader);
 await assert.rejects(clipLoader.load("assets/dealer.glb",{requiredClips:["Deal"]}),/missing required clips: Deal/);
 const noSkin=fixture();
 noSkin.gltf.scene={traverse(fn){fn({isMesh:true,geometry:{dispose(){}}});}};
 const noSkinLoader=rigLoader.create(noSkin.THREE,()=>noSkin.loader);
 await assert.rejects(noSkinLoader.load("assets/not-rigged.glb"),/no skinned mesh/);
 assert.throws(()=>rigLoader.create(null,()=>{}),/AnimationMixer/);
 console.log("Mafia rig loader: offline path gate, embedded and external animation clips, semantic alias mapping, skeleton-backed bone lookup, sanitized source/runtime bone-name aliases, bone/clip validation and GPU resource disposal verified.");
})().catch(error=>{console.error(error);process.exitCode=1;});
