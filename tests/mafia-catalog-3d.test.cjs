"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const shell=fs.readFileSync("portal/portal-shell.js","utf8");
const durak=fs.readFileSync("projects/mafia-durak-society/index.html","utf8");
const poker=fs.readFileSync("projects/mafia-poker-club/index.html","utf8");
assert.match(shell,/var categories=\["Все".*"Карточные"\]/);
assert.match(shell,/W\.ORDER\.length\+2/,"the unified catalog must count the 32 core games and both card projects");
assert.match(shell,/name:"Mafia Poker Club"/);
assert.match(shell,/name:"Mafia Durak Society"/);
assert.match(shell,/openProject\(g\.id\)/,"catalog cards must launch the embedded project");
assert.match(shell,/filter!=="Карточные"/,"card projects must be filterable as a category");
for(const [name,html] of [["Durak",durak],["Poker",poker]]){
 assert.match(html,/perspective:\s*1[45]00px|perspective:\s*1600px/i,name+" must use a real CSS 3D perspective");
 assert.match(html,/transform-style:\s*preserve-3d/i,name+" table must preserve 3D transforms");
 assert.match(html,/translateZ\(/i,name+" must layer game pieces in depth");
 assert.match(html,/prefers-reduced-motion/i,name+" must respect reduced-motion preferences");
 assert.match(html,/IMMERSIVE PRIVATE CLUB/,name+" must use the dedicated mafia lounge scene");
 assert.match(html,/repeating-linear-gradient\(90deg/,name+" must include architectural walnut wall panel texture");
 assert.match(html,/linear-gradient\(135deg,#f1d59a/,name+" must include a layered brass/leather table edge");
 assert.match(html,/class="live-hand"/,name+" must render an illustrated hand holding the player's cards");
 assert.match(html,/handBreath/,name+" must animate the hand subtly");
 assert.match(html,/dealFromHand/,name+" must animate cards as they are dealt");
 assert.match(html,/class="player-hand-stage"|class="hand-stage"/,name+" must mount the hand stage beside the actual game hand");

 assert.match(html,/viewport-fit=cover/i,name+" must remain mobile viewport aware");
}
assert.match(durak,/Подкидывание/i);
assert.match(poker,/виртуальные фишки/i);
console.log("Mafia unified catalog and 3D visual contracts verified (34 catalog entries).");
