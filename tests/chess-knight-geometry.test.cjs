"use strict";
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const html = fs.readFileSync(path.join(__dirname, "..", "Hello World.html"), "utf8");

function section(start, end) {
  const a = html.indexOf(start);
  assert.notEqual(a, -1, "missing source section: " + start);
  const b = html.indexOf(end, a + start.length);
  assert.notEqual(b, -1, "missing section boundary: " + end);
  return html.slice(a, b);
}

const body = section("function knBody(H)", "function knMane(H)");
const mane = section("function knMane(H)", "function knEar(H)");
const ear = section("function knEar(H)", "function buildGeo()");
const build = section("function buildKnight(H,mat,eyeMat)", "/* ---------- 40 скинов ---------- */");

assert.match(body, /quadraticCurveTo/);
assert.match(body, /quadraticCurveTo/, "body silhouette uses smooth quadratic Bézier curves");
assert.match(body, /bevelEnabled\s*:\s*true/);
assert.match(body, /bevelSegments\s*:\s*7/);
assert.match(body, /curveSegments\s*:\s*36/);
assert.match(body, /computeVertexNormals\(\)/);
assert.doesNotMatch(body, /\.lineTo\(/, "horse head silhouette must use smooth curves, not angular line segments");

assert.match(mane, /bezierCurveTo/);
assert.match(mane, /bevelSegments\s*:\s*7/);
assert.match(mane, /curveSegments\s*:\s*32/);
assert.match(mane, /computeVertexNormals\(\)/);
assert.doesNotMatch(mane, /\.lineTo\(/, "mane silhouette must remain smoothly curved");

assert.match(ear, /bezierCurveTo/);
assert.match(ear, /bevelSegments\s*:\s*6/);
assert.match(ear, /curveSegments\s*:\s*24/);
assert.match(ear, /computeVertexNormals\(\)/);

for (const feature of ["GEO.n.pedestal", "GEO.n.body", "GEO.n.mane", "GEO.n.ear", "GEO.n.eye", "GEO.n.nose", "GEO.n.nostril"]) {
  assert.ok(build.includes(feature), "knight assembly missing feature " + feature);
}
assert.match(build, /head\.rotation\.y\s*=\s*Math\.PI\s*\/\s*2/);
assert.match(build, /ped\.castShadow\s*=\s*ped\.receiveShadow\s*=\s*true/);
assert.match(build, /me\.castShadow\s*=\s*me\.receiveShadow\s*=\s*true/);

console.log("Chess knight geometry source checks passed: curved silhouette, beveled depth, smooth normals, mane, ears, eyes and muzzle.");
console.log("Note: source checks do not replace visual rendering and human appearance review.");
