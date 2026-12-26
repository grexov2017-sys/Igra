"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");

const source = fs.readFileSync("games/extra-games.js", "utf8");
const start = source.indexOf("G.jigsaw={");
const end = source.indexOf("G.bubbles={", start);
assert.ok(start >= 0 && end > start, "Jigsaw adapter block must exist");
const jigsaw = source.slice(start, end);

assert.match(jigsaw, /var uri="",imageReady=false;/, "Jigsaw must start without pretending a photo is loaded");
assert.match(jigsaw, /var probe=new Image\(\);/, "Selected photo must be preflighted by the browser");
assert.match(jigsaw, /probe\.onload=function\(\)\{if\(S\.image!==item\)return;imageReady=true;/, "Photo becomes playable only after a successful image load");
assert.match(jigsaw, /probe\.onerror=function\(\)\{if\(S\.image!==item\)return;S\.image=null;S\.imageIndex=-1;uri="";ghost\.removeAttribute\("src"\)/, "A missing photo must be rejected rather than replaced with fake artwork");
assert.match(jigsaw, /b\.disabled=!imageReady;/, "Puzzle pieces must remain disabled until a real photo loads");
assert.match(jigsaw, /if\(!imageReady\|\|!S\.image\)return;/, "A puzzle cannot be completed without a loaded photo");
assert.ok(jigsaw.includes("(imageReady?'<image href="), "Piece artwork must omit its image layer while no photo is loaded");
assert.doesNotMatch(jigsaw, /fallbackUri|Встроенная иллюстрация остаётся доступной офлайн/, "The old fake-image fallback must not return");

console.log("Jigsaw image availability: real image required before pieces can be moved or a level can be completed.");
