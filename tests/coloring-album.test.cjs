"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
class Node{
  constructor(tag,cls){this.tag=tag;this.className=cls||"";this.children=[];this.style={};this.attrs={};this.textContent="";this.innerHTML="";this.disabled=false;this.onclick=null;}
  appendChild(n){this.children.push(n);n.parentNode=this;return n;}
  setAttribute(k,v){this.attrs[k]=v;}
  querySelector(){return null;}
}
const storage={};
let mounted=null;
const A={
  G:{},META:{},ORDER:[],
  DB:{get(k,d){return Object.prototype.hasOwnProperty.call(storage,k)?storage[k]:d;},set(k,v){storage[k]=JSON.parse(JSON.stringify(v));}},
  E(tag,cls){return new Node(tag,cls);},
  mount(n){mounted=n;},
  toast(){},
  Stat:{win(){}},
  Play:{}
};
const context={window:{__UM_DEBUG__:A},console,Math,Date,isFinite,JSON,String,Array,Object,Number};
vm.runInNewContext(fs.readFileSync("games/coloring-regions.js","utf8"),context);
vm.runInNewContext(fs.readFileSync("games/coloring.js","utf8"),context);
assert.ok(A.G.coloring,"coloring adapter registered");
assert.equal(A.ORDER.at(-1),"coloring");
assert.equal(A.META.coloring.n,"Раскраски");
const signatures=new Set();
for(const category of ["animals","nature","space","fantasy","sea","transport","food","city","patterns","people"]){
  const categorySignatures=new Set();
  for(let i=1;i<=10;i++){
    const art=A.G.coloring.__testMakeArt(category,i);
    assert.ok(art.regions.length>=6,category+" image "+i+" has multiple closed regions");
    assert.ok(art.regions.every(r=>r.path.endsWith("Z")),category+" image "+i+" paths are closed");
    assert.ok(art.cells.some(c=>c.length>0),category+" image "+i+" has paintable regions");
    const signature=art.regions.map(r=>r.path).join("|");
    assert.ok(!categorySignatures.has(signature),category+" image "+i+" must have a distinct composition");
    categorySignatures.add(signature);signatures.add(category+":"+signature);
  }
  assert.equal(categorySignatures.size,10,category+" contains ten distinct vector compositions");
}

const S=A.G.coloring.gen({level:1});
A.G.coloring.draw(S);
assert.ok(mounted,"album screen mounted");
assert.equal(mounted.children[3].children.length,10,"ten independent categories are shown");
mounted.children[3].children[1].onclick();
assert.equal(S.cat,"nature","category can be selected independently");
assert.equal(mounted.children[5].children.length,10,"each category presents ten genuinely different picture slots");
assert.ok(mounted.children[5].children[0].innerHTML.includes("data:image/svg+xml"),"album cards include original vector line-art thumbnails");
mounted.children[5].children[0].onclick();
assert.ok(S.grid&&S.paint,"first picture opens");
assert.equal(S.progress.nature,1,"only the first picture is initially unlocked");
let targetIndex=-1,target=0;
for(let y=0;y<S.grid.length&&targetIndex<0;y++)for(let x=0;x<S.grid[y].length;x++)if(S.grid[y][x]){targetIndex=y*S.grid[y].length+x;target=S.grid[y][x];break;}
assert.ok(targetIndex>=0,"generated picture contains paintable cells");
S.selected=target;
function findCell(root,index){for(const n of root.children||[]){if(n.attrs&&n.attrs["aria-label"]==="Строка "+(Math.floor(index/12)+1)+", столбец "+(index%12+1)+", номер "+target)return n;const found=findCell(n,index);if(found)return found;}return null;}
const art=S.art;
assert.ok(art&&art.regions.length>=6&&art.regions.every(r=>r.path.endsWith("Z")),"each picture contains closed SVG coloring regions");
let regionIndex=art.cells.findIndex(c=>c.length>0);
assert.ok(regionIndex>=0,"generated vector art has a fillable closed region");
const region=art.regions[regionIndex],regionCells=art.cells[regionIndex];
S.selected=region.target;
function findAttr(root,key,value){for(const n of root.children||[]){if(n.attrs&&n.attrs[key]===String(value))return n;const found=findAttr(n,key,value);if(found)return found;}return null;}
const regionButton=findAttr(mounted,"data-coloring-region",regionIndex);
assert.ok(regionButton&&typeof regionButton.onclick==="function","closed SVG regions are exposed as accessible touch targets");
regionButton.onclick();
assert.ok(storage["umColoring.paint.v1"]&&storage["umColoring.paint.v1"]["nature:1"],"painting progress is persisted immediately");
assert.ok(regionCells.every(cell=>storage["umColoring.paint.v1"]["nature:1"][cell.y][cell.x]===region.target),"tapping a region fills and saves all cells belonging to it");
assert.equal(S.undo.length,1,"a region fill is stored as one undo transaction");
S.ui.undo.onclick();
assert.ok(regionCells.every(cell=>S.paint[cell.y][cell.x]===0),"undo restores the entire region");
S.ui.redo.onclick();
assert.ok(regionCells.every(cell=>S.paint[cell.y][cell.x]===region.target),"redo reapplies the region fill");
assert.equal(S.grid.length,12,"legacy 12x12 progress storage remains compatible");
S.selected=1;
function findAction(root,key){for(const n of root.children||[]){if(n.attrs&&n.attrs["data-coloring-action"]===key)return n;const found=findAction(n,key);if(found)return found;}return null;}
const reset=findAction(mounted,"reset");reset.onclick();
assert.ok(S.paint.every(row=>row.every(v=>v===0)),"clear resets the current picture");
const colors=Array.from(new Set(S.grid.flat().filter(Boolean)));
for(const color of colors){S.selected=color;findAction(mounted,"fill").onclick();}
assert.ok(S.grid.every((row,y)=>row.every((v,x)=>v===0||S.paint[y][x]===v)),"fill-by-number completes every vector region");
assert.equal(storage["umColoring.album.v1"].nature,2,"correct completion unlocks exactly the next image");
assert.equal(storage["umColoring.album.v1"].animals,1,"other category progress remains independent");
const reloaded=A.G.coloring.gen({level:2});
assert.equal(reloaded.progress.nature,2,"unlock progress survives a new game state");
assert.equal(reloaded.progress.animals,1,"uncompleted categories stay at their first image");
A.G.coloring.draw(reloaded);
mounted.children[3].children[1].onclick();
mounted.children[5].children[0].onclick();
assert.deepEqual(Array.from(reloaded.paint,row=>Array.from(row)),Array.from(reloaded.grid,row=>Array.from(row)),"the current vector picture is restored after a new game state");
const wrongRegion=reloaded.art.regions.findIndex((r,i)=>reloaded.art.cells[i].length>0&&r.target!==1);
assert.ok(wrongRegion>=0,"picture contains multiple independent fill regions");
reloaded.selected=1;
const wrongButton=findAttr(mounted,"data-coloring-region",wrongRegion);
assert.ok(wrongButton,"wrong-color region target is accessible");
wrongButton.onclick();
assert.ok(reloaded.paint.flat().some(v=>v===1),"a chosen palette color paints an SVG region");
findAction(mounted,"undo").onclick();
assert.deepEqual(Array.from(reloaded.paint,row=>Array.from(row)),Array.from(reloaded.grid,row=>Array.from(row)),"undo restores the prior region color");
findAction(mounted,"reset").onclick();
assert.ok(reloaded.paint.every(row=>row.every(v=>v===0)),"clear resets the current picture");
reloaded.selected=1;
findAction(mounted,"fill").onclick();
assert.ok(reloaded.grid.every((row,y)=>row.every((v,x)=>v!==1||reloaded.paint[y][x]===1)),"fill-by-number colors all cells of the selected number");
findAction(mounted,"zoom-in").onclick();
assert.equal(reloaded.zoom,1.1,"zoom control changes vector board scale");
const visibleRegion=reloaded.art.cells.findIndex(c=>c.length>0);
assert.ok(findAttr(mounted,"data-coloring-region",visibleRegion),"the editor renders vector artwork and accessible region controls");
assert.ok(findAttr(mounted,"data-coloring-board","true")||findAttr(mounted,"data-coloring-region",visibleRegion),"the vector canvas is mounted");
assert.equal(signatures.size,100,"the complete album contains 100 distinct vector compositions");
console.log("Coloring album: 100 distinct illustrations, category locks, sequential unlock, persistence, painting, undo, fill and zoom passed.");
