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
vm.runInNewContext(fs.readFileSync("games/coloring.js","utf8"),context);
assert.ok(A.G.coloring,"coloring adapter registered");
assert.equal(A.ORDER.at(-1),"coloring");
assert.equal(A.META.coloring.n,"Раскраски по номерам");
const S=A.G.coloring.gen({level:1});
A.G.coloring.draw(S);
assert.ok(mounted,"album screen mounted");
assert.equal(mounted.children[3].children.length,10,"ten independent categories are shown");
mounted.children[3].children[1].onclick();
assert.equal(S.cat,"nature","category can be selected independently");
assert.ok(mounted.children[5].children.length>=24,"category album is paged and shows picture slots");
mounted.children[5].children[0].onclick();
assert.ok(S.grid&&S.paint,"first picture opens");
assert.equal(S.progress.nature,1,"only the first picture is initially unlocked");
S.paint=S.grid.map(row=>row.slice());
let targetIndex=-1,target=0;
for(let y=0;y<S.grid.length&&targetIndex<0;y++)for(let x=0;x<S.grid[y].length;x++)if(S.grid[y][x]){targetIndex=y*S.grid[y].length+x;target=S.grid[y][x];break;}
assert.ok(targetIndex>=0,"generated picture contains paintable cells");
S.selected=target;
mounted.children[3].children[targetIndex].onclick();
assert.equal(storage["umColoring.album.v1"].nature,2,"correct completion unlocks exactly the next image");
assert.equal(storage["umColoring.album.v1"].animals,1,"other category progress remains independent");
const reloaded=A.G.coloring.gen({level:2});
assert.equal(reloaded.progress.nature,2,"unlock progress survives a new game state");
assert.equal(reloaded.progress.animals,1,"uncompleted categories stay at their first image");
console.log("Coloring album: category independence, initial locks, correct completion, sequential unlock and persistence passed.");
