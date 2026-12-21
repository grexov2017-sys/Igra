"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
const bankStart=html.indexOf("var CROSS_BANK=[");
const bankEnd=html.indexOf("];",bankStart)+2;
const buildStart=html.indexOf("function crossBuild(n,pool,R)",bankEnd);
const objectStart=html.indexOf("G.cross={",buildStart);
const genStart=html.indexOf("gen:function(c){",objectStart);
const wordAtStart=html.indexOf("wordAt:function(S,r,c,dir){",genStart);
const focusStart=html.indexOf("focusSel:function(S){",wordAtStart);
const doneStart=html.indexOf("checkDone:function(S){",focusStart);
const revealStart=html.indexOf("revealWord:function(S){",doneStart);
assert.ok(bankStart>=0&&bankEnd>bankStart&&buildStart>bankEnd&&objectStart>buildStart&&genStart>objectStart&&wordAtStart>genStart&&focusStart>wordAtStart&&doneStart>focusStart&&revealStart>doneStart);
const bankSrc=html.slice(bankStart,bankEnd);
const helpers=html.slice(buildStart,objectStart);
const genBody=html.slice(genStart+"gen:function(c){".length,wordAtStart).trim().replace(/,\s*$/,"").replace(/\}\s*$/,"");
const wordAtBody=html.slice(wordAtStart+"wordAt:function(S,r,c,dir){".length,focusStart).trim().replace(/},\s*$/,"");
const doneBody=html.slice(doneStart+"checkDone:function(S){".length,revealStart).trim().replace(/},\s*$/,"");
const hashStart=html.indexOf("function hash(s)");
const hashEnd=html.indexOf("function tierOf(",hashStart);
const hashHelpers=html.slice(hashStart,hashEnd);
const clampStart=html.indexOf("function clamp(v");
const clampEnd=html.indexOf("function esc(",clampStart);
const deps=new Function(html.slice(clampStart,clampEnd)+hashHelpers+"return {clamp:clamp,rngOf:rngOf,seedOf:seedOf,hash:hash};")();
const bank=new Function(bankSrc+"return CROSS_BANK;")();
assert.ok(bank.length>50,"crossword dictionary loaded");
const core=new Function("CROSS_BANK","clamp","rngOf","seedOf","hash","return (function(){"+helpers+"return {crossBuild:crossBuild,crossNumber:crossNumber};})();")(
bank,deps.clamp,deps.rngOf,deps.seedOf,deps.hash);
const ledger={add(){}};
const gen=new Function("clamp","rngOf","seedOf","hash","CROSS_BANK","crossBuild","crossNumber","Ledger","Date",
"return function(c){"+genBody+"};")(
deps.clamp,deps.rngOf,deps.seedOf,deps.hash,bank,core.crossBuild,core.crossNumber,ledger,Date);
const wordAt=new Function("return function(S,r,c,dir){"+wordAtBody+"};")();
let wins=0,clears=0;
const checkDone=new Function("clearInterval","FX","Play","fmtTime","plural",
"return function(S){"+doneBody+"};")(()=>{clears++;},{confetti(){}},{win(){wins++;}},()=>"0:01",n=>"слов");
let checked=0,totalWords=0;
for(let level=1;level<=3000;level++){
 const diff=(level-1)%3,t=(level-1)/2999;
 const S=gen({level,t,diff,variant:0});
 assert.ok(S.rows>=1&&S.cols>=1&&S.rows<=18&&S.cols<=18);
 assert.equal(S.grid.length,S.rows);assert.equal(S.user.length,S.rows);
 for(let r=0;r<S.rows;r++){assert.equal(S.grid[r].length,S.cols);assert.equal(S.user[r].length,S.cols);assert.ok(S.user[r].every(x=>x===""));}
 assert.ok(S.words.length>=1&&S.words.length<=12);
 assert.ok(S.across.length+S.down.length>=1);
 for(const w of S.words){
  assert.ok(w.num>0,"every placed word receives a crossword number");
  assert.equal(S.numMap[w.r+","+w.c],w.num);
  for(let i=0;i<w.w.length;i++){
   const r=w.hor?w.r:w.r+i,c=w.hor?w.c+i:w.c;
   assert.equal(S.grid[r][c],w.w[i],"placed word letters match grid");
   assert.equal(wordAt(S,r,c,w.hor?"a":"d"),w,"wordAt resolves cells to the correct clue");
  }
  if(w.hor)assert.ok(S.across.some(x=>x.num===w.num&&x.r===w.r&&x.c===w.c&&x.len===w.w.length));
  else assert.ok(S.down.some(x=>x.num===w.num&&x.r===w.r&&x.c===w.c&&x.len===w.w.length),"missing down clue at level "+level+": "+JSON.stringify(w)+" candidates="+JSON.stringify(S.down.filter(x=>x.num===w.num)));
 }
 for(const row of S.grid)for(const ch of row)assert.ok(ch===null||/^[А-ЯЁ]$/.test(ch));
 totalWords+=S.words.length;checked++;
}
const sample=gen({level:20,t:19/2999,diff:1,variant:0});
const S={rows:sample.rows,cols:sample.cols,grid:sample.grid,user:sample.user.map(row=>row.slice()),words:sample.words,tmr:17,t0:Date.now()};
checkDone(S);assert.equal(wins,0,"incomplete answers do not win");
S.user=S.grid.map(row=>row.map(ch=>ch===null?"":ch));
checkDone(S);assert.equal(wins,1);assert.equal(clears,1);
console.log("Crossword: "+checked+" campaign grids verified; "+totalWords+" placed words; clues, numbering, intersections, blank input grid, word lookup and completion checked.");
