"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {execFileSync}=require("node:child_process");
const root=path.resolve(__dirname,"..");
const out=path.join(root,"dist","Igra-standalone-candidate.html");
execFileSync(process.execPath,[path.join(root,"scripts","build-standalone.cjs"),"dist/Igra-standalone-candidate.html"],{stdio:"inherit"});
const html=fs.readFileSync(out,"utf8");
assert.ok(Buffer.byteLength(html,"utf8")>2_000_000,"standalone bundle includes the full game runtime");
for(const asset of ["portal-shell.css","games/slovolov.js","portal-shell.js"])assert.ok(html.includes('data-um-bundle="'+asset+'"'),"embedded asset: "+asset);
assert.ok(!/<script\b[^>]*\bsrc=["'](?:portal|games)\//i.test(html),"no required local script files remain");
assert.ok(!/<link\b[^>]*\bhref=["']portal\//i.test(html),"no required local stylesheet remains");
assert.ok(html.includes('content="candidate"'));
assert.ok(!html.includes('W.location.href="projects/mafia-poker-club/index.html"'));
assert.ok(!html.includes('W.location.href="projects/mafia-durak-society/index.html"'));
const tags=[...html.matchAll(/<(?:script|link|img|audio|video|source|iframe)\b[^>]*>/gi)];
const local=[];
for(const m of tags){
 const attrs=[...m[0].matchAll(/\b(?:src|href)=["']([^"']+)["']/gi)];
 for(const a of attrs){
  const u=a[1];
  if(!/^(?:https?:|data:|blob:|#|mailto:|tel:|javascript:|\/\/)/i.test(u))local.push(u);
 }
}
assert.deepEqual(local,[],"no neighboring local files required by bundled HTML");
console.log("Standalone build test: "+Buffer.byteLength(html,"utf8")+" bytes; 3 local runtime assets embedded; no required neighboring files; Mafia projects remain separate placeholders.");
