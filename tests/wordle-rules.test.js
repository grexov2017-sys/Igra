"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
const start=html.indexOf("function wlScore(");
const hard=html.indexOf("function wlHardCheck(",start);
const end=html.indexOf("function wlInput(",hard);
assert.ok(start>=0&&hard>start&&end>hard,"Wordle scoring and hard-mode functions must exist");
const source=html.slice(start,end);
const api=new Function(source+";return {wlScore:wlScore,wlHardCheck:wlHardCheck};")();
function reference(guess,target){
 const out=Array(5).fill("absent"),remaining={};
 for(let i=0;i<5;i++)remaining[target[i]]=(remaining[target[i]]||0)+1;
 for(let i=0;i<5;i++)if(guess[i]===target[i]){out[i]="correct";remaining[guess[i]]--;}
 for(let i=0;i<5;i++)if(out[i]!=="correct"&&(remaining[guess[i]]||0)>0){out[i]="present";remaining[guess[i]]--;}
 return out;
}
const alphabet=["А","Б","В","Г"];
let pairs=0;
for(let g=0;g<1024;g++)for(let t=0;t<1024;t++){
 let guess="",target="",x=g,y=t;
 for(let i=0;i<5;i++){guess+=alphabet[x%4];x=Math.floor(x/4);target+=alphabet[y%4];y=Math.floor(y/4);}
 assert.deepEqual(api.wlScore(guess,target),reference(guess,target),"Duplicate-letter scoring: "+guess+" / "+target);
 pairs++;
}
const state={row:2,rows:[Array.from("АБВГД"),Array.from("АБАЕЖ")],cs:[
 ["correct","present","absent","absent","absent"],
 ["correct","absent","present","absent","absent"]
]};
assert.equal(api.wlHardCheck(state,"АБАВГ"),null,"Hard mode accepts retained green/yellow letters");
assert.match(api.wlHardCheck(state,"ХБАВГ"),/должна остаться/,"Hard mode enforces green positions");
assert.match(api.wlHardCheck(state,"АБВГД"),/нужно использовать букву/,"Hard mode enforces revealed yellow letters");
console.log("Wordle: "+pairs+" duplicate-letter scoring pairs and hard-mode constraints verified.");
