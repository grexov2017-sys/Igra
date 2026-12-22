"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const repo=path.join(__dirname,"..");
const moduleText=fs.readFileSync(path.join(repo,"games/coloring.js"),"utf8");
const html=fs.readFileSync(path.join(repo,"Hello World.html"),"utf8");
const release=fs.readFileSync(path.join(repo,"ru.umnymozg.igra.html"),"utf8");
const themes=["animals","nature","space","fantasy","sea","transport","food","city","patterns","people"];
const assets=["kitten","roses","owl","unicorn","dolphin","ship","strawberries","castle","butterfly","person"];
for(let i=0;i<themes.length;i++){
  const svg=fs.readFileSync(path.join(repo,"games","assets","coloring-"+assets[i]+".svg"),"utf8");
  assert.match(svg,/<svg[^>]*viewBox=/,"line-art asset must be an SVG with a viewBox");
  assert.match(svg,/<path[^>]*fill="black"/,"line-art asset must contain black outlines");
  assert.match(svg,/<rect[^>]*fill="white"/,"line-art asset must have a white coloring-page background");
  assert.ok(moduleText.includes('"'+themes[i]+'":'),"source module must map "+themes[i]);
  assert.ok(html.includes('"'+themes[i]+'":'),"standalone HTML must embed "+themes[i]);
}
assert.match(moduleText,/function drawLineArt\(S,root\)/);
assert.match(moduleText,/function makeRegions\(\)/);
assert.match(moduleText,/canvas\.addEventListener\("click"/);
assert.match(moduleText,/persist\(\)/);
assert.match(moduleText,/if\(LINE_ART_ASSETS\[S\.cat\]&&S\.index===1\)/);
assert.equal(html,release,"standalone release must match main HTML exactly");
console.log("Coloring line-art assets and embedded mobile region-fill integration: OK (10 themes)");
