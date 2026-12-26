"use strict";
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const ROOT = process.cwd();
const PROJECT_URL = "https://imlhbhmnmitryhonbqhl.supabase.co";
const BUCKET = "game-assets";
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const MAX_OBJECT_BYTES = 50 * 1024 * 1024;
const CONCURRENCY = 3;

function safeKey(value) {
  return typeof value === "string" &&
    /^assets\/puzzles\/[a-z0-9_-]+\/[a-f0-9]{16}\.webp$/.test(value);
}
function sha256(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}
function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
async function requestWithRetry(url, options, label) {
  let last;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const response = await fetch(url, options);
      if (response.ok) return response;
      const body = await response.text().catch(() => "");
      const error = new Error(label + " HTTP " + response.status + (body ? ": " + body.slice(0, 300) : ""));
      error.retryable = [408, 429, 500, 502, 503, 504].includes(response.status);
      if (!error.retryable) throw error;
      last = error;
    } catch (error) {
      last = error;
      if (error.retryable !== true || attempt === 3) break;
    }
    await sleep(Math.min(30000, 1000 * (2 ** attempt)));
  }
  throw last || new Error(label + " failed");
}
async function main() {
  if (!SERVICE_KEY) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not configured; no Storage upload was attempted.");
  const partialPath = path.join(ROOT, "assets/puzzles/manifest.partial.json");
  const completePath = path.join(ROOT, "assets/puzzles/manifest.json");
  const manifestPath = fs.existsSync(partialPath) ? partialPath : completePath;
  if (!fs.existsSync(manifestPath)) throw new Error("No partial or complete puzzle manifest exists; refusing to upload unverified assets.");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  if (manifest.version !== 1 || !Array.isArray(manifest.items) || manifest.items.length !== Number(manifest.mirrored)) {
    throw new Error("Puzzle manifest shape/count is invalid.");
  }
  if (manifest.total !== 1000 || manifest.items.length < 1 || manifest.items.length > 1000) {
    throw new Error("Puzzle manifest does not describe a valid subset of the 1,000-item catalog.");
  }
  const credentialKind = SERVICE_KEY.startsWith("sb_secret_") ? "Supabase secret API key" :
    SERVICE_KEY.startsWith("sb_publishable_") ? "publishable key (not allowed for uploads)" :
    SERVICE_KEY.split(".").length === 3 ? "JWT role " + (() => { try { return JSON.parse(Buffer.from(SERVICE_KEY.split(".")[1], "base64url").toString("utf8")).role || "unknown"; } catch (_) { return "unknown"; } })() :
    "unknown key format";
  process.stdout.write("Supabase upload credential check: " + credentialKind + "\\n");
  if (credentialKind.includes("publishable") || credentialKind.includes("JWT role anon") || credentialKind.includes("JWT role authenticated")) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is not a service-role credential. Replace the GitHub Actions secret with the project's service_role JWT (never publishable/anon).");
  }
  const headers = { apikey: SERVICE_KEY };
  // Legacy JWT service-role keys need Authorization; newer sb_secret_* API keys do not.
  if (SERVICE_KEY.startsWith("eyJ")) headers.Authorization = "Bearer " + SERVICE_KEY;
  let next = 0, uploaded = 0, bytes = 0;
  const failures = [];
  async function worker() {
    while (true) {
      const index = next++;
      if (index >= manifest.items.length) return;
      const item = manifest.items[index];
      const allowedLicenses = new Set(["CC0", "PDM", "BY", "BY-SA"]);
      const sourceIsSecure = value => { try { return new URL(value).protocol === "https:"; } catch (_) { return false; } };
      if (!item || !safeKey(item.path) || !/^[a-f0-9]{64}$/.test(String(item.sha256 || "")) ||
          !allowedLicenses.has(String(item.license || "").toUpperCase()) ||
          !String(item.creator || "").trim() || !String(item.licenseVersion || "").trim() ||
          !sourceIsSecure(item.sourceUrl) || !sourceIsSecure(item.licenseUrl)) {
        failures.push({ id: item && item.id, reason: "invalid path, checksum, attribution or commercial-use license metadata" });
        continue;
      }
      const localPath = path.join(ROOT, item.path);
      if (!fs.existsSync(localPath)) {
        failures.push({ id: item.id, reason: "local file missing" });
        continue;
      }
      const body = fs.readFileSync(localPath);
      if (!body.length || body.length > MAX_OBJECT_BYTES || sha256(body) !== item.sha256 || body.length !== Number(item.bytes)) {
        failures.push({ id: item.id, reason: "file size or SHA-256 mismatch" });
        continue;
      }
      const key = item.path.slice("assets/".length);
      const url = PROJECT_URL + "/storage/v1/object/" + BUCKET + "/" + key.split("/").map(encodeURIComponent).join("/");
      await requestWithRetry(url, {
        method: "POST",
        headers: { ...headers, "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable", "x-upsert": "true" },
        body
      }, "Upload " + item.id);
      const publicUrl = PROJECT_URL + "/storage/v1/object/public/" + BUCKET + "/" + key.split("/").map(encodeURIComponent).join("/");
      const verify = await requestWithRetry(publicUrl, { method: "HEAD" }, "Verify public object " + item.id);
      const length = Number(verify.headers.get("content-length") || 0);
      if (length && length !== body.length) throw new Error("Public object size mismatch for " + item.id);
      uploaded++;
      bytes += body.length;
      if (uploaded % 20 === 0 || uploaded === manifest.items.length) {
        process.stdout.write("Supabase Storage: verified " + uploaded + "/" + manifest.items.length + " objects (" + (bytes / 1048576).toFixed(1) + " MiB)\\n");
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  if (failures.length) {
    fs.writeFileSync(path.join(ROOT, "assets/puzzles/storage-upload-failures.json"), JSON.stringify({ total: manifest.items.length, uploaded, failures }, null, 2));
    throw new Error("Storage upload incomplete: " + failures.length + " local assets failed validation.");
  }
  const remoteManifest = {
    version: 1, provider: manifest.provider, format: "webp", total: 1000,
    mirrored: manifest.items.length, complete: manifest.complete === true && manifest.items.length === 1000,
    totalBytes: bytes, generatedAt: manifest.generatedAt, publishedAt: new Date().toISOString(),
    items: manifest.items.map(item => ({ ...item, path: item.path.slice("assets/".length) }))
  };
  const manifestUrl = PROJECT_URL + "/storage/v1/object/" + BUCKET + "/puzzles/manifest.json";
  await requestWithRetry(manifestUrl, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json", "Cache-Control": "public, max-age=60", "x-upsert": "true" },
    body: JSON.stringify(remoteManifest)
  }, "Publish puzzle manifest");
  const publicManifest = PROJECT_URL + "/storage/v1/object/public/" + BUCKET + "/puzzles/manifest.json";
  await requestWithRetry(publicManifest, { method: "HEAD" }, "Verify public puzzle manifest");
  const report = { bucket: BUCKET, totalCatalog: 1000, uploaded: uploaded, complete: remoteManifest.complete,
    bytes, manifestUrl: publicManifest, generatedAt: new Date().toISOString() };
  fs.writeFileSync(path.join(ROOT, "assets/puzzles/storage-upload-report.json"), JSON.stringify(report, null, 2));
  process.stdout.write(JSON.stringify(report) + "\\n");
}
main().catch(error => { console.error(error.message || error); process.exitCode = 1; });
