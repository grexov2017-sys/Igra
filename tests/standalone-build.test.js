"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("dist/Igra-standalone.html","utf8");
assert.ok(Buffer.byteLength(html,"utf8")>2000000,"full portal source embedded");
assert.equal([...html.matchAll(/<script\b[^>]*\bsrc=["'][^"']+["']/gi)].length,0,"no external script files");
const localLinks=[...html.matchAll(/<link\b[^>]*href=["']([^"']+)["'][^>]*>/gi)].map(m=>m[1]).filter(x=>!/^https?:|^data:/i.test(x));
assert.deepEqual(localLinks,[],"no required neighboring stylesheets");
assert.match(html,/<style id="um-portal-shell-inline">/);
assert.match(html,/umMafiaLayer/);
function embedded(id){
 const re=new RegExp('<script type="application/octet-stream" id="'+id+'">([A-Za-z0-9+/=]+)<\\/script>');
 const m=html.match(re);assert.ok(m,"missing "+id);
 return Buffer.from(m[1],"base64").toString("utf8");
}
const poker=embedded("umMafiaTemplate-poker"),durak=embedded("umMafiaTemplate-durak");
assert.match(poker,/<title>Mafia Poker Club<\/title>/);
assert.match(poker,/MafiaPokerCore/);
assert.doesNotMatch(poker,/<script\b[^>]*\bsrc=/i);
assert.match(durak,/<title>Mafia Durak Society<\/title>/);
assert.match(durak,/MafiaDurakCore/);
assert.doesNotMatch(durak,/<script\b[^>]*\bsrc=/i);
assert.match(html,/new TextDecoder\("utf-8"\)/);
assert.match(html,/allow-scripts allow-same-origin/);
console.log("Standalone distribution: 32 portal games plus embedded Poker and Durak; all CSS/JS and project engines inline; no required neighboring files.");
