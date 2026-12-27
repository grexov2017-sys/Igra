"use strict";
const fs=require("node:fs");
const path=require("node:path");
const assert=require("node:assert/strict");
const root=path.resolve(__dirname,"..");
const engine=fs.readFileSync(path.join(root,"engines/game-party2-3d.js"),"utf8");
const builder=fs.readFileSync(path.join(root,"scripts/build-standalone.cjs"),"utf8");
const html=fs.readFileSync(path.join(root,"Hello World.html"),"utf8");
const kinds=["gems","matches","jigsaw","snake","tetris","block","bubbles","sokoban","maze","celted"];
assert.match(engine,/root\.UMParty2Scene=\{/);
assert.match(engine,/revision:"160-party2"/);
assert.match(engine,/THREE_URL=root\.UM_THREE_MODULE_URL/);
assert.match(engine,/new T\.MeshPhysicalMaterial/);
assert.match(engine,/new T\.CanvasTexture|new T\.CanvasTexture/);
assert.match(engine,/new T\.ExtrudeGeometry/);
assert.match(engine,/new T\.CapsuleGeometry/);
assert.match(engine,/new T\.SphereGeometry/);
assert.match(engine,/new T\.CylinderGeometry/);
assert.match(engine,/requestAnimationFrame/);
assert.match(engine,/ResizeObserver/);
assert.match(engine,/renderer\.dispose\(\)/);
assert.match(engine,/renderer\.forceContextLoss\(\)/);
assert.match(engine,/function attach\(kind,S\)/);
assert.match(engine,/S\.__umP2Scene=instance/);
assert.match(engine,/G\.draw=function\(S\)/);
assert.match(engine,/G\.sync=function\(S\)/);
assert.match(engine,/pointer-events:none/);
assert.match(engine,/function getBoard\(kind,S\)/);
assert.match(engine,/function particleBurst\(/);
assert.match(engine,/function updateSnake\(/);
assert.match(engine,/function updateBubbles\(/);
assert.match(engine,/function jigsawShape\(/);
assert.match(engine,/function celticTexture\(/);
assert.match(engine,/function matchStick\(/);
assert.match(engine,/function crateModel\(/);
assert.match(engine,/function playerModel\(/);
assert.match(engine,/new T\.OctahedronGeometry/);
assert.match(engine,/new T\.IcosahedronGeometry/);
assert.match(engine,/new T\.ExtrudeGeometry\(jigsawShape/);
assert.match(engine,/new T\.CylinderGeometry\(\.48,\.48,\.18,6\)/);
assert.match(engine,/ownedMaterials\.push\(material\)/);
assert.match(engine,/target\.appendChild\(host\)/);
assert.match(engine,/el\.style\.opacity="0"/);
assert.doesNotMatch(engine,/setInterval\(/,"Party 2 rendering must use the shared animation frame loop, not a polling interval");
assert.match(engine,/requestAnimationFrame\(frame\)/);

for(const kind of kinds){
 assert.ok(engine.includes('"'+kind+'"'),"missing Party 2 scene: "+kind);
 assert.ok(engine.includes('kind==="'+kind+'"'),"missing live state adapter: "+kind);
}
for(const model of ["drawGems","drawMatches","drawJigsaw","drawSnake","drawTetris","drawBlock","drawBubbles","drawSokoban","drawMaze","drawCelted"]){
 assert.ok(engine.includes("function "+model+"("),"missing subject-specific model: "+model);
}
assert.match(builder,/const gameParty2Three=read\("engines\/game-party2-3d\.js"\)/);
assert.match(builder,/Party 2 Three\.js r160 engine/);
assert.match(html,/<script src="engines\/game-party2-3d\.js"><\/script>/);
assert.equal((html.match(/engines\/game-party2-3d\.js/g)||[]).length,1);
console.log("Party 2 Three.js r160 contract: 10 subject-specific scenes, procedural PBR textures, live state adapters, teardown and offline builder wiring.");
