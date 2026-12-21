"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
const mazeStart=html.indexOf("function mazeGen(n,R)",400000);
const mazeObj=html.indexOf("G.maze={",mazeStart);
const genStart=html.indexOf("gen:function(c){",mazeObj);
const moveStart=html.indexOf("move:function(S,dr,dc){",genStart);
const drawStart=html.indexOf("draw:function(S){",moveStart);
assert.ok(mazeStart>=0&&mazeObj>mazeStart&&genStart>mazeObj&&moveStart>genStart&&drawStart>moveStart);
const helpers=html.slice(mazeStart,mazeObj);
const genBody=html.slice(genStart+"gen:function(c){".length,moveStart).trim().replace(/,\s*$/,"").replace(/\}\s*$/,"");
const moveBody=html.slice(moveStart+"move:function(S,dr,dc){".length,drawStart).trim().replace(/},\s*$/,"");
const d4Start=html.indexOf("var D4=");
const d4End=html.indexOf(";",d4Start)+1;
const D4=new Function(html.slice(d4Start,d4End)+"return D4;")();
const hashStart=html.indexOf("function hash(s)");
const hashEnd=html.indexOf("function tierOf(",hashStart);
const hashHelpers=html.slice(hashStart,hashEnd);
const clampStart=html.indexOf("function clamp(v");
const clampEnd=html.indexOf("function esc(",clampStart);
const deps=new Function(html.slice(clampStart,clampEnd)+hashHelpers+"return {clamp:clamp,rngOf:rngOf,seedOf:seedOf,hash:hash};")();
const core=new Function("D4","clamp","rngOf","seedOf","hash","return (function(){"+helpers+"return {mazeGen:mazeGen,mazeDist:mazeDist,mazePath:mazePath};})();")(
D4,deps.clamp,deps.rngOf,deps.seedOf,deps.hash);
const ledger={add(){}};
const gen=new Function("clamp","rngOf","seedOf","mazeGen","mazeDist","hash","Ledger","Date",
"return function(c){"+genBody+"};")(
deps.clamp,deps.rngOf,deps.seedOf,core.mazeGen,core.mazeDist,deps.hash,ledger,Date);
let checked=0,totalOpen=0;
for(let level=1;level<=3000;level++)for(let diff=0;diff<3;diff++){
 const t=(level-1)/2999,S=gen({level,t,diff,variant:0});
 assert.ok(S.n>=11&&S.n<=21&&S.n%2===1);
 assert.equal(S.g.length,S.n);
 for(const row of S.g)assert.equal(row.length,S.n);
 for(let i=0;i<S.n;i++){assert.equal(S.g[0][i],1);assert.equal(S.g[S.n-1][i],1);assert.equal(S.g[i][0],1);assert.equal(S.g[i][S.n-1],1);}
 assert.equal(S.g[S.pr][S.pc],0);assert.equal(S.g[S.er][S.ec],0);
 const dist=core.mazeDist(S.g,S.pr,S.pc);
 assert.ok(dist[S.er][S.ec]>0);
 assert.equal(S.par,dist[S.er][S.ec],"stored minimum equals BFS distance");
 const path=core.mazePath(S.g,S.pr,S.pc,S.er,S.ec);
 assert.ok(path&&path.length===S.par+1);
 for(let i=0;i<path.length;i++){
  const [r,c]=path[i];assert.equal(S.g[r][c],0);
  if(i){const [pr,pc]=path[i-1];assert.equal(Math.abs(pr-r)+Math.abs(pc-c),1);}
 }
 let open=0,edges=0,reachable=0;
 for(let r=0;r<S.n;r++)for(let c=0;c<S.n;c++)if(S.g[r][c]===0){
  open++;
  for(const [dr,dc] of [[1,0],[0,1]])if(r+dr<S.n&&c+dc<S.n&&S.g[r+dr][c+dc]===0)edges++;
  if(dist[r][c]>=0)reachable++;
 }
 assert.equal(reachable,open,"every corridor cell is reachable");
 assert.equal(edges,open-1,"perfect maze has exactly one route between any two open cells");
 totalOpen+=open;checked++;
}
let wins=0,draws=0,cleared=0;
const G={maze:{draw(){draws++;}}},Play={state:null,win(){wins++;}};
const move=new Function("live","clearInterval","clearTimeout","Snd","vibe","G","FX","Play","plural","fmtTime","Date",
"return function(S,dr,dc){"+moveBody+"};")(
S=>Play.state===S,()=>{cleared++;},()=>{cleared++;},{tick(){}},()=>{},G,{confetti(){}},Play,()=>"шагов",()=>"0:01",Date);
const S=gen({level:42,t:41/2999,diff:1,variant:0});Play.state=S;
const path=core.mazePath(S.g,S.pr,S.pc,S.er,S.ec);
let wallDir=null;
for(const [dr,dc] of D4)if(S.g[S.pr+dr][S.pc+dc]===1){wallDir=[dr,dc];break;}
assert.ok(wallDir,"start has at least one wall");
move(S,wallDir[0],wallDir[1]);assert.equal(S.moves,0);assert.equal(S.pr,1);assert.equal(S.pc,1);
for(let i=1;i<path.length;i++)move(S,path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]);
assert.equal(S.over,true);assert.equal(S.moves,S.par);assert.equal(wins,1);assert.equal(cleared,2);
console.log("Maze: "+checked+" campaign mazes verified ("+totalOpen+" open cells); all corridors connected, tree property confirms unique routes, BFS/path minima match; wall collision and winning path tested.");
