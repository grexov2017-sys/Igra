"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const html = fs.readFileSync("Hello World.html", "utf8");
const runsStart = html.indexOf("function nonoRuns(", 300000);
const gameStart = html.indexOf("G.nono={\ngen:function(c){", runsStart);
const gameEnd = html.indexOf("},\nokPic:function(pic,n)", gameStart);
const okStart = html.indexOf("okPic:function(pic,n)", gameEnd);
const okEnd = html.indexOf("put:function(S,r,x,mark)", okStart);
assert.ok(runsStart >= 0 && gameStart > runsStart && gameEnd > gameStart && okEnd > okStart,
  "Nonogram generator source must exist");
const source = html.slice(runsStart, gameStart) + html.slice(gameStart, gameEnd + 1) + "," + html.slice(okStart, okEnd) + "};";
const result = new Function("assert", `
function clamp(v,a,b){return v<a?a:v>b?b:v;}
function hash(s){var h=2166136261>>>0;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function rngOf(seed){var a=(seed>>>0)||1;function f(){a|=0;a=(a+0x6D2B79F5)|0;var t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;}return{f:f,int:function(l,h){return l+Math.floor(f()*(h-l+1));},pick:function(x){return x[Math.floor(f()*x.length)];},chance:function(p){return f()<p;},shuffle:function(x){var c=x.slice();for(var i=c.length-1;i>0;i--){var j=Math.floor(f()*(i+1)),t=c[i];c[i]=c[j];c[j]=t;}return c;}};}
function seedOf(l,t,x){return hash("um16|"+l+"|"+t+"|"+(x||0));}
function tierOf(l){return clamp((l-1)/3000,0,1);}
var D4=[[-1,0],[1,0],[0,-1],[0,1]],UMX={HW:{weak:false}},Ledger={add:function(){}},G={};
` + source + `
var stats={levels:0,invalidPictures:0,clueMismatches:0,logicMismatches:0,logicUnavailable:0,sizes:{}};
for(var diff=0;diff<3;diff++)for(var level=1;level<=3000;level++){
 var S=G.nono.gen({level:level,t:tierOf(level),diff:diff,variant:0}),n=S.n;
 assert.ok(Array.isArray(S.pic)&&S.pic.length===n,"Picture height at "+diff+"/"+level);
 assert.ok(G.nono.okPic(S.pic,n),"Fallback or generated picture must have no empty/full rows or columns at "+diff+"/"+level);
 for(var r=0;r<n;r++)assert.equal(S.pic[r].length,n,"Picture width at "+diff+"/"+level);
 var rows=S.pic.map(nonoRuns),cols=[];
 for(var c=0;c<n;c++){var col=[];for(var y=0;y<n;y++)col.push(S.pic[y][c]);cols.push(nonoRuns(col));}
 assert.deepEqual(S.rows,rows,"Row clues must match picture at "+diff+"/"+level);
 assert.deepEqual(S.cols,cols,"Column clues must match picture at "+diff+"/"+level);
 assert.ok(S.logic,"Every generated Nonogram must be fully deducible at "+diff+"/"+level);
 var expected=S.pic.map(function(row){return row.map(function(v){return v?1:2;});});
 assert.deepEqual(S.logic,expected,"Deduction grid must match generated picture at "+diff+"/"+level);
 stats.levels++;stats.sizes[n]=(stats.sizes[n]||0)+1;
}
return stats;
`)(assert);
assert.equal(result.levels,9000,"All 3,000 Nonogram levels at all three difficulty settings must be checked");
assert.equal(result.invalidPictures,0,"Every Nonogram picture must be valid");
assert.equal(result.clueMismatches,0);
assert.equal(result.logicMismatches,0);
console.log("Nonogram: 9,000 puzzles have valid pictures and consistent clues.",result);


// The solved Nonogram must enter the shared victory flow, and the marathon
// victory action must persist and launch the next numbered campaign level.
const nonoStart = html.indexOf("G.nono={");
const nonoEnd = html.indexOf("/* === КОНЕЦ ЧАСТИ 4/5", nonoStart);
const nonoSource = html.slice(nonoStart, nonoEnd);
assert.ok(nonoStart >= 0 && nonoEnd > nonoStart, "Nonogram adapter boundaries must exist");
assert.match(nonoSource, /if\(G\.nono\.check\(S\)\)\{[\s\S]*?Play\.win\("Нонограмма/,
  "A correctly solved Nonogram must call the shared victory flow");

const orderMatch = html.match(/var ORDER=\[([^\]]+)\]/);
assert.ok(orderMatch && /"nono"/.test(orderMatch[1]),
  "Nonogram must be included in the numbered game campaign");
const playStart = html.indexOf("var Play={");
const playEnd = html.indexOf('on($("#winNext")', playStart);
assert.ok(playStart >= 0 && playEnd > playStart, "Shared Play campaign flow must exist");
const playFlow = html.slice(playStart, playEnd);
const nextStart = playFlow.indexOf("next:function(){");
const nextEnd = playFlow.indexOf("hint:function()", nextStart);
const nextFlow = playFlow.slice(nextStart, nextEnd);
assert.ok(nextStart >= 0 && nextEnd > nextStart, "Shared next-level handler must exist");
assert.match(nextFlow, /if\(this\.mode==="level"\)[\s\S]*?this\.startLevel\(this\.level\+1\)/,
  "Victory in marathon mode must launch the next numbered level");
assert.match(playFlow, /if\(this\.mode==="level"&&this\.level<MAXLV\)\{Save\.d\.level=this\.level\+1;Save\.put\(\);\}/,
  "A win must persist the next campaign level before it is launched");
assert.ok(html.includes('on($("#winNext"),"click",function(){Play.next();});'),
  "The visible victory action must invoke the shared next-level handler");
console.log("Nonogram solved-state → victory overlay → persisted next campaign level: OK");


// Dedicated Nonogram campaign: fixed numbered seeds, saved progress, and
// advancing only after a solved board. The ordinary 3,000-step marathon stays separate.
const coreStart = html.indexOf("var Play={");
const coreEnd = html.indexOf('on($("#winNext")', coreStart);
assert.ok(coreStart >= 0 && coreEnd > coreStart, "Shared play controller must exist");
const core = html.slice(coreStart, coreEnd);
assert.match(core, /campaign=this\.mode==="level"\|\|this\.mode==="nono"/,
  "Nonogram campaign generation must use the level-scaled deterministic seed path");
assert.match(core, /if\(t==="nono"\)\{this\.startNonoLevel\(DB\.get\("um18\.nono\.campaign\.v1",1\)\);return;\}/,
  "Opening Nonogram from the game catalog must resume its saved campaign level");
assert.match(core, /startNonoLevel:function\(n\)[\s\S]*?DB\.set\("um18\.nono\.campaign\.v1",n\)[\s\S]*?this\.make\("nono",n,0\)/,
  "Starting a Nonogram campaign level must clamp, persist and seed that exact level");
assert.match(core, /if\(this\.mode==="nono"\)this\.variant=0;else this\.variant\+\+/,
  "Restarting a Nonogram campaign level must preserve its puzzle seed");
assert.match(core, /if\(this\.mode==="nono"\)\{[\s\S]*?this\.startNonoLevel\(this\.level\+1\)/,
  "The Nonogram victory action must advance to the next numbered Nonogram level");
assert.match(core, /if\(this\.mode==="nono"&&this\.level<MAXLV\)DB\.set\("um18\.nono\.campaign\.v1",this\.level\+1\)/,
  "Winning must persist the next unlocked Nonogram level");
assert.match(core, /НоноГрам · уровень "\+this\.level\+" \/ "\+MAXLV/,
  "The Nonogram HUD must display the dedicated campaign level and progress");
assert.match(core, /this\.mode==="nono"\?\(this\.level>=MAXLV\?"🏆 В меню":"Следующий уровень →"\)/,
  "The victory screen must offer next level and end cleanly at level 3,000");
console.log("Nonogram dedicated 1–3,000 campaign: resume, deterministic retry, victory unlock and next level OK");
