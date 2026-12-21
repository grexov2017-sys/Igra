"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
const start=html.indexOf("G.mines={",300000);
const end=html.indexOf("open:function(S,r,c)",start);
assert.ok(start>=0&&end>start,"Mines generator and placement methods must exist");
const source=html.slice(start,end);
const result=new Function("assert",`
function clamp(v,a,b){return v<a?a:v>b?b:v;}
function hash(s){var h=2166136261>>>0;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function rngOf(seed){var a=(seed>>>0)||1;function f(){a|=0;a=(a+0x6D2B79F5)|0;var t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;}return{f:f,int:function(l,h){return l+Math.floor(f()*(h-l+1));},pick:function(x){return x[Math.floor(f()*x.length)];},chance:function(p){return f()<p;},shuffle:function(x){var c=x.slice();for(var i=c.length-1;i>0;i--){var j=Math.floor(f()*(i+1)),t=c[i];c[i]=c[j];c[j]=t;}return c;}};}
function seedOf(l,t,x){return hash("um16|"+l+"|"+t+"|"+(x||0));}
var Ledger={add:function(){}},G={};
`+source+`};
var checks=0,placements=0,sizeCounts={};
for(var diff=0;diff<3;diff++)for(var level=1;level<=3000;level++){
 var cfg={level:level,t:(level-1)/3000,diff:diff,variant:0};
 var base=G.mines.gen(cfg),n=base.n,m=base.m;
 assert.ok(n>=6&&n<=12,"Board size in range at "+diff+"/"+level);
 assert.ok(m>=4&&m<=Math.floor(n*n*.24),"Mine count in range at "+diff+"/"+level);
 sizeCounts[n]=(sizeCounts[n]||0)+1;
 var clicks=[[0,0],[Math.floor(n/2),Math.floor(n/2)],[n-1,n-1]];
 for(var ci=0;ci<clicks.length;ci++){
  var r=clicks[ci][0],c=clicks[ci][1],S=G.mines.gen(cfg);
  G.mines.place(S,r,c);
  assert.equal(S.placed,true);
  var mines=0;
  for(var y=0;y<n;y++)for(var x=0;x<n;x++){
   var cell=S.g[y][x],actual=0;
   if(cell.m)mines++;
   for(var dy=-1;dy<=1;dy++)for(var dx=-1;dx<=1;dx++){
    var yy=y+dy,xx=x+dx;
    if(yy>=0&&yy<n&&xx>=0&&xx<n&&S.g[yy][xx].m)actual++;
   }
   assert.equal(cell.n,actual,"Adjacent mine count at "+diff+"/"+level+" ["+y+","+x+"]");
  }
  assert.equal(mines,m,"Exact mine count at "+diff+"/"+level);
  for(var dy=-1;dy<=1;dy++)for(var dx=-1;dx<=1;dx++){
   var yy=r+dy,xx=c+dx;
   if(yy>=0&&yy<n&&xx>=0&&xx<n)assert.equal(S.g[yy][xx].m,false,"First click 3x3 must be safe at "+diff+"/"+level);
  }
  var again=G.mines.gen(cfg);G.mines.place(again,r,c);
  for(var y=0;y<n;y++)for(var x=0;x<n;x++)assert.equal(again.g[y][x].m,S.g[y][x].m,"Placement must be deterministic");
  placements++;
 }
 checks++;
}
return{levels:checks,placements:placements,sizes:sizeCounts};
`)(assert);
assert.equal(result.levels,9000);
assert.equal(result.placements,27000);
console.log("Mines: 9,000 configurations and 27,000 first-click placements verified.",result);
