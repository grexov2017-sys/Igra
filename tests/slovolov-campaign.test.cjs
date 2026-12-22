const fs=require('fs');
const vm=require('vm');
const assert=require('assert');
const source=fs.readFileSync(require('path').join(__dirname,'..','games','slovolov.js'),'utf8');
const context={};
context.win=context;
vm.createContext(context);
vm.runInContext(source,context);
const engine=context.GameSlovolov;
assert(engine&&typeof engine.makeLevel==='function','engine must expose deterministic level generator');
const fingerprints=new Set();
const themes=new Set();
for(let level=1;level<=3000;level++){
  const data=engine.makeLevel(level);
  assert.strictEqual(data.level,level);
  assert.strictEqual(data.paths.length,data.words.length,'all words must be placed at level '+level);
  assert.strictEqual(new Set(data.words).size,data.words.length,'no duplicate target words at level '+level);
  assert(engine.validate(level),'every target path must match its word at level '+level);
  assert(!fingerprints.has(data.fingerprint),'level fingerprint must not repeat: '+level);
  fingerprints.add(data.fingerprint);
  themes.add(data.theme);
  assert(data.size>=7&&data.size<=10,'grid size must scale with campaign');
  assert(data.paths.every(p=>p.cells.length===p.word.length),'each word path has exact length');
}
assert.strictEqual(themes.size,10,'campaign must include ten original themes');
for(let level=1;level<=3000;level+=10){
  const data=engine.makeLevel(level);
  assert.strictEqual(data.chapter,Math.floor((level-1)/10)+1,'chapter cadence');
}
console.log('PASS: 3000 unique SlovoLov levels, 10 themes, valid word paths, and chapter progression.');
