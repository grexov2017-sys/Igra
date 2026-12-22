"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
class Node{
  constructor(tag,cls){this.tag=tag;this.className=cls||"";this.children=[];this.style={setProperty(k,v,priority){this[k]=v;this[k+"Priority"]=priority||"";}};this.attrs={};this.textContent="";this.innerHTML="";this.disabled=false;this.onclick=null;}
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
const moduleSource=fs.readFileSync("games/coloring.js","utf8");
vm.runInNewContext(moduleSource,context);
assert.ok(A.G.coloring,"coloring adapter registered");
assert.equal(A.ORDER.at(-1),"coloring");
assert.equal(A.META.coloring.n,"Раскраски по номерам");
const artStart=moduleSource.indexOf("var MOTIFS=");
const artEnd=moduleSource.indexOf("function drawLineArt",artStart);
assert.ok(artStart>=0&&artEnd>artStart,"original illustration generator is present");
const artContext={};
vm.runInNewContext(moduleSource.slice(artStart,artEnd),artContext);
const artCategories=["animals","nature","space","fantasy","sea","transport","food","city","patterns","people"];
for(const category of artCategories){
  const variants=Array.from({length:10},(_,i)=>artContext.makeOriginalLineArt(category,i+1));
  assert.ok(variants.every(svg=>typeof svg==="string"&&svg.startsWith("<svg ")&&svg.includes('viewBox="0 0 480 600"')&&svg.endsWith("</svg>")),category+" variants are valid standalone SVG illustrations: "+variants.map(svg=>String(svg).slice(0,100)+" … "+String(svg).slice(-80)).join(" | "));
  assert.equal(new Set(variants).size,10,category+" has ten distinct subject illustrations");
  assert.ok(variants.every(svg=>svg.includes('stroke="#171717"')),category+" uses the shared clear coloring-book line style");
}

const S=A.G.coloring.gen({level:1});
A.G.coloring.draw(S);
assert.ok(mounted,"album screen mounted");
assert.equal(mounted.children[3].children.length,10,"ten independent categories are shown");
mounted.children[3].children[1].onclick();
assert.equal(S.cat,"nature","category can be selected independently");
assert.ok(mounted.children[5].children.length>=24,"category album is paged and shows picture slots");
assert.ok(mounted.children[5].children[0].innerHTML.includes('data:image/svg+xml;charset=utf-8,'),"album slots show actual illustration previews rather than generic emoji placeholders");
assert.ok(new Set(mounted.children[5].children.slice(0,10).map(card=>card.innerHTML.match(/src="([^"]+)"/)?.[1])).size===10,"the first ten album thumbnails display ten distinct illustrations");
mounted.children[5].children[0].onclick();
assert.ok(S.grid&&S.paint,"first picture opens");
const palette=mounted.children[2];
assert.equal(palette.children.length,9,"nine numbered color swatches are visible");
assert.equal(palette.children[0].style["background-color"],"#ef5350","palette swatch keeps its actual color despite global button styles");
assert.equal(palette.children[0].style["background-colorPriority"],"important","palette color overrides conflicting global button CSS");
assert.equal(palette.children[0].textContent,"1","every swatch visibly displays its number");
assert.equal(palette.children[0].style.color,"#fff","dark swatches use a readable white number");
assert.equal(palette.children[2].style.color,"#172033","yellow swatches use a readable dark number");
assert.equal(S.progress.nature,1,"only the first picture is initially unlocked");
let targetIndex=-1,target=0;
for(let y=0;y<S.grid.length&&targetIndex<0;y++)for(let x=0;x<S.grid[y].length;x++)if(S.grid[y][x]){targetIndex=y*S.grid[y].length+x;target=S.grid[y][x];break;}
assert.ok(targetIndex>=0,"generated picture contains paintable cells");
S.selected=target;
function findCell(root,index){for(const n of root.children||[]){if(n.attrs&&n.attrs["aria-label"]==="Строка "+(Math.floor(index/12)+1)+", столбец "+(index%12+1)+", номер "+target)return n;const found=findCell(n,index);if(found)return found;}return null;}
const targetCell=findCell(mounted,targetIndex);
assert.ok(targetCell&&typeof targetCell.onclick==="function","the target cell is mounted as a touch button");
targetCell.onclick();
assert.ok(storage["umColoring.paint.v1"]&&storage["umColoring.paint.v1"]["nature:1"],"painting progress is persisted immediately");
assert.equal(storage["umColoring.paint.v1"]["nature:1"][Math.floor(targetIndex/12)][targetIndex%12],target,"the tapped cell is saved immediately");
S.paint=S.grid.map(row=>row.slice());
S.paint[Math.floor(targetIndex/12)][targetIndex%12]=0;
mounted.children[3].children[0].children[targetIndex].onclick();
assert.deepEqual(Array.from(storage["umColoring.paint.v1"]["nature:1"],row=>Array.from(row)),Array.from(S.grid,row=>Array.from(row)),"the stored paint matrix matches the completed board");
assert.equal(storage["umColoring.album.v1"].nature,2,"correct completion unlocks exactly the next image");
assert.equal(storage["umColoring.album.v1"].animals,1,"other category progress remains independent");
const reloaded=A.G.coloring.gen({level:2});
assert.equal(reloaded.progress.nature,2,"unlock progress survives a new game state");
assert.equal(reloaded.progress.animals,1,"uncompleted categories stay at their first image");
A.G.coloring.draw(reloaded);
mounted.children[3].children[1].onclick();
mounted.children[5].children[0].onclick();
assert.deepEqual(Array.from(reloaded.paint,row=>Array.from(row)),Array.from(reloaded.grid,row=>Array.from(row)),"the current picture is restored after a new game state");
const board=mounted.children[3].children[0].children;
let wrongCell=-1,wrongValue=0;
for(let i=0;i<reloaded.grid.length*reloaded.grid.length;i++){const v=reloaded.grid[Math.floor(i/12)][i%12];if(v&&v!==1){wrongCell=i;wrongValue=v;break;}}
assert.ok(wrongCell>=0,"picture contains more than one target color");
reloaded.selected=1;
board[wrongCell].onclick();
assert.equal(reloaded.paint[Math.floor(wrongCell/12)][wrongCell%12],1,"a chosen palette color paints the selected cell");
mounted.children[4].children[1].onclick();
assert.equal(reloaded.paint[Math.floor(wrongCell/12)][wrongCell%12],wrongValue,"undo restores the previous cell color");
mounted.children[4].children[5].onclick();
assert.ok(reloaded.paint.every(row=>row.every(v=>v===0)),"clear resets the current picture");
reloaded.selected=1;
mounted.children[4].children[2].onclick();
assert.ok(reloaded.grid.every((row,y)=>row.every((v,x)=>v!==1||reloaded.paint[y][x]===1)),"fill-by-number colors all cells of the selected number");
mounted.children[4].children[4].onclick();
assert.equal(reloaded.zoom,1.1,"zoom control changes board scale");
// Hint must still help when every paintable cell already has a wrong color.
reloaded.done=false;
reloaded.paint=reloaded.grid.map(row=>row.map(v=>v?(v===1?2:1):0));
let mismatch=-1,expectedColor=0;
for(let y=0;y<12&&mismatch<0;y++)for(let x=0;x<12;x++)if(reloaded.grid[y][x]&&reloaded.paint[y][x]!==reloaded.grid[y][x]){mismatch=y*12+x;expectedColor=reloaded.grid[y][x];break;}
assert.ok(mismatch>=0,"wrongly painted board has a mismatch");
A.G.coloring.hint(reloaded);
assert.equal(reloaded.selected,expectedColor,"hint selects the correct number even when all cells are already painted incorrectly");
console.log("Coloring album: category locks, sequential unlock, persistence, painting, undo, fill and zoom passed.");
