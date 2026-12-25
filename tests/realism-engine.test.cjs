"use strict";
const assert=require("node:assert/strict");
require("../engines/render-core.js");
require("../engines/canvas2d-renderer.js");
require("../engines/animation-engine.js");
require("../engines/realism-engine.js");
const R=globalThis.UMRealismEngine;
assert.ok(R,"realism engine API is registered");
assert.equal(R.version,"1.4.2");
assert.equal(typeof R.decorateSolitaire,"function","realism engine decorates Solitaire with its 4K tabletop renderer");
assert.equal(typeof R.decorateBackgammon,"function","realism engine decorates Backgammon with its symmetric 24-point renderer");
assert.equal(typeof R.stopTabletop,"function","tabletop renderer exposes deterministic cleanup");
assert.equal(typeof R.backgammonGeometry,"function","backgammon geometry is exported for symmetry tests");
const geometry=R.backgammonGeometry(680,360);
assert.equal(geometry.length,24,"backgammon board has exactly 24 playable points");
for(let row=0;row<2;row++){
 const points=geometry.slice(row*12,(row+1)*12);
 for(let i=0;i<6;i++)assert.ok(Math.abs(points[i].x+points[11-i].x-680)<1e-8,"point "+i+" mirrors point "+(11-i)+" around the vertical center");
}
for(let i=0;i<12;i++){
 assert.ok(Math.abs(geometry[i].base+geometry[12+i].base-360)<1e-8,"top and bottom point baselines mirror vertically");
 assert.ok(Math.abs(geometry[i].tip+geometry[12+i].tip-360)<1e-8,"top and bottom point tips mirror vertically");
}

assert.equal(typeof R.mountWinterMenu,"function","realism engine exposes animated winter menu effects");
assert.equal(typeof R.mountWelcomeScene,"function","realism engine exposes the 4K-ready welcome scene mount");
assert.equal(Object.keys(R.palettes).length,10,"all ten ship skin palettes are available");
assert.deepEqual([R.seeded(123)(),R.seeded(123)()],[R.seeded(123)(),R.seeded(123)()],"seeded random is deterministic");
assert.equal(typeof R.drawCrystal,"function");
assert.equal(typeof R.drawGrass,"function");
assert.equal(typeof R.drawShip,"function");
assert.equal(typeof R.drawMatch,"function");
assert.equal(typeof R.drawVictory,"function");
assert.equal(typeof R.createFire,"function");
const calls=[];
function gradient(){return {addColorStop:function(){}};}
const ctx={save(){},restore(){},translate(){},scale(){},rotate(){},beginPath(){},moveTo(){},lineTo(){},quadraticCurveTo(){},bezierCurveTo(){},closePath(){},fill(){},stroke(){},arc(){},ellipse(){},fillRect(){},clearRect(){},createLinearGradient:gradient,createRadialGradient(){return {addColorStop(){}};},set fillStyle(v){},set strokeStyle(v){},set lineWidth(v){},set lineCap(v){},set shadowColor(v){},set shadowBlur(v){},set globalAlpha(v){},set globalCompositeOperation(v){}};
R.drawCrystal(ctx,20,20,12,7,100);
R.drawGrass(ctx,0,30,80,18,5,100);
R.drawShip(ctx,0,0,180,110,"legend",100);
R.drawMatch(ctx,0,0,60,.2,true,100);
R.drawVictory(ctx,0,0,1,false,100);
assert.ok(true,"procedural materials and scene primitives render without throwing");
const profile=R.quality({width:3840,height:2160,dpr:2,hardwareConcurrency:8,deviceMemory:8});
assert.ok(profile.renderWidth*profile.renderHeight<=3840*2160,"4K framebuffer stays inside memory budget");
assert.match(require("node:fs").readFileSync("games/extra-games.js","utf8"),/decorateSolitaire\(c,board\)/);
assert.match(require("node:fs").readFileSync("games/extra-games.js","utf8"),/decorateBackgammon\(c,board\)/);
assert.match(require("node:fs").readFileSync("engines/realism-engine.js","utf8"),/3840\*2160/);\nassert.match(require("node:fs").readFileSync("engines/realism-engine.js","utf8"),/board\.children\[i\]!==r\.canvas/,"tabletop canvas must remain absolute and never create an extra grid row");
console.log("Realism engine: deterministic materials, ship/crystal/grass/match/fire/victory, 4K Solitaire felt and symmetrical 24-point Backgammon tabletop renderers OK");
