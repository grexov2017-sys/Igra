"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const crypto=require("node:crypto");
const root=path.join(__dirname,"..");
const manifest=JSON.parse(fs.readFileSync(path.join(root,"assets/generated-art/manifest.json"),"utf8"));
assert.equal(manifest.license,"MIT");
assert.equal(manifest.puzzles.count,1000);
assert.equal(manifest.patterns.count,21);
let puzzleCount=0;const hashes=new Set();
for(const [theme,items] of Object.entries(manifest.puzzles.themes)){
 assert.equal(items.length,100,theme+" must have 100 puzzle pictures");
 for(const item of items){
  const file=path.join(root,item.path),svg=fs.readFileSync(file,"utf8");
  assert.match(svg,/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"[^>]*viewBox="0 0 1200 800"/,"generated puzzle SVG must have a valid XML namespace: "+item.path);
  const hash=crypto.createHash("sha256").update(svg).digest("hex");
  assert.equal(hash,item.sha256,"puzzle image hash mismatch: "+item.path);
  hashes.add(hash);puzzleCount++;
 }
}
assert.equal(puzzleCount,1000);
assert.equal(hashes.size,1000,"all puzzle illustrations must be unique");
for(const [type,item] of Object.entries(manifest.patterns.types)){
 const svg=fs.readFileSync(path.join(root,item.path),"utf8");
 assert.match(svg,/^<svg[^>]*viewBox="0 0 80 80"/);
 assert.ok(/<(?:path|circle|ellipse|rect)/.test(svg),"pattern geometry missing for "+type+": "+svg.slice(0,260));
 assert.equal(crypto.createHash("sha256").update(svg).digest("hex"),item.sha256,"pattern SVG hash mismatch: "+type);
}
const jigsaw=fs.readFileSync(path.join(root,"games/jigsaw-catalog.js"),"utf8");
const pattern=fs.readFileSync(path.join(root,"Hello World.html"),"utf8");
const cache=fs.readFileSync(path.join(root,"games/resource-manager.js"),"utf8");
const worker=fs.readFileSync(path.join(root,"service-worker.js"),"utf8");
assert.ok(jigsaw.includes("generatedPuzzlePath(themeId,index)"));
assert.ok(jigsaw.includes('meta[name="um-standalone-build"]'));
assert.ok(pattern.includes("assets/generated-art/patterns/"));
assert.ok(cache.includes('caches.open("um-generated-art-v1")'));
assert.ok(cache.includes("cacheGeneratedArt: cacheGeneratedArt"));
assert.ok(cache.includes("available:done===paths.length") && cache.includes("failed:failed") && cache.includes("delete generatedCacheJobs[kind]"),"generated-art cache must report partial failures and permit a later retry instead of falsely claiming success");
assert.ok(cache.includes("navigator.serviceWorker.register"));
assert.ok(worker.includes("um-generated-art-v1")&&worker.includes("caches.match")===false&&worker.includes("cache.match"),"service worker must serve generated artwork cache-first");
console.log("Generated art server pack: 1,000 unique puzzle SVGs + 21 pattern templates, all SHA-256 verified; runtime cache and standalone fallback wired.");
