"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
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
assert.ok((moduleText.match(/setProperty\("background",color,"important"\)/g)||[]).length>=2,"both coloring renderers force visible swatch fill colors");
assert.equal((moduleText.match(/setProperty\("min-width","42px","important"\)/g)||[]).length,2,"both coloring palettes keep touch-friendly swatch widths");
assert.equal((moduleText.match(/setProperty\("-webkit-text-fill-color",i===0\|\|i===5\|\|i===6\|\|i===7\|\|i===8\?"#fff":"#172033","important"\)/g)||[]).length,2,"palette number labels use deterministic high-contrast text colors");
assert.match(moduleText,/function makeRegions\(\)/);
assert.match(moduleText,/canvas\.addEventListener\("click"/);
assert.match(moduleText,/persist\(\)/);
assert.match(moduleText,/function makeOriginalLineArt\(cat,index\)/);
assert.match(moduleText,/M240 365/,"the first kitten page must have a recognizable detailed body silhouette");
assert.match(moduleText,/Q240 272 248 264/,"the kitten face must include a shaped muzzle and mouth");
assert.match(moduleText,/L240 354/,"the kitten collar must include a bell detail");
assert.match(moduleText,/var pageSvg=makeOriginalLineArt\(S\.cat,S\.index\);/,"every album page must use the redesigned original illustration generator, not the legacy recycled asset set");
assert.match(moduleText,/encodeURIComponent\(pageSvg\)/);
assert.match(moduleText,/if\(typeof A\.E\("canvas"\)\.getContext==="function"\)/);
assert.equal(html,release,"standalone release must match main HTML exactly");
const mapStart=moduleText.indexOf("var LINE_ART_ASSETS=")+"var LINE_ART_ASSETS=".length;
const mapEnd=moduleText.indexOf(";\nvar MOTIFS=",mapStart);
const map=JSON.parse(moduleText.slice(mapStart,mapEnd));
assert.ok(Object.values(map).every(Array.isArray),"each theme must expose an ordered image list");
for(const pages of Object.values(map))for(const svg of pages)assert.match(svg,/^<svg xmlns="[^"]+" width="\d+" height="\d+"/,"embedded SVGs need intrinsic dimensions");
assert.ok(Object.values(map).reduce((sum,list)=>sum+list.length,0)>=20,"the album must provide multiple original illustrations across themes");
const artStart=moduleText.indexOf("var MOTIFS=");
const artEnd=moduleText.indexOf("\nfunction drawLineArt",artStart);
const sandbox={};
vm.runInNewContext(moduleText.slice(artStart,artEnd),sandbox);
assert.deepEqual(Object.keys(sandbox.MOTIFS).sort(),themes.slice().sort(),"every category must have an original motif");
for(const theme of themes){
  const samples=[];
  for(let level=1;level<=1000;level++){
    const svg=sandbox.makeOriginalLineArt(theme,level);
    assert.match(svg,/^<svg[^>]+width="480" height="600"/);
    assert.match(svg,/stroke="#171717"/);
    assert.match(svg,/<path|<ellipse|<circle/);
    assert.ok(!svg.includes("M35 535 H445"),theme+" illustrations must not contain a detached decorative baseline");
    samples.push(svg);
  }
  assert.equal(new Set(samples).size,1000,theme+" must have 1000 deterministic scene compositions");
  assert.notEqual(sandbox.makeOriginalLineArt(theme,1),sandbox.makeOriginalLineArt(theme,11),theme+" must change its backdrop when the main subject repeats");
  assert.notEqual(sandbox.makeOriginalLineArt(theme,1),sandbox.makeOriginalLineArt(theme,101),theme+" must change its contextual object as scene cycles advance");
  assert.equal(samples[0],sandbox.makeOriginalLineArt(theme,1),"generation must be deterministic");
}
console.log("Coloring line-art assets and 10,000 composed scene variants: OK");
