"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
const start=html.indexOf("function patternObjectSvg(");
const end=html.indexOf("G.pattern={",start);
assert.ok(start>=0&&end>start,"pattern object illustration engine exists");
const source=html.slice(start,end);
const themes=new Function(source+";return PAT_TH;")();
assert.ok(themes.length>=20,"at least 20 illustrated object themes are available");
assert.equal(new Set(themes.map(x=>x.n)).size,themes.length,"object theme names are unique");
for(const theme of themes){
 assert.match(theme.i,/^<svg\b/,"each memory object is a standalone SVG illustration: "+theme.n);
 assert.match(theme.i,/viewBox="0 0 80 80"/,"each object has a consistent viewBox: "+theme.n);
 assert.match(theme.i,/<(?:path|circle|ellipse|rect)\b/,"each object has actual vector geometry: "+theme.n);
 assert.ok(theme.bg.startsWith("linear-gradient"),"each object has its own vivid background: "+theme.n);
}
console.log("Pattern object art: "+themes.length+" original vector objects verified.");
