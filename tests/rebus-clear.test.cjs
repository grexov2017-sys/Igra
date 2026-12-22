"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const html=fs.readFileSync("Hello World.html","utf8");
const marker=html.indexOf("A letter may still be in its 330ms fly animation");
const start=html.lastIndexOf("function clearAll(S){",marker);
const end=html.indexOf("\nfunction shuffleBank(S){",marker);
assert.ok(marker>=0&&start>=0&&end>start,"Rebus clearAll implementation is present");
const source=html.slice(start,end).trim();
let synced=0,clicked=0;
const context={
  ensure(S){if(!S.src)S.src=[];if(!S.used)S.used=[];},
  SND:{click(){clicked++;},back(){}},
  vibe(){},
  syncBoard(){synced++;}
};
vm.createContext(context);
vm.runInContext(source,context);
const S={solved:false,busy:true,slots:["А","Б",""],lock:[false,false,false],src:[0,1,-1],used:[true,true,false]};
context.clearAll(S);
assert.equal(S.busy,false,"Clear releases a pending letter-animation lock");
assert.deepEqual(Array.from(S.slots),["","",""],"all editable slots are emptied");
assert.deepEqual(Array.from(S.src),[-1,-1,-1],"source letter indices are reset");
assert.deepEqual(Array.from(S.used),[false,false,false],"used letters are returned to the bank");
assert.equal(clicked,1,"clear action gives feedback");
assert.equal(synced,1,"clear action refreshes the board");
const locked={solved:false,busy:false,slots:["А","Б"],lock:[true,false],src:[0,1],used:[true,true]};
context.clearAll(locked);
assert.deepEqual(Array.from(locked.slots),["А",""],"hint-locked letters remain protected");
console.log("Rebus Clear: pending-animation recovery, editable-slot reset and locked-slot preservation passed.");
