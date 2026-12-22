import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const html = readFileSync("Hello World.html", "utf8");
const version = JSON.parse(readFileSync("version.json", "utf8"));
const releaseHtml = readFileSync("ru.umnymozg.igra.html", "utf8");
assert.equal(releaseHtml, html, "release HTML and canonical one-file build must stay synchronized");

assert.match(html, /var VERSION=win\.UM_VERSION\|\|"([^"]+)"/, "HTML must declare a version");
const htmlVersion = html.match(/var VERSION=win\.UM_VERSION\|\|"([^"]+)"/)?.[1];
assert.equal(htmlVersion, version.version, "HTML and version.json versions must match");
const runtimeVersion = html.match(/var UM_VERSION="([^"]+)"/)?.[1];
const runtimeBuild = html.match(/var UM_BUILD="([^"]+)"/)?.[1];
assert.equal(runtimeVersion, version.version, "Runtime UM_VERSION and version.json must match");
assert.equal(runtimeBuild, version.build, "Runtime UM_BUILD and version.json must match");

const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];
let compiled = 0;
for (const [, attrs = "", source = ""] of scripts) {
  if (!source.trim()) continue;
  if (/type\s*=\s*["'](?:application\/json|application\/ld\+json|text\/template|text\/plain)["']/i.test(attrs)) continue;
  try {
    new Function(source);
    compiled++;
  } catch (error) {
    throw new Error("Inline script #" + (compiled + 1) + " has a syntax error: " + error.message);
  }
}
assert.ok(compiled >= 30, "Expected at least 30 executable inline scripts, found " + compiled);
assert.doesNotMatch(html, /(?:^|[,{])\s*(?:durak|poker)\s*:\s*\{\s*n\s*:/im, "Removed Durak and Poker game metadata must not return to the standalone project");
assert.doesNotMatch(html, /(?:G|META)\.(?:durak|poker)\b/i, "Removed Durak and Poker game modules must not return to the standalone project");
assert.doesNotMatch(html, /n\s*:\s*["'](?:Дурак|Покер)["']/i, "Removed Durak and Poker titles must not return to the game catalogue");
assert.match(html, /Math\.max\(0,lvl-1\)\*1\.2/, "Snake must gain speed smoothly with level");
assert.match(html, /id="umMobileGameControlsFix"/, "Mobile control sizing layer is missing");
assert.doesNotMatch(html, /(?:D|doc)\.body\.classList\.add\("fs"\)/, "A game must not force fullscreen on launch");
assert.match(html, /st\.hist\.push\(\{f:m\.f,t:m\.t\}\);sync\(st\);/, "Matchstick hint undo fix is missing");
assert.match(html, /id="umColoringModule"/, "Coloring album must be embedded in the one-file build");
assert.match(html, /META:META,ORDER:Object\.keys\(META\)/, "Game registry must expose metadata for extension modules");
assert.match(html, /A\.META\.coloring=\{n:"Раскраски по номерам"/, "Coloring album must be registered in the game catalogue");

console.log("HTML checks passed: " + compiled + " inline scripts compiled; version " + htmlVersion + ".");
