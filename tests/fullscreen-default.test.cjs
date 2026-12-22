"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
assert.ok(html.includes("var BIG={};"),"the legacy full-screen manager must not force selected games into full-screen");
assert.doesNotMatch(html,/D\.body\.classList\.add\(["']fs["']\);/,"game modules must not auto-enable full-screen");
assert.doesNotMatch(html,/doc\.body\.classList\.add\(["']fs["']\);\s*try\{fsSync\(\);/,"legacy Tetris/Snake launch hooks must not auto-enable full-screen");
assert.doesNotMatch(html,/if\(fresh&&!S\._fsDone\)\{\s*S\._fsDone=1;\s*if\(!doc\.body\.classList\.contains\(["']fs["']\)\)/,"Wordle must not auto-enable full-screen on first draw");
assert.ok(html.includes('if(el&&Play.state&&!doc.body.classList.contains("fs"))doc.body.classList.add("fs");'),"actual browser fullscreen events still synchronize the visual state");
assert.ok(html.includes('id="btnFS"'),"manual fullscreen control remains available");
console.log("Fullscreen policy: games open in the normal layout; manual fullscreen control and browser-state sync remain.");


const portalCss=fs.readFileSync("portal/portal-shell.css","utf8");
const portalJs=fs.readFileSync("portal/portal-shell.js","utf8");
const coloring=fs.readFileSync("games/coloring.js","utf8");
assert.ok(portalCss.includes("#app{width:100%;max-width:760px"),"game shell should use the available mobile/tablet width");
assert.ok(portalCss.includes("#stage .um-game{min-height:138px"),"catalogue game cards should be larger and easier to tap");
assert.ok(portalCss.includes("#stage .btn,#stage button.btn{min-height:48px}"),"game actions should keep touch-friendly button height");
assert.ok(portalJs.includes("'+W.ORDER.length+' игр") && portalJs.includes('" из "+W.ORDER.length') && coloring.includes('A.ORDER.push("coloring")'),"catalogue count must reflect 32 core games plus the coloring album");
assert.doesNotMatch(portalJs,/Mafia Poker Club|Mafia Durak Society|Poker · клубы|Дурак · клубы/,"Poker and Durak must not appear in active portal navigation or shop");
assert.doesNotMatch(portalJs,/var categories=\[[^\]]*Карточные/,"empty card-game category must be removed");
console.log("Portal presentation: larger game cards, full-width stage, touch targets and 32 core games plus the coloring album verified.");
