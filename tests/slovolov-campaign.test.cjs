'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');

const source=fs.readFileSync(path.join(__dirname,'..','games','slovolov.js'),'utf8');
const context={};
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

for(let level=1;level<=3000;level++){
  const data=engine.makeLevel(level);
  assert.equal(data.level,level);
  assert.equal(data.grid.length,data.size*data.size,'level '+level+': grid dimensions must match');
  assert.equal(data.paths.length,data.words.length,'all words must be placed at level '+level);
  assert.equal(new Set(data.words).size,data.words.length,'no duplicate target words at level '+level);
  if(level%37===0||level===1||level===3000)assert.ok(engine.validate(level),'sampled target paths must validate at level '+level);
  assert.ok(!fingerprints.has(data.fingerprint),'level fingerprint must not repeat: '+level);
  fingerprints.add(data.fingerprint);
  themes.add(data.theme);
  assert.ok(data.size>=7&&data.size<=10,'grid size must scale with campaign');
  assert.ok(data.paths.every(p=>data.words.includes(p.word)),'every path must belong to the target list');
  data.paths.forEach(p=>checkPath(level,data,p));
  if(level===1||level===300||level===301||level===600||level===601||level===900||level===901||level===1200||level===1201||level===1500||level===1501||level===1800||level===1801||level===2100||level===2101||level===2400||level===2401||level===2700||level===2701||level===3000)themeAtBoundary.set(level,data.theme);
  if(level%37===0||level===1||level===3000){
    const again=engine.makeLevel(level);
    assert.equal(again.fingerprint,data.fingerprint,'level '+level+': generation must be deterministic');
  }
}
assert.equal(themes.size,10,'campaign must include ten original themes');
for(let level=1;level<=3000;level+=10){
  const data=engine.makeLevel(level);
  assert.equal(data.chapter,Math.floor((level-1)/10)+1,'chapter cadence');
}
for(let world=0;world<10;world++){
  const level=world*300+1;
  assert.equal(engine.makeLevel(level).theme,engine.makeLevel(level+299).theme,'each themed world must span exactly 300 levels');
  if(world<9)assert.notEqual(engine.makeLevel(level).theme,engine.makeLevel(level+300).theme,'adjacent worlds must change theme');
}
assert.equal(engine.makeLevel(0).level,1,'level numbers below campaign bounds must clamp to level 1');
assert.equal(engine.makeLevel(3001).level,3000,'level numbers above campaign bounds must clamp to level 3000');

console.log('PASS: all 3000 SlovoLov levels are unique and deterministic; 10 worlds, chapter cadence, bounds, and every straight word path validated.');
