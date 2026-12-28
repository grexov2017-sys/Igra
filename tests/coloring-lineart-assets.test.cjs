"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const repo=path.join(__dirname,"..");
const moduleText=fs.readFileSync(path.join(repo,"games/coloring.js"),"utf8");
const html=fs.readFileSync(path.join(repo,"Hello World.html"),"utf8");
const themes=["animals","nature","space","fantasy","sea","transport","food","city","patterns","people"];
for(const theme of themes){
  assert.ok(moduleText.includes('id:"'+theme+'"'),"source module must define "+theme);
  assert.ok(html.includes("games/coloring.js"),"main portal must load the coloring module");
}
const api={G:{},ORDER:[],META:{},DB:{get(){return{};},set(){},flushLocal(){}},Play:{},E(){}};
vm.runInNewContext(moduleText,{window:{__UM_DEBUG__:api}});
assert.ok(api.G.coloring,"coloring campaign must register its game adapter");
assert.equal(api.ORDER.includes("coloring"),true);
const make=api.G.coloring.__testMakeArt,render=api.G.coloring.__testSvgMarkup;
assert.equal(typeof make,"function");
assert.equal(typeof render,"function");
const all=new Set();
for(const theme of themes){
  for(let level=1;level<=10;level++){
    const art=make(theme,level);
    assert.ok(art.regions.length>=5,theme+" level "+level+" must contain multiple closed paint regions");
    assert.equal(art.grid.length,12);
    assert.ok(art.grid.every(row=>row.length===12));
    assert.equal(art.map.length,12);
    assert.ok(art.regions.every(r=>r.path.startsWith("M ")&&r.path.endsWith(" Z")&&r.target>=1&&r.target<=9));
    const signature=art.regions.map(r=>r.path).join("|");
    all.add(theme+":"+signature);
    const svg=render(art,null);
    assert.match(svg,/^<svg[^>]*viewBox="0 0 600 600"/);
    assert.match(svg,/stroke="#24334a"/);
    assert.match(svg,/fill="#fffdf4"/);
  }
}
assert.equal(all.size,100,"the 100 album pages must have distinct procedural region geometry");
assert.match(moduleText,/function makeArt\(cat,index\)/);
assert.match(moduleText,/function svgMarkup\(art,paint(?:,selected)?\)/);
assert.match(moduleText,/function regionsFor\(cat,index\)/);
assert.match(moduleText,/b\.onclick=function\(\)\{paintRegion\(i\);\}/);
assert.match(moduleText,/function savePaint\(S\)/);
assert.match(moduleText,/function check\(S,status\)/);
assert.match(moduleText,/Следующая раскраска в этой теме открыта/);

const sample=make("animals",1);
const numbered=render(sample,null,1);
assert.match(numbered,/<text[^>]*font-size="30"[^>]*>\d+<\/text>/,"every unfilled region must display a readable color number");
assert.match(numbered,/um-selected-hatch/,"the selected number must have a soft hatch highlight");
assert.match(moduleText,/function polylabel\(points\)/,"number labels must use a pole-of-inaccessibility placement helper");
assert.match(moduleText,/data-coloring-palette/,"the editor must expose an explicit high-contrast palette");
assert.match(moduleText,/done\+" из "\+total\+" областей/,"palette must show per-number region completion counts");
assert.match(moduleText,/data-coloring-fullscreen/,"the coloring canvas must open as a dedicated fullscreen screen");
console.log("Coloring vector scenes: 100 unique pages across 10 themes; region geometry, SVG outlines, 12x12 hit maps and campaign adapter passed.");
