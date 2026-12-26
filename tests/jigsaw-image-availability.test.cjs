"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");

const source = fs.readFileSync("games/extra-games.js", "utf8");
const start = source.indexOf("G.jigsaw={");
const end = source.indexOf("G.bubbles={", start);
assert.ok(start >= 0 && end > start, "Jigsaw adapter block must exist");
const jigsaw = source.slice(start, end);

assert.match(jigsaw, /var uri="",imageReady=false;/, "Jigsaw must start without pretending a photo is loaded");
assert.match(jigsaw, /ghost\.alt="";ghost\.setAttribute\("aria-hidden","true"\)/, "A missing photo must not render broken-image alt text");
assert.match(jigsaw, /data-jigsaw-empty-state/, "The empty board must show a deliberate in-board empty state");
assert.match(jigsaw, /emptyState\.textContent="Фото ещё не загружено\. Уровень пока недоступен\."/ , "The player must see why the board has no photo");
assert.match(jigsaw, /emptyState\.style\.display="none"/, "The empty state must disappear after the real photo loads");
assert.match(jigsaw, /var probe=new Image\(\);/, "Selected photo must be preflighted by the browser");
assert.match(jigsaw, /probe\.onload=function\(\)\{if\(S\.image!==item\)return;imageReady=true;/, "Photo becomes playable only after a successful image load");
assert.match(jigsaw, /probe\.onerror=function\(\)\{if\(S\.image!==item\)return;S\.image=null;S\.imageIndex=-1;uri="";ghost\.removeAttribute\("src"\)/, "A missing photo must be rejected rather than replaced with fake artwork");
assert.match(jigsaw, /b\.disabled=!imageReady;/, "Puzzle pieces must remain disabled until a real photo loads");
assert.match(jigsaw, /if\(!imageReady\|\|!S\.image\)return;/, "A puzzle cannot be completed without a loaded photo");
assert.ok(jigsaw.includes("(imageReady?'<image href="), "Piece artwork must omit its image layer while no photo is loaded");
assert.doesNotMatch(jigsaw, /ghost\.alt="Образец изображения пазла"|fallbackUri|Встроенная иллюстрация остаётся доступной офлайн/, "Broken-image alt text and fake-image fallbacks must not return");

console.log("Jigsaw image availability: real image required before pieces can be moved or a level can be completed.");
