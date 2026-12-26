"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
function extractArray(name){
 const p=html.indexOf("var "+name+"=");assert.ok(p>=0,"missing "+name);
 const start=html.indexOf("[",p);let depth=0,quote="",escape=false;
 for(let i=start;i<html.length;i++){const ch=html[i];if(quote){if(escape)escape=false;else if(ch==="\\")escape=true;else if(ch===quote)quote="";continue;}if(ch==="\""||ch==="'"){quote=ch;continue;}if(ch==="[")depth++;else if(ch==="]"&&--depth===0)return new Function("return "+html.slice(start,i+1))();}
 throw new Error("unterminated array "+name);
}
function method(at,name,next){const a=html.indexOf(name+":function(",at);const b=html.indexOf(next+":function(",a);assert.ok(a>=0&&b>a,name+" source");const open=html.indexOf("{",a);return html.slice(open+1,b).trim().replace(/,\s*$/,"").replace(/\}\s*$/,"");}
function rngOf(seed){let x=seed>>>0||1;const f=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};return{int(a,b){return a+Math.floor(f()*(b-a+1));},pick(a){return a[Math.floor(f()*a.length)];},chance(p){return f()<p;},shuffle(a){const z=a.slice();for(let i=z.length-1;i>0;i--){const j=Math.floor(f()*(i+1));[z[i],z[j]]=[z[j],z[i]];}return z;}};}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function hash(s){let h=2166136261>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}return h>>>0;}
function seedOf(l,t,x){return hash(l+"|"+t+"|"+x);}
function tierOf(l){return clamp((l-1)/3000,0,1);}
const quizAt=html.indexOf("G.quiz={",200000),patternAt=html.indexOf("G.pattern={",200000);
const quizGen=method(quizAt,"gen","next"),quizNext=method(quizAt,"next","answer");
const patternGen=method(patternAt,"gen","playSeq");
const artStart=html.indexOf("function patternObjectSvg("),artEnd=html.indexOf("G.pattern={",artStart);
assert.ok(artStart>=0&&artEnd>artStart,"pattern object artwork generator exists");
const artSource=html.slice(artStart,artEnd);
const art=new Function(artSource+";return {themes:PAT_TH,render:patternObjectSvg};")();
const PAT_TH=art.themes;
const Ledger={used:new Set(),has(k,v){return this.used.has(k+"|"+v);},add(k,v){this.used.add(k+"|"+v);}};
const Save={d:{diff:0}},Play={level:1};
const source="var G={quiz:{gen:function(c){"+quizGen+"},next:function(S){"+quizNext+"}},pattern:{gen:function(c){"+patternGen+"}}};return G;";
const G=new Function("PAT_TH","patternObjectSvg","Ledger","Save","Play","rngOf","clamp","seedOf","tierOf",source)(PAT_TH,art.render,Ledger,Save,Play,rngOf,clamp,seedOf,tierOf);
let quizCount=0,patternCount=0,ops={},seqCount=0;
for(let level=1;level<=3000;level++)for(let diff=0;diff<3;diff++){
 const c={level,diff,t:(level-1)/2999,variant:0,rng:rngOf(level*31+diff+1)};
 Play.level=level;Save.d.diff=diff;
 const q=G.quiz.gen(c);G.quiz.next(q);
 assert.ok(q.cur&&q.cur.text);assert.equal(q.cur.opts.length,4);
 assert.equal(new Set(q.cur.opts).size,4,"quiz options distinct");
 assert.equal(q.cur.opts.filter(x=>x===q.cur.ans).length,1,"exactly one correct answer");
 assert.ok(Number.isInteger(q.cur.ans)&&q.cur.ans>=0);
 ops[q.cur.op]=(ops[q.cur.op]||0)+1;quizCount++;
 const p=G.pattern.gen(c);
 assert.ok(p.size>=3&&p.size<=6);assert.ok(p.target.length>=2&&p.target.length<=12);
 assert.equal(new Set(p.target).size,p.target.length);
 assert.ok(p.target.every(i=>Number.isInteger(i)&&i>=0&&i<p.size*p.size));
 assert.ok(PAT_TH.some(x=>x.n===p.th.n));assert.ok(p.ms>=800&&p.ms<=5000);
 if(p.seq)seqCount++;else assert.deepEqual(p.target,p.target.slice().sort((a,b)=>a-b));
 patternCount++;
}
assert.equal(quizCount,9000);assert.equal(patternCount,9000);
console.log("Quiz and Pattern: 9000 questions and 9000 memory patterns verified.",{ops,sequencePatterns:seqCount,themes:PAT_TH.length});
