"use strict";
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const src=fs.readFileSync(require("node:path").join(__dirname,"..","games","extra-games.js"),"utf8");
assert(src.includes("G.celted={"),"Celted game module must be registered");
assert(src.includes("function showVictory()")&&src.includes("Stat.win(\"celted\")"),"Celted has a dedicated victory result flow");
assert(src.includes("next.onclick=function(){if(S.level>=3000)"),"Celted progression is sequential and stops at level 3000");
assert(src.includes("levelCount:3000,generate:makeLevel"),"3000-level campaign generator must be exposed");
const a=src.indexOf("function rng(seed)"),b=src.indexOf("window.UMCeltedRules",a);
assert(a>=0&&b>a,"generator source must exist");
const code=src.slice(a,b)+";this.generate=makeLevel;";
const ctx={};vm.runInNewContext(code,ctx);
const sizes=new Set(),boards=new Set(),patterns=new Set();
for(let level=1;level<=3000;level++){
 const x=ctx.generate(level),y=ctx.generate(level);
 assert.equal(x.tiles.length,x.cells.length,"tile count at "+level);
 assert.deepEqual(Array.from(x.tiles,t=>t.id),Array.from(y.tiles,t=>t.id),"seed determinism at "+level);
 assert.equal(new Set(x.tiles.map(t=>t.id)).size,x.tiles.length,"tile permutation at "+level);
 assert.equal(new Set(x.tiles.map(t=>t.id)).size,x.tiles.length,"tile permutation at "+level);
 assert(x.tiles.some((t,i)=>t.mask!==x.target[t.id].mask)||level<20,"higher-level tiles include rotational scrambles at "+level);
 assert(x.tiles.every(t=>Number.isInteger(t.mask)&&t.mask>=0&&t.mask<64),"six-direction connection mask at "+level);
 assert(x.tiles.some((t,i)=>t.id!==i),"level must start scrambled at "+level);
 const work=x.tiles.map(t=>t.id);for(let i=0;i<work.length;i++)if(work[i]!==i){const j=work.indexOf(i);[work[i],work[j]]=[work[j],work[i]];}assert(work.every((id,i)=>id===i),"every scramble is solvable by swaps at "+level);
 const solvedTiles=x.tiles.map(t=>({...t}));for(let i=0;i<solvedTiles.length;i++){if(solvedTiles[i].id!==i){const j=solvedTiles.findIndex(t=>t.id===i);[solvedTiles[i],solvedTiles[j]]=[solvedTiles[j],solvedTiles[i]];}for(let turn=0;turn<6&&solvedTiles[i].mask!==x.target[i].mask;turn++)solvedTiles[i].mask=((solvedTiles[i].mask<<1)&63)|(solvedTiles[i].mask>>5);assert.equal(solvedTiles[i].mask,x.target[i].mask,"every tile orientation is reachable at "+level);}
 sizes.add(x.cells.length);boards.add(x.tiles.map(t=>t.id).join(","));patterns.add(x.target.map(t=>t.mask+":"+t.variant+":"+t.tone).join("."));
 const dirs=[[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]];
 for(let i=0;i<x.cells.length;i++)for(let d=0;d<6;d++)if(x.target[i].mask&(1<<d)){
  const c=x.cells[i],j=x.cells.findIndex(z=>z.q===c.q+dirs[d][0]&&z.r===c.r+dirs[d][1]);
  assert(j>=0,"connection remains inside board at "+level);
  assert(x.target[j].mask&(1<<((d+3)%6)),"connection is reciprocal at "+level);
 }
}
assert.deepEqual(Array.from(sizes).sort((a,b)=>a-b),[7,19,37,61,91]);
assert.equal(patterns.size,3000,"every level must have a unique visible target pattern");
assert.equal(boards.size,3000,"every level must have a unique shuffled layout");
assert(src.includes("function rotateTile(i,dir)"),"tiles support six-way rotation");
assert(src.includes("⟳ Повернуть"),"rotation is available in the touch UI");
assert(src.includes("var CT_THEMES=["),"procedural material theme library exists");
for(const material of ["Лава","Океан","Лёд","Лес","Кристалл","Золото","Северное сияние","Аметист","Рубин","Жемчуг","Космос","Янтарь"])assert(src.includes('name:"'+material+'"'),"missing material world: "+material);
console.log("Celted campaign passed: 3000 deterministic levels, 5 board sizes, reciprocal paths, 3000 unique target patterns and shuffles.");
