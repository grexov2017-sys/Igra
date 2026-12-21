"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
const helperStart=html.indexOf("function lightsToggle");
const genStart=html.indexOf("gen:function(c){",helperStart);
const genEnd=html.indexOf("refresh:function(S)",genStart);
assert.ok(helperStart>=0&&genStart>helperStart&&genEnd>genStart);
const helpers=html.slice(helperStart,genStart);
const genBody=html.slice(genStart+"gen:function(c){".length,genEnd).trim().replace(/,\\s*$/,"").replace(/\\}\\s*$/,"");
const source=helpers+
"\nfunction clamp(v,a,b){return Math.max(a,Math.min(b,v));}"+
"\nfunction hash(s){let h=2166136261>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}return h>>>0;}"+
"\nfunction seedOf(level,key,variant){return hash(level+'|'+key+'|'+variant);}"+
"\nfunction rngOf(seed){let x=seed>>>0;const f=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};f.shuffle=a=>{const z=a.slice();for(let i=z.length-1;i>0;i--){const j=Math.floor(f()*(i+1));[z[i],z[j]]=[z[j],z[i]];}return z;};return f;}"+
"\nvar Ledger={add:function(){}};"+
"\nvar G={lights:{gen:function(c){"+genBody+"}}};"+
"\nvar unique=new Set(),sizes={},count=0;"+
"\nfor(var lv=1;lv<=3000;lv++)for(var diff=0;diff<3;diff++){"+
"\n const c={level:lv,diff:diff,t:(lv-1)/2999,variant:0};"+
"\n const S=G.lights.gen(c),N=S.n*S.n;"+
"\n assert.ok(S.n>=3&&S.n<=6);assert.equal(S.g.length,N);assert.equal(S.start.length,N);assert.equal(S.sol.length,N);assert.deepEqual(S.g,S.start);assert.ok(S.par>=3&&S.par<=N);"+
"\n const solved=S.g.slice();for(let i=0;i<N;i++)if(S.sol[i])lightsToggle(solved,S.n,i);"+
"\n assert.ok(solved.every(v=>v===0),'solution must turn every light off at level '+lv+' diff '+diff);assert.equal(S.sol.reduce((a,b)=>a+b,0),S.par,'minimum press count at level '+lv);"+
"\n const again=G.lights.gen(c);assert.deepEqual(again.g,S.g,'generator must be deterministic for a level');"+
"\n const key=S.n+':'+S.g.join('');unique.add(key);sizes[S.n]=(sizes[S.n]||0)+1;count++;"+
"\n}"+
"\nreturn{count:count,unique:unique.size,sizes:sizes};";
