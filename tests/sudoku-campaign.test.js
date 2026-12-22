"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const html = fs.readFileSync("Hello World.html", "utf8");
const countStart = html.indexOf("function sdCount(", 300000);
const validStart = html.indexOf("function sdValid(", countStart);
const gameStart = html.indexOf("G.sudoku={\ngen:function(c){", validStart);
const gameEnd = html.indexOf("},\npush:function(S,r,c)", gameStart);
assert.ok(countStart >= 0 && validStart > countStart && gameStart > validStart && gameEnd > gameStart,
  "Sudoku generator and solution counter must exist");
const source = html.slice(countStart, validStart) + html.slice(gameStart, gameEnd + 1) + "};";
const result = new Function("assert", `
function clamp(v,a,b){return v<a?a:v>b?b:v;}
function hash(s){var h=2166136261>>>0;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function rngOf(seed){var a=(seed>>>0)||1;function f(){a|=0;a=(a+0x6D2B79F5)|0;var t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;}return{f:f,int:function(l,h){return l+Math.floor(f()*(h-l+1));},pick:function(x){return x[Math.floor(f()*x.length)];},chance:function(p){return f()<p;},shuffle:function(x){var c=x.slice();for(var i=c.length-1;i>0;i--){var j=Math.floor(f()*(i+1)),t=c[i];c[i]=c[j];c[j]=t;}return c;}};}
function seedOf(l,t,x){return hash("um16|"+l+"|"+t+"|"+(x||0));}
function tierOf(l){return clamp((l-1)/3000,0,1);}
function hrNow(){return Date.now();}
var UMX={HW:{weak:false}},Ledger={add:function(){}},G={};
` + source + `
var stats={levels:0,minGivens:81,maxGivens:0,avgGivens:0,byDifficulty:{}};
for(var diff=0;diff<3;diff++){
  for(var lv=1;lv<=3000;lv++){
    var S=G.sudoku.gen({level:lv,t:tierOf(lv),diff:diff,variant:0});
    var puzzle=S.grid.flat(),solution=S.solution.flat(),givens=puzzle.filter(Boolean).length;
    assert.equal(puzzle.length,81,"Puzzle must contain 81 cells");
    assert.equal(solution.length,81,"Solution must contain 81 cells");
    assert.ok(solution.every(function(v){return Number.isInteger(v)&&v>=1&&v<=9;}),"Solution digits must be 1–9");
    for(var row=0;row<9;row++){
      var vals=solution.slice(row*9,row*9+9);
      assert.equal(new Set(vals).size,9,"Invalid solution row at level "+lv);
      var col=[];for(var rr=0;rr<9;rr++)col.push(solution[rr*9+row]);
      assert.equal(new Set(col).size,9,"Invalid solution column at level "+lv);
    }
    for(var br=0;br<3;br++)for(var bc=0;bc<3;bc++){
      var block=[];for(var y=0;y<3;y++)for(var x=0;x<3;x++)block.push(solution[(br*3+y)*9+bc*3+x]);
      assert.equal(new Set(block).size,9,"Invalid 3x3 block at level "+lv);
    }
    assert.ok(puzzle.every(function(v,i){return !v||v===solution[i];}),"Puzzle clues conflict with solution at level "+lv);
    assert.equal(sdCount(puzzle,2),1,"Puzzle must have exactly one solution at level "+lv+" difficulty "+diff);
    stats.levels++;stats.avgGivens+=givens/9000;stats.minGivens=Math.min(stats.minGivens,givens);stats.maxGivens=Math.max(stats.maxGivens,givens);
    stats.byDifficulty[diff]=(stats.byDifficulty[diff]||0)+1;
  }
}
return stats;
`)(assert);
assert.equal(result.levels,9000,"All 3,000 levels at all three difficulty settings must be checked");
console.log("Sudoku campaign: 9,000 puzzles verified; all have valid complete solutions and exactly one solution.",result);
