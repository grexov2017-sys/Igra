"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const source=fs.readFileSync(require.resolve("../games/slovolov.js"),"utf8");
assert.match(source,/INSTALL_TRIES\+\+<300/,"Slovolov bootstrap polling must be bounded if the host API never appears");
global.window=global;
global.document=undefined;
require("../games/slovolov.js");
const core=global.GameSlovolovCore;
assert.ok(core&&typeof core.makeLevel==="function","Slovolov core must load");
assert.ok(core.bankCount>=200,"Russian word bank should be substantial");
const fingerprints=new Set();
let totalWords=0,dir8=0,maxSize=0;
for(let level=1;level<=3000;level++){
  const p=core.makeLevel(level);
  assert.equal(p.level,level);
  assert.ok(p.size>=10&&p.size<=14);
  assert.equal(p.grid.length,p.size);
  assert.ok(p.words.length>=6&&p.words.length<=10,"word count at "+level);
  assert.equal(new Set(p.words).size,p.words.length,"duplicate words at "+level);
  assert.equal(p.placed.length,p.words.length);
  for(const row of p.grid)assert.equal(row.length,p.size,"grid width at "+level);
  for(let i=0;i<p.placed.length;i++){
    const q=p.placed[i],cells=core.lineCells(p.size,q.r,q.c,q.r+q.dr*(q.word.length-1),q.c+q.dc*(q.word.length-1));
    assert.equal(cells.length,q.word.length,"placement length at "+level);
    const text=cells.map(([r,c])=>p.grid[r][c]).join("");
    assert.equal(text,q.word,"word placement mismatch at "+level);
    assert.equal(core.matchWord(p,cells),q.word,"word not recognized at "+level);
  }
  const fp=p.grid.map(r=>r.join("")).join("/")+"|"+p.words.join(",");
  assert.ok(!fingerprints.has(fp),"duplicate generated level "+level);
  fingerprints.add(fp);totalWords+=p.words.length;maxSize=Math.max(maxSize,p.size);
  if(level>=80)dir8++;
}
const sample=core.makeLevel(2500);
assert.deepEqual(core.lineCells(sample.size,0,0,2,1),[]);
assert.equal(core.matchWord(sample,[]),null);
console.log("Slovolov: 3000 deterministic campaign boards; "+totalWords+" placed words; unique layouts; grid size up to "+maxSize+".");
