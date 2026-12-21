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
function countSolutions(rows,cols,n){
 var rv=rows.map(function(x){return nonoVariants(x,n);}),cv=cols.map(function(x){return nonoVariants(x,n);}),nodes=0;
 function dfs(r,opts){
  if(++nodes>150000)return 2;
  if(r===n)return 1;
  var count=0;
  for(var i=0;i<rv[r].length;i++){
   var row=rv[r][i],next=[];
   for(var c=0;c<n;c++){
    var f=opts[c].filter(function(v){return v[r]===row[c];});
    if(!f.length)break;
    next[c]=f;
   }
   if(next.length!==n)continue;
   count+=dfs(r+1,next);
   if(count>=2)return 2;
  }
  return count;
 }
 return dfs(0,cv);
}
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
 if(S.logic){
   var expected=S.pic.map(function(row){return row.map(function(v){return v?1:2;});});
   assert.deepEqual(S.logic,expected,"Deduction grid must match generated picture at "+diff+"/"+level);
 }else{stats.logicUnavailable++;assert.equal(countSolutions(S.rows,S.cols,n),1,"Fallback puzzle must have exactly one solution at "+diff+"/"+level);}
 stats.levels++;stats.sizes[n]=(stats.sizes[n]||0)+1;
}
return stats;
`)(assert);
assert.equal(result.levels,9000,"All 3,000 Nonogram levels at all three difficulty settings must be checked");
assert.equal(result.invalidPictures,0,"Every Nonogram picture must be valid");
assert.equal(result.clueMismatches,0);
assert.equal(result.logicMismatches,0);
console.log("Nonogram: 9,000 puzzles have valid pictures and consistent clues.",result);
