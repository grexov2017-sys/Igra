"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const html=fs.readFileSync("Hello World.html","utf8");
function script(id){
  const open='<script id="'+id+'">';
  const start=html.indexOf(open),end=html.indexOf("</script>",start);
  assert.ok(start>=0&&end>start,"Wordle extension "+id+" must exist");
  return html.slice(start+open.length,end);
}
function snippet(source,from,to){
  const start=source.indexOf(from),end=source.indexOf(to,start);
  assert.ok(start>=0&&end>start,"Expected source block "+from);
  return source.slice(start,end).trim();
}
const dict=script("w5DictPro");
const server=script("w5SrvDictJS");
const dictFix=script("w5DictFix");
const quiet=script("w5QuietJS");
const noun=script("w5NounGate");
const hard=script("w5HardJS");

// Each long-lived Wordle adapter is installed once; its callback is mode-gated.
for(const [source,guard] of [
  [dict,"if(W.__w5DictPro)return;"],
  [server,"if(W.__w5SrvDict)return;"],
  [dictFix,"if(W.__w5DictFix)return;"],
  [noun,"if(W.__W5NOUN__)return;"],
  [hard,"if(W.__W5HARD)return;"]
]){
  assert.ok(source.includes(guard),"Wordle adapter must have a one-time installation guard: "+guard);
}
for(const source of [dict,server]){
  assert.ok(source.includes('var existing=acts.querySelector(\'button[title="Словарь игры"]\');'),
    "Wordle dictionary adapters must adopt an existing shared control");
  assert.ok(source.includes("if(existing){btn=existing;btn.onclick=function(){openOv();};paint();return;}"),
    "Wordle dictionary adapters must reuse rather than append a duplicate control");
}
assert.ok(dictFix.includes('var bs=acts.querySelectorAll("button"),old=acts.querySelector(\'button[title="Словарь игры"]\');'),
  "Wordle fix adapter must adopt the shared dictionary control");
assert.ok(dictFix.includes('var duplicates=acts.querySelectorAll(\'button[title="Словарь игры"]\');'),
  "Wordle fix adapter must remove stale duplicate dictionary controls");
for(const [source,mount] of [[dict,"ensureBtn"],[server,"ensureBtn"],[dictFix,"mount"]]){
  assert.match(source,/function watchStage\(fn,ms\)\{[\s\S]*?new W\.MutationObserver\(function\(\)\{fn\(\);\}\)[\s\S]*?observer\.observe\(root,\{childList:true,subtree:true\}\)[\s\S]*?return setInterval\(fn,ms\);\}/,
    "Wordle dictionary mounting should be mutation-driven, with interval fallback only for legacy browsers");
  assert.ok(source.includes("watchStage("+mount+","),"dictionary mount must be attached to the stage observer");
  assert.doesNotMatch(source,/setInterval\((?:ensureBtn|mount),/,
    "Wordle dictionary adapters must not run permanent page-wide mount polling");
  const body=snippet(source,"function watchStage(fn,ms){","function install()");
  const target={},observed=[],calls=[];
  class Observer{constructor(fn){this.fn=fn;}observe(root,options){observed.push({root,options});}}
  let intervals=0;
  const watch=new Function("W","D","setInterval",body+";return watchStage;")(
    {MutationObserver:Observer},{getElementById(){return target;},body:{}},()=>{intervals++;return 77;});
  watch(()=>calls.push("mount"),1200);
  assert.equal(calls.length,1,"observer setup should perform one initial mount");
  assert.equal(observed.length,1);
  assert.equal(observed[0].root,target);
  assert.deepEqual(observed[0].options,{childList:true,subtree:true});
  assert.equal(intervals,0,"modern browsers must not start a polling interval");
  let fallbackMs=0;
  const fallback=new Function("W","D","setInterval",body+";return watchStage;")(
    {},{getElementById(){return target;},body:{}},(fn,ms)=>{fallbackMs=ms;return 77;});
  assert.equal(fallback(()=>{},900),77,"legacy fallback should retain its interval handle");
  assert.equal(fallbackMs,900);
}
for(const source of [dict,server]){
  assert.match(source,/function ensureBtn\(\)\{\s*if\(!A\|\|A\.Play\.type!=="wordle"\)return;/,
    "dictionary button mounting must do no work outside Wordle");
}
assert.match(dictFix,/function mount\(\)\{\s*if\(!A\|\|A\.Play\.type!=="wordle"\)return;/,
  "dictionary fix mounting must do no work outside Wordle");
assert.match(noun,/function fixLive\(\)\{\s*try\{\s*if\(A\.Play\.type!=="wordle"\|\|!A\.Play\.state\)return;/);
assert.match(noun,/function badge\(\)\{\s*try\{\s*if\(A\.Play\.type!=="wordle"\)return;/);
assert.match(hard,/function cur\(\)\{var s=A\.Play\.state;return \(A\.Play\.type==="wordle"/,
  "hard-mode painter must resolve only the active Wordle state");

// The quiet adapter already has a MutationObserver. Its 350ms global scan is redundant.
assert.doesNotMatch(quiet,/setInterval\(/,"quiet-mode DOM hiding must not poll the whole page");
assert.match(quiet,/new MutationObserver\(hideDict\)\.observe\(D\.body,\{childList:true,subtree:true\}\)/);
assert.match(quiet,/function boot\(\)\{hideDict\(\);if\(quietToast\(\)\)return;if\(bootTries\+\+<300\)setTimeout\(boot,120\);\}/,
  "toast filtering should use a bounded bootstrap retry rather than a permanent interval");

// Execute the real inactive-mode guards, with DOM access set to fail if touched.
const inactiveA={Play:{type:"home",state:null,lock:false}};
const inactiveD={querySelector(){throw new Error("inactive Wordle adapter touched the DOM");}};
for(const source of [dict,server]){
  const body=snippet(source,"function ensureBtn(){","function install()");
  const ensure=new Function("A","D","btn","paint","openOv",body+";return ensureBtn;")(inactiveA,inactiveD,null,()=>{},()=>{});
  assert.doesNotThrow(()=>ensure(),"dictionary button adapter must stay idle outside Wordle");
}
{
  const body=snippet(dictFix,"function mount(){","function install()");
  const mount=new Function("A","D","btn","paint","openOv",body+";return mount;")(inactiveA,inactiveD,null,()=>{},()=>{});
  assert.doesNotThrow(()=>mount(),"dictionary fix adapter must stay idle outside Wordle");
}
{
  const body=snippet(noun,"var lastFix=0;","function allow()");
  const funcs=new Function("A","D","W","Date",body+";return {fixLive:fixLive,badge:badge};")(
    inactiveA,inactiveD,{},Date);
  assert.doesNotThrow(()=>funcs.fixLive());
  assert.doesNotThrow(()=>funcs.badge());
}
{
  const body=snippet(hard,"function cur(){","function rules(");
  const cur=new Function("A",body+";return cur;")(inactiveA);
  assert.equal(cur(),null,"hard-mode painter must not resolve a non-Wordle state");
}

// Run the real quiet adapter: no interval, one observer, bounded API bootstrap, and filtering.
const buttons=[];
const observerInstances=[];
const timeouts=[];
let intervalCount=0,nextTimeout=1;
class FakeMutationObserver{
  constructor(callback){this.callback=callback;observerInstances.push(this);}
  observe(target,options){this.target=target;this.options=options;}
}
const document={
  readyState:"complete",body:{},
  querySelectorAll(){return buttons;},
  addEventListener(){throw new Error("DOMContentLoaded should not be needed when readyState is complete");}
};
const window={MutationObserver:FakeMutationObserver,__UM_DEBUG__:null};
const context={
  window,document,MutationObserver:FakeMutationObserver,String,
  setInterval(){intervalCount++;return intervalCount;},
  clearInterval(){},
  setTimeout(fn,ms){const id=nextTimeout++;timeouts.push({id,fn,ms});return id;},
  clearTimeout(){}
};
vm.runInNewContext(quiet,context,{timeout:1000});
assert.equal(intervalCount,0,"quiet mode must not install a permanent interval");
assert.equal(observerInstances.length,1,"quiet mode must install one DOM observer");
assert.equal(observerInstances[0].options.childList,true);
assert.equal(observerInstances[0].options.subtree,true);
assert.equal(timeouts.length,1,"missing debug API should use one bounded bootstrap retry");
const toastCalls=[];
window.__UM_DEBUG__={toast(message){toastCalls.push(message);}};
timeouts.shift().fn();
assert.equal(window.__UM_DEBUG__.__w5Quiet,1,"toast filter should bind when the debug API becomes available");
assert.equal(timeouts.length,0,"successful binding should stop bootstrap retries");
const button={textContent:"📚 Словарь",style:{},attributes:{},setAttribute(name,value){this.attributes[name]=value;}};
buttons.push(button);
observerInstances[0].callback([{type:"childList"}]);
assert.equal(button.style.display,"none","new dictionary buttons should be hidden by the observer");
assert.equal(button.attributes["data-w5dict"],"1");
window.__UM_DEBUG__.toast("📚 Словарь загружен");
window.__UM_DEBUG__.toast("Обычное игровое сообщение");
assert.deepEqual(toastCalls,["Обычное игровое сообщение"],"quiet filter should suppress only dictionary notices");
assert.equal(intervalCount,0);
// The noun-only gate is stage-driven too; it must not scan the page every 700ms.
assert.ok(noun.includes("watchStage(function(){badge();fixLive();},700)"),
  "noun gate must synchronize from the stage observer");
assert.ok(!noun.includes("setInterval(function(){badge();fixLive();},700)"),
  "noun gate must not keep a permanent 700ms polling timer");
{
  const body=snippet(noun,"function watchStage(fn,ms){","function allow()");
  const target={},observed=[],calls=[];
  class Observer{constructor(fn){this.fn=fn;}observe(root,options){observed.push({root,options});}}
  let intervals=0;
  const watch=new Function("W","D","setInterval",body+";return watchStage;")(
    {MutationObserver:Observer},{getElementById(){return target;},body:{}},()=>{intervals++;return 91;});
  watch(()=>calls.push("sync"),700);
  assert.deepEqual(calls,["sync"],"noun gate should run one initial synchronization");
  assert.equal(observed.length,1);
  assert.equal(observed[0].root,target);
  assert.deepEqual(observed[0].options,{childList:true,subtree:true});
  assert.equal(intervals,0,"modern noun gate must not start a polling timer");
  let fallbackMs=0;
  const fallback=new Function("W","D","setInterval",body+";return watchStage;")(
    {},{getElementById(){return target;},body:{}},(fn,ms)=>{fallbackMs=ms;return 92;});
  assert.equal(fallback(()=>{},700),92,"legacy noun gate must preserve interval fallback");
  assert.equal(fallbackMs,700);
}
// Hard-mode controls also follow the stage lifecycle rather than scanning every 600ms.
assert.match(hard,/watchStage\(function\(\)\{/);
assert.doesNotMatch(hard,/setInterval\(function\(\)\{\s*var s=cur\(\);\s*if\(s\)paint\(s\);/,
  "hard-mode painter must not keep a page-wide polling timer");
{
  const body=snippet(hard,"function watchStage(fn,ms){","function rules(s)");
  const target={},observed=[],calls=[];
  class Observer{constructor(fn){this.fn=fn;}observe(root,options){observed.push({root,options});}}
  let intervals=0;
  const watch=new Function("W","D","setInterval",body+";return watchStage;")(
    {MutationObserver:Observer},{getElementById(){return target;},body:{}},()=>{intervals++;return 71;});
  watch(()=>calls.push("sync"),600);
  assert.deepEqual(calls,["sync"],"hard-mode adapter should perform one initial synchronization");
  assert.equal(observed.length,1);
  assert.equal(observed[0].root,target);
  assert.deepEqual(observed[0].options,{childList:true,subtree:true});
  assert.equal(intervals,0,"modern hard-mode adapter must not start a polling timer");
  let fallbackMs=0;
  const fallback=new Function("W","D","setInterval",body+";return watchStage;")(
    {},{getElementById(){return target;},body:{}},(fn,ms)=>{fallbackMs=ms;return 72;});
  assert.equal(fallback(()=>{},600),72,"legacy hard-mode adapter must preserve interval fallback");
  assert.equal(fallbackMs,600);
}
console.log("Wordle lifecycle: singleton adapters are mode-gated; quiet-mode button hiding is observer-driven with no permanent 350ms poll.");
