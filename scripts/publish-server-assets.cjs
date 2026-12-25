"use strict";
const fs = require("node:fs");
const path = require("node:path");

const SUPABASE_URL = String(process.env.SUPABASE_URL || "https://imlhbhmnmitryhonbqhl.supabase.co").replace(/\/$/, "");
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const BUCKET = process.env.SUPABASE_BUCKET || "game-assets";
const ROOT = process.cwd();
const INCLUDE = ["Hello World.html", "games", "engines", "portal", "assets", "data", "vendor"];
const EXT = new Set([".html", ".js", ".mjs", ".cjs", ".css", ".json", ".svg", ".png", ".jpg", ".jpeg", ".webp", ".avif", ".mp3", ".ogg", ".wav", ".woff", ".woff2", ".glb", ".gltf", ".wasm", ".txt"]);
const MIME = {
  ".html":"text/html; charset=utf-8", ".js":"application/javascript; charset=utf-8", ".mjs":"application/javascript; charset=utf-8",
  ".cjs":"application/javascript; charset=utf-8", ".css":"text/css; charset=utf-8", ".json":"application/json; charset=utf-8",
  ".svg":"image/svg+xml", ".png":"image/png", ".jpg":"image/jpeg", ".jpeg":"image/jpeg", ".webp":"image/webp",
  ".avif":"image/avif", ".mp3":"audio/mpeg", ".ogg":"audio/ogg", ".wav":"audio/wav",
  ".woff":"font/woff", ".woff2":"font/woff2", ".glb":"model/gltf-binary", ".gltf":"model/gltf+json",
  ".wasm":"application/wasm", ".txt":"text/plain; charset=utf-8"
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
async function unpublishEntry() {
  const publicUrl = SUPABASE_URL + "/storage/v1/object/public/" + encodeURIComponent(BUCKET) + "/site/Hello%20World.html";
  const current = await fetch(publicUrl, { method: "HEAD", cache: "no-store" });
  if (current.status === 404) return;
  if (!current.ok) throw new Error("Could not inspect the current entry point (HTTP " + current.status + ").");
  const url = SUPABASE_URL + "/storage/v1/object/" + encodeURIComponent(BUCKET);
  const response = await fetch(url, {
    method: "DELETE",
    headers: {
      apikey: SERVICE_KEY,
      Authorization: "Bearer " + SERVICE_KEY,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ prefixes: ["site/Hello World.html"] })
  });
  if (!response.ok) throw new Error("Could not close the old entry point before deployment (HTTP " + response.status + ").");
}
async function main() {
  let index = 0, completed = 0, bytes = 0;
  const results = [];
  await unpublishEntry();
  async function worker() {
    while (index < runtimeFiles.length) {
      const file = runtimeFiles[index++];
      const result = await upload(file);
      completed++; bytes += result.bytes; results.push(result);
      process.stdout.write("Uploaded runtime " + completed + "/" + runtimeFiles.length + " " + result.path + "\n");
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
  const entryResult = await upload(entryFile);
  completed++; bytes += entryResult.bytes; results.push(entryResult);
  process.stdout.write("Published entry point last: " + entryResult.path + "\n");
  const checkUrl = SUPABASE_URL + "/storage/v1/object/public/" + encodeURIComponent(BUCKET) + "/site/Hello%20World.html";
  const check = await fetch(checkUrl, { method: "HEAD", cache: "no-store" });
  if (!check.ok) throw new Error("Public entry object verification failed: HTTP " + check.status);
  process.stdout.write(JSON.stringify({ uploaded: completed, bytes, bucket: BUCKET, entry: checkUrl }) + "\n");
}
main().catch(error => { console.error(error.message || error); process.exitCode = 1; });
