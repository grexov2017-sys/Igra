"use strict";
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");
const sharp = require(path.join(process.cwd(), ".server-build/node_modules/sharp"));

const ROOT = process.cwd();
const SOURCE = path.join(ROOT, "games/jigsaw-commons-catalog.js");
const MAX_TOTAL_BYTES = 900 * 1024 * 1024;
const MAX_INPUT_BYTES = 64 * 1024 * 1024;
const CONCURRENCY = 1;
const ALLOWED_LICENSES = new Set(["CC0", "PDM", "BY", "BY-SA"]);
const sourceText = fs.readFileSync(SOURCE, "utf8");
const sandbox = {};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.runInNewContext(sourceText, sandbox, { timeout: 15000 });
const seed = sandbox.UMJigsawCommonsSeed;
if (!seed || !seed.themes) throw new Error("Wikimedia Commons seed is missing.");
function hashId(value) {
  const s = String(value); let a = 2166136261, b = 2246822519;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 3266489917); }
  return ("00000000" + (a >>> 0).toString(16)).slice(-8) + ("00000000" + (b >>> 0).toString(16)).slice(-8);
}
const items = [];
const ids = new Set();
for (const [theme, rows] of Object.entries(seed.themes)) {
  if (!Array.isArray(rows)) throw new Error("Invalid puzzle theme: " + theme);
  for (const item of rows) {
    if (!item || !item.id || item.theme !== theme || ids.has(item.id)) throw new Error("Duplicate or invalid puzzle item: " + (item && item.id));
    if (!ALLOWED_LICENSES.has(String(item.license || "").toUpperCase())) throw new Error("Unapproved license for " + item.id);
    if (!item.creator || !item.sourceUrl || !item.licenseUrl || !item.licenseVersion || !item.licenseUrl.includes("/" + item.licenseVersion) || Number(item.width) < 1200 || Number(item.height) < 800) throw new Error("Incomplete attribution, license version or dimensions for " + item.id);
    const original = item.originalImageUrl || item.imageUrl;
    let url;
    try { url = new URL(original); } catch (_) { throw new Error("Invalid original image URL for " + item.id); }
    if (url.protocol !== "https:" || url.hostname !== "upload.wikimedia.org") throw new Error("Non-Wikimedia image source rejected for " + item.id);
    const expected = "assets/puzzles/" + theme + "/" + hashId(item.id) + ".webp";
    if (item.serverImagePath !== expected) throw new Error("Runtime path hash mismatch for " + item.id);
    ids.add(item.id);
    items.push({ id: item.id, theme, title: item.title, creator: item.creator, creatorUrl: item.creatorUrl || "", sourceUrl: item.sourceUrl,
      license: item.license, licenseVersion: item.licenseVersion, licenseUrl: item.licenseUrl,
      width: Number(item.width), height: Number(item.height), originalImageUrl: original, fallbackImageUrl: item.fallbackImageUrl || "", path: expected });
  }
}
if (items.length !== Number(seed.target) || items.length !== 1000) throw new Error("Expected exactly 1,000 unique licensed puzzle images; found " + items.length);
function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
async function fetchImage(item) {
  let last;
  let resolvedCommonsThumbnail = item.fallbackImageUrl || "";
  let commonsThumbnailAttempted = false;
  for (let attempt = 0; attempt < 6; attempt++) {
    process.stdout.write("Downloading " + item.id + " (attempt " + (attempt + 1) + "/6)\\n");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    try {
      const sourceUrl = new URL(item.originalImageUrl);
      const proxyUrls = [
        "https://images.weserv.nl/?url=" + encodeURIComponent(sourceUrl.host + sourceUrl.pathname),
        "https://wsrv.nl/?url=" + encodeURIComponent(sourceUrl.host + sourceUrl.pathname)
      ];
      if (attempt === 1 && !resolvedCommonsThumbnail && !commonsThumbnailAttempted) {
        commonsThumbnailAttempted = true;
        const pageMatch = String(item.sourceUrl || "").match(/(?:page\\/|pageid=)(\\d+)/);
        if (pageMatch) {
          const apiUrl = "https://commons.wikimedia.org/w/api.php?action=query&pageids=" + pageMatch[1] +
            "&prop=imageinfo&iiprop=url&iiurlwidth=3840&format=json";
          process.stdout.write("Resolving official Commons thumbnail for " + item.id + "\\n");
          const apiResponse = await fetch(apiUrl, {
            signal: controller.signal, redirect: "follow",
            headers: { "User-Agent": "UmnyMozg-GameAssetMirror/1.0 (licensed image asset preparation)", "Accept": "application/json" }
          });
          if (apiResponse.ok) {
            const apiData = await apiResponse.json();
            const pages = apiData && apiData.query && apiData.query.pages;
            const page = pages && Object.values(pages)[0];
            const thumb = page && page.imageinfo && page.imageinfo[0] && page.imageinfo[0].thumburl;
            if (thumb && new URL(thumb).hostname === "upload.wikimedia.org") resolvedCommonsThumbnail = thumb;
          } else {
            process.stdout.write("Commons thumbnail API returned HTTP " + apiResponse.status + "\\n");
          }
        }
      }
      const candidates = [item.originalImageUrl, resolvedCommonsThumbnail, ...proxyUrls].filter(Boolean);
      const candidateIndex = Math.min(attempt, candidates.length - 1);
      const requestUrl = candidates[candidateIndex];
      const sourceName = requestUrl === item.originalImageUrl ? "Wikimedia original"
        : requestUrl === resolvedCommonsThumbnail ? "official Commons thumbnail"
        : requestUrl === proxyUrls[0] ? "weserv proxy" : "wsrv proxy";
      process.stdout.write("Source " + sourceName + " for " + item.id + "\\n");
      const response = await fetch(requestUrl, {
        signal: controller.signal, redirect: "follow",
        headers: { "User-Agent": "UmnyMozg-GameAssetMirror/1.0 (licensed image asset preparation)", "Accept": "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8" }
      });
      if (!response.ok) {
        const retryAfter = response.headers.get("retry-after");
        const retrySeconds = retryAfter && /^\\d+(?:\\.\\d+)?$/.test(retryAfter) ? Number(retryAfter) : 0;
        const retryDate = retryAfter && !retrySeconds ? Date.parse(retryAfter) : NaN;
        const waitMs = response.status === 404 ? 0 : attempt === 0 ? 1000
          : retrySeconds > 0 ? Math.min(15000, retrySeconds * 1000)
          : Number.isFinite(retryDate) ? Math.min(15000, Math.max(1000, retryDate - Date.now()))
          : 0;
        const error = new Error("HTTP " + response.status);
        error.retryAfterMs = waitMs;
        throw error;
      }
      const type = String(response.headers.get("content-type") || "").toLowerCase();
      const length = Number(response.headers.get("content-length") || 0);
      if (type && !type.startsWith("image/")) throw new Error("not an image (" + type + ")");
      if (length > MAX_INPUT_BYTES) throw new Error("source image exceeds 64 MiB");
      const input = Buffer.from(await response.arrayBuffer());
      if (!input.length || input.length > MAX_INPUT_BYTES) throw new Error("invalid image size " + input.length);
      const pipeline = sharp(input, { limitInputPixels: 120000000 }).rotate();
      const metadata = await pipeline.metadata();
      if (!metadata.width || !metadata.height || metadata.width < 1200 || metadata.height < 800) throw new Error("source dimensions below 1200x800");
      const output = await pipeline.resize({ width: 2048, height: 2048, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 84, effort: 4, smartSubsample: true }).toBuffer();
      if (!output.length || output.length > 50 * 1024 * 1024) throw new Error("processed file exceeds Storage object limit");
      return { buffer: output, width: metadata.width, height: metadata.height };
    } catch (error) {
      last = error;
      if (attempt < 5) {
        const backoff = Math.min(60000, 3000 * (2 ** attempt));
        const waitMs = Math.max(backoff, Number(last && last.retryAfterMs) || 0);
        process.stdout.write("Retry " + item.id + " after " + Math.ceil(waitMs / 1000) + "s: " + (last && last.message || "unknown error") + "\\n");
        await sleep(waitMs);
      }
    } finally { clearTimeout(timer); }
  }
  throw new Error("Could not mirror " + item.id + ": " + (last && last.message || "unknown error"));
}
async function main() {
  let index = 0, completed = 0, totalBytes = 0;
  const startedAt = Date.now();
  process.stdout.write("Starting puzzle mirror: " + items.length + " images; resumable local files will be reused.\n");
  const manifestItems = new Array(items.length);
  async function worker() {
    while (true) {
      const current = index++;
      if (current >= items.length) return;
      const item = items[current];
      process.stdout.write("Progress " + (current + 1) + "/" + items.length + ": " + item.id + "\n");
      const out = path.join(ROOT, item.path);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      let result;
      if (fs.existsSync(out) && fs.statSync(out).size > 128) {
        result = { buffer: fs.readFileSync(out), width: item.width, height: item.height };
      } else {
        await sleep(1000);
        result = await fetchImage(item);
        fs.writeFileSync(out, result.buffer);
      }
      totalBytes += result.buffer.length;
      if (totalBytes > MAX_TOTAL_BYTES) throw new Error("Puzzle image mirror exceeds 900 MiB Storage budget.");
      manifestItems[current] = {
        id: item.id, theme: item.theme, title: item.title, creator: item.creator, creatorUrl: item.creatorUrl,
        sourceUrl: item.sourceUrl, license: item.license, licenseVersion: item.licenseVersion,
        licenseUrl: item.licenseUrl, path: item.path, width: result.width, height: result.height,
        bytes: result.buffer.length, sha256: crypto.createHash("sha256").update(result.buffer).digest("hex")
      };
      completed++;
      process.stdout.write("Mirrored " + completed + "/" + items.length + " puzzle images (" + (totalBytes / 1024 / 1024).toFixed(1) + " MiB; " + Math.round((Date.now() - startedAt) / 1000) + "s elapsed)\\n");
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  const manifest = { version: 1, provider: "Wikimedia Commons", format: "webp", maxDimension: 2048,
    quality: 84, total: manifestItems.length, totalBytes, generatedAt: new Date().toISOString(), items: manifestItems };
  const manifestPath = path.join(ROOT, "assets/puzzles/manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest));
  const appManifestPath = path.join(ROOT, "assets/manifest.json");
  const appManifest = JSON.parse(fs.readFileSync(appManifestPath, "utf8"));
  appManifest.games = appManifest.games || {};
  const firstPerTheme = Object.keys(seed.themes).map(theme => {
    const first = seed.themes[theme][0];
    return { path: first.serverImagePath, required: true, alt: first.title, theme };
  });
  appManifest.games.jigsaw = {
    images: firstPerTheme,
    requiredFiles: ["assets/puzzles/manifest.json"]
  };
  appManifest.games.chess = { requiredFiles: ["vendor/three-r128.min.js"] };
  appManifest.games.durak = {
    requiredFiles: ["games/durak-vip.html", "games/durak-rules.js", "vendor/three.module.js", "vendor/supabase-js.mjs"]
  };
  const existingLicenses = (Array.isArray(appManifest.licenses) ? appManifest.licenses : [])
    .filter(entry => !entry || typeof entry.path !== "string" || !entry.path.startsWith("assets/puzzles/"));
  const puzzleLicenses = manifestItems.map(item => {
    const spdx = item.license === "BY" ? "CC-BY-" + item.licenseVersion : "CC-BY-SA-" + item.licenseVersion;
    const attributionText = [item.creator, item.creatorUrl, item.title, item.sourceUrl, "Licensed under " + spdx].filter(Boolean).join(". ");
    return {
      path: item.path, spdx, creator: item.creator, title: item.title,
      sourceUrl: item.sourceUrl, licenseUrl: item.licenseUrl,
      redistribution: true, commercialUse: true, attributionText,
      shareAlike: item.license === "BY-SA", sha256: item.sha256
    };
  });
  const puzzleManifestSha = crypto.createHash("sha256").update(fs.readFileSync(manifestPath)).digest("hex");
  puzzleLicenses.push({
    path: "assets/puzzles/manifest.json", spdx: "MIT", creator: "Igra project",
    title: "Wikimedia Commons puzzle asset manifest",
    sourceUrl: "https://github.com/grexov2017-sys/Igra/tree/redesign/portal-foundation/assets/puzzles",
    licenseUrl: "https://opensource.org/license/mit",
    redistribution: true, commercialUse: true, sha256: puzzleManifestSha
  });
  appManifest.licenses = existingLicenses.concat(puzzleLicenses);
  fs.writeFileSync(appManifestPath, JSON.stringify(appManifest, null, 2));
  process.stdout.write(JSON.stringify({ mirrored: completed, totalBytes, firstImagesRequired: firstPerTheme.length,
    requiredFiles: ["assets/puzzles/manifest.json", "vendor/three-r128.min.js", "games/durak-vip.html", "games/durak-rules.js", "vendor/three.module.js", "vendor/supabase-js.mjs"] }) + "\n");
}
main().catch(error => { console.error(error.message || error); process.exitCode = 1; });
