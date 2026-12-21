"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
const start=html.indexOf("var SEA_SHIP_SEQ=[",300000);
const end=html.indexOf("function seaWeightMap(side){",start);
assert.ok(start>=0&&end>start,"Sea Battle fleet and shot rules must exist");
const src=html.slice(start,end);
const api=new Function(src+";return {SEA_SHIP_SEQ:SEA_SHIP_SEQ,seaCreateSide:seaCreateSide,seaCanPlace:seaCanPlace,seaPlaceShip:seaPlaceShip,seaRemoveShip:seaRemoveShip,seaClearSide:seaClearSide,seaAutoPlace:seaAutoPlace,seaAllPlaced:seaAllPlaced,seaFireAt:seaFireAt};")();
function rng(seed){let x=seed>>>0;function next(){x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;}return {chance(p){return next()<p;},int(a,b){return a+Math.floor(next()*(b-a+1));}};}
function validate(side){
 assert.equal(side.grid.length,10);assert.ok(side.grid.every(r=>r.length===10));
 assert.deepEqual(side.ships.map(s=>s.size).sort((a,b)=>b-a),api.SEA_SHIP_SEQ.slice().sort((a,b)=>b-a));
 assert.equal(api.seaAllPlaced(side),true);
 const occupied=new Set();
 side.ships.forEach((ship,id)=>{
  assert.equal(ship.cells.length,ship.size);
  const rs=ship.cells.map(p=>p[0]),cs=ship.cells.map(p=>p[1]);
  const horizontal=new Set(rs).size===1,vertical=new Set(cs).size===1;
  assert.ok(horizontal!==vertical,"each ship must be a straight line");
  assert.equal(new Set(ship.cells.map(p=>p.join(","))).size,ship.size,"ship cells must be unique");
  ship.cells.forEach(([r,c])=>{
   assert.ok(r>=0&&r<10&&c>=0&&c<10);
   assert.equal(side.grid[r][c],id,"grid index must match ship list");
   const key=r+","+c;assert.ok(!occupied.has(key));occupied.add(key);
   for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){
    if(!dr&&!dc)continue;const rr=r+dr,cc=c+dc;
    if(rr<0||rr>9||cc<0||cc>9)continue;
    const other=side.grid[rr][cc];
    assert.ok(other<0||other===id,"different ships must not touch, including diagonally");
   }
  });
  const ordered=ship.cells.slice().sort((a,b)=>horizontal?a[1]-b[1]:a[0]-b[0]);
  for(let i=1;i<ordered.length;i++)assert.equal(horizontal?ordered[i][1]-ordered[i-1][1]:ordered[i][0]-ordered[i-1][0],1);
 });
 let count=0;side.grid.forEach(row=>row.forEach(v=>{if(v>=0)count++;}));
 assert.equal(count,20,"standard fleet occupies 20 cells");
}
for(let seed=1;seed<=1000;seed++){
 const side=api.seaCreateSide();
 assert.equal(api.seaAutoPlace(side,rng(seed)),true,"automatic placement should complete for seed "+seed);
 validate(side);
}
const side=api.seaCreateSide();assert.equal(api.seaAutoPlace(side,rng(20261221)),true);
const ship=side.ships[0];
ship.cells.forEach((p,i)=>{
 const res=api.seaFireAt(side,p[0],p[1]);
 assert.equal(res.res,i===ship.size-1?"kill":"hit");
});
assert.equal(ship.sunk,true,"ship should sink after all segments are hit");
ship.cells.forEach(([r,c])=>assert.equal(side.shots[r][c],3,"sunk ship segments use sunk marker"));
const [sr,sc]=ship.cells[0];assert.equal(api.seaFireAt(side,sr,sc),null,"repeated shot is rejected");
let water=null;for(let r=0;r<10&&!water;r++)for(let c=0;c<10;c++)if(side.grid[r][c]<0&&side.shots[r][c]===0){water=[r,c];break;}
assert.ok(water,"an unshot water cell exists");
assert.equal(api.seaFireAt(side,water[0],water[1]).res,"miss");
assert.equal(api.seaFireAt(side,-1,0),null);assert.equal(api.seaFireAt(side,10,10),null);
console.log("Sea Battle: 1,000 deterministic fleets verified (10 ships/20 cells, no overlap or touching); hit, miss, sink and repeat-shot rules verified.");
