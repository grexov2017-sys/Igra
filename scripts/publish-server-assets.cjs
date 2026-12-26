"use strict";
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const SUPABASE_URL = String(process.env.SUPABASE_URL || "https://imlhbhmnmitryhonbqhl.supabase.co").replace(/\/$/, "");
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const BUCKET = process.env.SUPABASE_BUCKET || "game-assets";
const ROOT = process.cwd();
const INCLUDE = ["Hello World.html", "games", "engines", "portal", "assets", "data", "vendor"];
const EXT = new Set([".html", ".js", ".mjs", ".cjs", ".css", ".json", ".svg", ".png", ".jpg", ".jpeg", ".webp", ".avif", ".mp3", ".ogg", ".wav", ".woff", ".woff2", ".glb", ".gltf", ".wasm", ".txt"]);
const MIME = {
  ".html":"text/html", ".js":"application/javascript", ".mjs":"application/javascript",
  ".cjs":"application/javascript", ".css":"text/css", ".json":"application/json",
  ".svg":"image/svg+xml", ".png":"image/png", ".jpg":"image/jpeg", ".jpeg":"image/jpeg", ".webp":"image/webp",
  ".avif":"image/avif", ".mp3":"audio/mpeg", ".ogg":"audio/ogg", ".wav":"audio/wav",
  ".woff":"font/woff", ".woff2":"font/woff2", ".glb":"model/gltf-binary", ".gltf":"model/gltf+json",
  ".wasm":"application/wasm", ".txt":"text/plain"
};
if (!SERVICE_KEY) throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY GitHub Actions secret. No upload was attempted.");
function walk(p, out) {
  if (!fs.existsSync(p)) return;
  const st = fs.statSync(p);
  if (st.isFile()) {
    if (EXT.has(path.extname(p).toLowerCase())) out.push(p);
    return;
  }
  for (const name of fs.readdirSync(p)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    walk(path.join(p, name), out);
  }
}
const files = [];
for (const item of INCLUDE) walk(path.join(ROOT, item), files);
const unique = [...new Set(files)].sort();
const entryFile = path.join(ROOT, "Hello World.html");
if (!unique.includes(entryFile)) throw new Error("Main HTML entry point is missing.");
const runtimeFiles = unique.filter(file => file !== entryFile);
const artManifestFile = path.join(ROOT, "assets/generated-art/manifest.json");
if (!fs.existsSync(artManifestFile)) throw new Error("Generated-art manifest is missing. Build and verify original artwork before publishing.");
const artManifest = JSON.parse(fs.readFileSync(artManifestFile, "utf8"));
if (artManifest.puzzles?.count !== 1000 || artManifest.patterns?.count !== 21) throw new Error("Generated-art manifest must contain exactly 1,000 puzzle illustrations and 21 pattern templates.");
const artEntries = [
  ...Object.values(artManifest.puzzles.themes).flat(),
  ...Object.values(artManifest.patterns.types)
];
if (artEntries.length !== 1021) throw new Error("Generated-art manifest entry count is inconsistent.");
for (const item of artEntries) {
  const file = path.join(ROOT, item.path);
  if (!unique.includes(file)) throw new Error("Generated artwork is missing from the upload set: " + item.path);
  const digest = crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
  if (digest !== item.sha256) throw new Error("Generated artwork SHA-256 mismatch before upload: " + item.path);
}
function encodedPath(p) { return p.split(path.sep).map(encodeURIComponent).join("/"); }
async function upload(file) {
  const rel = path.relative(ROOT, file).split(path.sep).join("/");
  const objectPath = "site/" + rel;
  const url = SUPABASE_URL + "/storage/v1/object/" + encodeURIComponent(BUCKET) + "/" + encodedPath(objectPath);
  const ext = path.extname(file).toLowerCase();
  const body = fs.readFileSync(file);
  const res = await fetch(url, {
    method: "POST",
    headers: {
      apikey: SERVICE_KEY,
      Authorization: "Bearer " + SERVICE_KEY,
      "Content-Type": MIME[ext] || "application/octet-stream",
      "x-upsert": "true",
      "cache-control": rel === "Hello World.html" ? "no-cache" : "public, max-age=3600"
    },
    body
  });
  if (!res.ok) {
    const message = await res.text();
    throw new Error("Upload failed for " + rel + " (HTTP " + res.status + "): " + message.slice(0, 500));
  }
  return { path: rel, bytes: body.length };
}
async function verifyGeneratedArtPublicly() {
  let index = 0, verified = 0;
  async function worker() {
    while (index < artEntries.length) {
      const item = artEntries[index++];
      const publicUrl = SUPABASE_URL + "/storage/v1/object/public/" + encodeURIComponent(BUCKET) + "/" + encodedPath("site/" + item.path);
      const response = await fetch(publicUrl, { method: "HEAD", cache: "no-store" });
      if (!response.ok) throw new Error("Generated artwork is not publicly reachable: " + item.path + " (HTTP " + response.status + ")");
      const contentType = String(response.headers.get("content-type") || "").toLowerCase();
      if (!contentType.includes("image/svg+xml")) throw new Error("Generated artwork has an unexpected public content type: " + item.path + " (" + contentType + ")");
      verified++;
      if (verified % 100 === 0 || verified === artEntries.length) process.stdout.write("Verified public original artwork " + verified + "/" + artEntries.length + "\\n");
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker));
}
async function main() {
  let index = 0, completed = 0, bytes = 0;
  const results = [];
  async function worker() {
    while (index < runtimeFiles.length) {
      const file = runtimeFiles[index++];
      const result = await upload(file);
      completed++; bytes += result.bytes; results.push(result);
      process.stdout.write("Uploaded runtime " + completed + "/" + runtimeFiles.length + " " + result.path + "\n");
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
  await verifyGeneratedArtPublicly();
  const entryResult = await upload(entryFile);
  completed++; bytes += entryResult.bytes; results.push(entryResult);
  process.stdout.write("Published entry point last: " + entryResult.path + "\n");
  const checkUrl = SUPABASE_URL + "/storage/v1/object/public/" + encodeURIComponent(BUCKET) + "/site/Hello%20World.html";
  const check = await fetch(checkUrl, { method: "HEAD", cache: "no-store" });
  if (!check.ok) throw new Error("Public entry object verification failed: HTTP " + check.status);
  process.stdout.write(JSON.stringify({ uploaded: completed, bytes, bucket: BUCKET, entry: checkUrl }) + "\n");
}
main().catch(error => { console.error(error.message || error); process.exitCode = 1; });
