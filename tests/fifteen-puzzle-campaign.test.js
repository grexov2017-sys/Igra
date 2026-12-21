"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
const h0=html.indexOf("function p15h(st,n)");
const h1=html.indexOf("function p15solve(",h0);
const p0=html.indexOf("G.p15={",h1);
const g0=html.indexOf("gen:function(c){",p0);
const g1=html.indexOf("},\nmove:function(S,idx)",g0);
assert.ok(h0>=0&&h1>h0&&p0>h1&&g0>p0&&g1>g0);
const helpers=html.slice(h0,h1);
const genBody=html.slice(g0+"gen:function(c){".length,g1);
const hashSrc=html.slice(html.indexOf("function hash(s)"),html.indexOf("function tierOf(",html.indexOf("function hash(s)")));
const ctx=new Function("assert",helpers+";"+hashSrc+
"var D4=[[-1,0],[1,0],[0,-1],[0,1]];"+
"function clamp(v,a,b){return v<a?a:v>b?b:v;}"+
"return {p15h:p15h,hash:hash,rngOf:rngOf,seedOf:seedOf,D4:D4,clamp:clamp};")(assert);
const gen=new Function("clamp","rngOf","seedOf","D4","Ledger","p15h","return function(c){"+genBody+"};")(
ctx.clamp,ctx.rngOf,ctx.seedOf,ctx.D4,{add(){}},ctx.p15h);
function paritySolvable(a,n){
 let inv=0;for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++)if(a[i]&&a[j]&&a[i]>a[j])inv++;
 if(n%2)return inv%2===0;
 const rowFromBottom=n-Math.floor(a.indexOf(0)/n);
 return (inv+rowFromBottom)%2===1;
}
let checked=0,bySize={"3":0,"4":0,"5":0},minDistance=Infinity;
for(let level=1;level<=3000;level++)for(let diff=0;diff<3;diff++){
 const S=gen({level,t:(level-1)/2999,diff,variant:"campaign"});
 const n=S.n,N=n*n,a=S.t;
 assert.ok(n>=3&&n<=5,"board size in supported range");
 assert.equal(a.length,N,"correct board cell count");
 assert.equal(a.filter(x=>x===0).length,1,"exactly one blank");
 assert.deepEqual(a.slice().sort((x,y)=>x-y),Array.from({length:N},(_,i)=>i),"tiles are unique and complete");
 assert.deepEqual(S.start,a,"initial reset state matches generated board");
 assert.ok(paritySolvable(a,n),"scramble preserves solvability");
 const h=ctx.p15h(a,n);assert.ok(Number.isInteger(h)&&h>=0,"heuristic is non-negative");
 minDistance=Math.min(minDistance,h);bySize[n]++;checked++;
}
for(let level=1;level<=48;level++){
 const S=gen({level,t:(level-1)/2999,diff:level%3,variant:"solver-smoke"});
 if(S.n!==3)continue;
 const solveStart=html.indexOf("function p15solve(",h1);
 const solveEnd=html.indexOf("G.p15={",solveStart);
 const solveSrc=html.slice(solveStart,solveEnd);
 const solve=new Function("p15h","D4",solveSrc+";return p15solve;")(ctx.p15h,ctx.D4);
 const path=solve(S.t,3,140000);assert.ok(Array.isArray(path),"3x3 hint solver finds solution on sample");
 let board=S.t.slice(),blank=board.indexOf(0);
 for(const idx of path){assert.equal(Math.abs(((idx/3)|0)-((blank/3)|0))+Math.abs(idx%3-blank%3),1,"solver path only moves adjacent tile");board[blank]=board[idx];board[idx]=0;blank=idx;}
 assert.deepEqual(board,Array.from({length:8},(_,i)=>i+1).concat(0),"solver path reaches solved board");
}
console.log("Fifteen: "+checked+" campaign boards verified across 3 difficulties; all solvable, unique tiles and one blank. Sizes:",bySize,"minimum Manhattan/linear-conflict heuristic:",minDistance);
