"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
const tag='<script id="mtFixJS">';
const at=html.indexOf(tag);
assert.ok(at>=0,"dedicated matchstick fix matchModule exists");
const close=html.indexOf("</script>",at);
assert.ok(close>at,"matchstick matchModule script closes");
const matchModule=html.slice(at,close);
const start=matchModule.indexOf("function cl(");
const end=matchModule.indexOf("function targets(",start);
assert.ok(start>=0&&end>start,"matchstick generator helpers are extractable");
const core=matchModule.slice(start,end);
const setup=[
'var KEY="umny_mozg_matches_fix_v1",DEF={cur:1,unl:1,solved:0,streak:0,seen:{}};',
'function ld(){var o=null;try{o=JSON.parse(localStorage.getItem(KEY)||"null");}catch(e){}',
'if(!o||typeof o!=="object")o={};',
'for(var k in DEF)if(o[k]===undefined)o[k]=JSON.parse(JSON.stringify(DEF[k]));',
'if(!o.seen||typeof o.seen!=="object"||Array.isArray(o.seen))o.seen={};',
'o.cur=cl(o.cur|0||1,1,3000);o.unl=cl(Math.max(o.unl|0||1,o.cur),o.cur,3000);return o;}',
'var P=ld();function sv(){try{localStorage.setItem(KEY,JSON.stringify(P));}catch(e){}}'
].join("\n");
const runner=[
'var A=null;',
setup,
core,
'var seen={},fallback=0,kinds={};',
'for(var lv=1;lv<=3000;lv++){',
'  var st=make(lv);',
'  assert.equal(st.lv,lv,"generator preserves campaign level");',
'  assert.ok(st.cells&&st.cells.length>0,"level has visible matchstick cells");',
'  assert.ok(st.sol&&st.sol.length===st.limit,"level has a complete solution");',
'  assert.equal(read(st.cells),st.start,"rendered sticks match the advertised starting equation");',
'  assert.equal(truth(st.start),false,"starting equation is not already solved");',
'  assert.notEqual(st.start,st.target,"starting equation differs from its solution");',
'  assert.ok(simPath(st.cells,st.sol),"the advertised move sequence solves level "+lv);',
'  assert.equal(seen[st.start+"|"+st.limit],undefined,"duplicate level "+lv);',
'  seen[st.start+"|"+st.limit]=lv;',
'  if(st.start==="7-1=2")fallback++;',
'  if(st.limit>1)assert.equal(scan1(st.cells),null,"multi-move level has no one-move shortcut at "+lv);',
'  kinds[st.limit]=(kinds[st.limit]||0)+1;',
'}',
'for(var seed=1;seed<=500;seed++){var R=rg(seed),v=R(),i=R.int(23);assert.ok(v>=0&&v<1);assert.ok(i>=0&&i<23);}',
'return {count:Object.keys(seen).length,fallback:fallback,kinds:kinds,registry:Object.keys(P.seen).length};'
].join("\n");
const storage={value:null,getItem(){return this.value;},setItem(_key,value){this.value=value;}};
const result=new Function("window","document","localStorage","assert",runner)(Object.create(null),Object.create(null),storage,assert);
assert.equal(result.count,3000,"all 3000 matchstick levels are unique");
assert.equal(result.fallback,0,"no emergency scattered-stick puzzle is used");
assert.equal(result.registry,3000,"all generated levels are recorded");
const malformedStorage={value:JSON.stringify({cur:1,unl:1,solved:0,streak:0,seen:null}),getItem(){return this.value;},setItem(_key,value){this.value=value;}};
const recovered=new Function("window","document","localStorage","assert",runner.replace('var seen={},fallback=0,kinds={};','return make(1);'))(Object.create(null),Object.create(null),malformedStorage,assert);
assert.equal(recovered.mtFix,1,"malformed saved puzzle history is repaired before generating a level");
assert.ok(matchModule.includes("function buildCells(s){var o=[],i,ch;"),"stick model parser remains separate from the DOM board renderer");
assert.ok(matchModule.includes("st.hist.push({f:m.f,t:m.t});"),"hint-assisted moves store the correct destination for undo");
assert.ok(!matchModule.includes("st.hist.push({f:m.f,t:m});"),"hint history must not store the move object as a destination");
assert.ok(matchModule.includes('gen:function(c){var lv=(A&&A.Play&&A.Play.mode==="level"&&c&&c.level)?c.level:P.cur;return make(lv);}'),"level-mode launch must use the selected campaign level");
assert.ok(!html.includes("setInterval(function(){var a=shell();if(a&&a.G&&a.G.matches!==AD)install();},1500);"),"legacy Matches adapter must not overwrite the final fixed game");
console.log("Matches matchModule: 3,000 unique playable levels, valid solutions, deterministic RNG and malformed-save recovery.",result.kinds);
