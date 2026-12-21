"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const html = fs.readFileSync("Hello World.html", "utf8");
const begin = html.indexOf("/* ===== [MATCHES ENGINE v2]");
const finish = html.indexOf("if(!P.m2)", begin);
assert.ok(begin >= 0 && finish > begin, "Matches v2 generator block must exist");
const result = new Function("assert", `
var MAX=3000;
function cl(v,a,b){return Math.max(a,Math.min(b,v));}
function hash(s){var h=2166136261>>>0;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
var P={solvedLevels:{}};
function save(){}
` + html.slice(begin,finish) + `
var seen={}, fallback=0, kinds={};
for(var lv=1;lv<=MAX;lv++){
  var st=mk2(lv);
  if(st.fp==="7-1=2|m1")fallback++;
  assert.equal(seen[st.fp],undefined,"Duplicate puzzle fingerprint at level "+lv+" (already used by "+seen[st.fp]+")");
  seen[st.fp]=lv;
  assert.ok(st.sol&&st.sol.length===st.limit,"Missing complete solution at level "+lv);
  var cs=cl2(st.startCells);
  for(var j=0;j<st.sol.length;j++){
    var mv=st.sol[j];
    if(st.mode==="remove"){
      assert.ok(mv.f&&cs[mv.f[0]].on[mv.f[1]],"Invalid remove solution at level "+lv);
      delete cs[mv.f[0]].on[mv.f[1]];
    }else if(st.mode==="add"){
      assert.ok(mv.t&&!cs[mv.t[0]].on[mv.t[1]],"Invalid add solution at level "+lv);
      cs[mv.t[0]].on[mv.t[1]]=1;
      assert.ok(dec2(cs[mv.t[0]])!==null,"Invalid stick symbol at level "+lv);
    }else{
      assert.ok(lg2(cs,mv.f,mv.t),"Illegal move in solution at level "+lv);
      ap2(cs,mv.f,mv.t);
    }
  }
  assert.ok(ok2(rd2(cs)),"Solution does not solve level "+lv);
  kinds[st.kind]=(kinds[st.kind]||0)+1;
}
return {count:Object.keys(seen).length,fallback,kinds,registry:Object.keys(P.solvedLevels).length};
`)(assert);
assert.equal(result.count,3000,"All campaign puzzle fingerprints must be unique");
assert.equal(result.fallback,0,"Campaign must not use the emergency duplicate puzzle");
assert.equal(result.registry,3000,"All 3000 levels must register in the solved-level registry");
console.log("Matches campaign: 3000 unique levels; every generated solution verified.", result.kinds);
