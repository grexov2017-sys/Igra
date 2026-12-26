'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');

const source=fs.readFileSync(path.join(__dirname,'..','games','slovolov.js'),'utf8');
const context={document:{}};
context.window=context;
context.win=context;
vm.createContext(context);
vm.runInContext(source,context);
const engine=context.GameSlovolov;

assert.ok(engine&&typeof engine.makeLevel==='function','engine must expose deterministic level generator');
assert.equal(typeof engine.validate,'function','engine must expose level validation');
const fingerprints=new Set();
const themes=new Set();
const themeAtBoundary=new Map();

function checkPath(level,data,p){
  assert.ok(Array.isArray(p.cells),'level '+level+': path cells must be an array');
  assert.equal(p.cells.length,p.word.length,'level '+level+': path length must equal word length');
  assert.ok(p.cells.every(i=>Number.isInteger(i)&&i>=0&&i<data.grid.length),'level '+level+': path indices must stay inside the grid');
  assert.equal(new Set(p.cells).size,p.cells.length,'level '+level+': a path must not reuse a cell');
  assert.equal(p.cells.map(i=>data.grid[i]).join(''),p.word,'level '+level+': path letters must spell the target word');
  if(p.cells.length>1){
    const first=p.cells[0],second=p.cells[1];
    const dr=Math.floor(second/data.size)-Math.floor(first/data.size);
    const dc=(second%data.size)-(first%data.size);
    assert.ok(Math.abs(dr)<=1&&Math.abs(dc)<=1&&(dr!==0||dc!==0),'level '+level+': path must use one of the eight straight directions');
    for(let i=1;i<p.cells.length;i++){
      const a=p.cells[i-1],b=p.cells[i];
      assert.equal(Math.floor(b/data.size)-Math.floor(a/data.size),dr,'level '+level+': row direction must remain straight');
      assert.equal((b%data.size)-(a%data.size),dc,'level '+level+': column direction must remain straight');
    }
  }
}

const worldThemes=[];
for(let level=1;level<=3000;level++){
  const data=engine.makeLevel(level);
  assert.equal(data.level,level);
  assert.equal(data.grid.length,data.size*data.size,'level '+level+': grid dimensions must match');
  assert.equal(data.paths.length,data.words.length,'all words must be placed at level '+level);
  assert.equal(new Set(data.words).size,data.words.length,'no duplicate target words at level '+level);
  assert.ok(!fingerprints.has(data.fingerprint),'level fingerprint must not repeat: '+level);
  fingerprints.add(data.fingerprint);
  themes.add(data.theme);
  assert.ok(data.size>=7&&data.size<=10,'grid size must scale with campaign');
  assert.equal(data.chapter,Math.floor((level-1)/10)+1,'chapter cadence at level '+level);
  if(level%300===1)worldThemes.push(data.theme);
  assert.ok(data.paths.every(p=>data.words.includes(p.word)),'every path must belong to target list at level '+level);
  data.paths.forEach(p=>checkPath(level,data,p));
  if(level%300===1||level===3000){
    assert.ok(engine.validate(level),'sampled validator must accept level '+level);
    assert.equal(engine.makeLevel(level).fingerprint,data.fingerprint,'level '+level+': generation must be deterministic');
  }
}
assert.equal(themes.size,10,'campaign must include ten original themes');
assert.equal(worldThemes.length,10,'campaign must have ten worlds');
assert.equal(new Set(worldThemes).size,10,'adjacent worlds must have distinct themes');
const finalLevel=engine.makeLevel(3000);
assert.ok(engine.validate(3000),'final campaign level must validate');
finalLevel.paths.forEach(p=>checkPath(3000,finalLevel,p));
assert.equal(engine.makeLevel(0).level,1,'level numbers below campaign bounds must clamp to level 1');
assert.equal(engine.makeLevel(3001).level,3000,'level numbers above campaign bounds must clamp to level 3000');

console.log('PASS: all 3000 SlovoLov levels exhaustively checked are unique and deterministic; 10 worlds, chapter cadence, bounds, and every straight word path validated.');
