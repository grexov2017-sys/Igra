'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');

const source=fs.readFileSync(path.join(__dirname,'..','games','slovolov.js'),'utf8');
const context={document:{head:null},setTimeout(){return 1;},clearTimeout(){}};
context.window=context;
context.win=context;
vm.createContext(context);
vm.runInContext(source,context);
const engine=context.GameSlovolov;

assert.ok(engine&&typeof engine.init==='function','module must expose init');
assert.equal(typeof engine.destroy,'function','module must expose destroy');
assert.equal(typeof engine.hint,'function','module must expose hint');
assert.equal(typeof engine.reflow,'function','module must expose responsive reflow');
assert.equal(typeof engine.key,'function','module must expose keyboard handling');
assert.ok(source.includes('function makeLevel('),'module must contain its deterministic level generator');
assert.ok(source.includes('function render(st)'),'module must contain the game renderer');
assert.ok(source.includes('API.init=init;API.destroy=destroy;API.hint=hint;API.reflow=reflow;API.key=key;'),'all lifecycle methods must be exported together');

console.log('PASS: SlovoLov module API exposes init/destroy/hint/reflow/key and contains the deterministic campaign generator.');
