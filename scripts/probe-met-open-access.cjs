"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const sharp = require(path.join(process.cwd(), ".server-build/node_modules/sharp"));

const SEARCH_API = "https://collectionapi.metmuseum.org/public/collection/v1.1/search";
const OBJECT_API = "https://collectionapi.metmuseum.org/public/collection/v1/objects";
const OUT = path.join(process.cwd(), "artifacts/met-open-access-probe");
const SAMPLE_PER_THEME = Math.max(1, Math.min(5, Number(process.env.SAMPLE_PER_THEME || 2)));
const REQUEST_GAP_MS = 350;
const MAX_IMAGE_BYTES = 24 * 1024 * 1024;
const THEMES = [
  { theme: "nature", query: "landscape" },
  { theme: "nature", query: "flowers" },
  { theme: "animals", query: "animal" },
  { theme: "animals", query: "birds" },
  { theme: "cities", query: "architecture" },
  { theme: "cities", query: "cityscape" },
  { theme: "art", query: "painting" },
  { theme: "art", query: "sculpture" }
];

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let lastRequestAt = 0;

async function requestJson(url, label) {
  const wait = Math.max(0, REQUEST_GAP_MS - (Date.now() - lastRequestAt));
  if (wait) await sleep(wait);
  for (let attempt = 0; attempt < 4; attempt++) {
    lastRequestAt = Date.now();
    const response = await fetch(url, {
      headers: {
        "User-Agent": "UmnyMozg-OpenAccessAssetProbe/1.0 (GitHub: grexov2017-sys/Igra)",
        "Accept": "application/json"
      },
      signal: AbortSignal.timeout(30000)
    });
    if (response.ok) return response.json();
    if (![429, 500, 502, 503, 504].includes(response.status)) {
      throw new Error(label + " returned HTTP " + response.status);
    }
    const retryAfter = Number(response.headers.get("retry-after") || 0);
    const waitMs = Math.min(60000, Math.max(retryAfter * 1000, 1500 * (2 ** attempt)));
    process.stdout.write(label + " HTTP " + response.status + "; retry in " + Math.ceil(waitMs / 1000) + "s\n");
    await sleep(waitMs);
  }
  throw new Error(label + " failed after retries");
}

async function downloadImage(url, file) {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || parsed.hostname !== "images.metmuseum.org") {
    throw new Error("Untrusted Met image host: " + parsed.hostname);
  }
  const wait = Math.max(0, REQUEST_GAP_MS - (Date.now() - lastRequestAt));
  if (wait) await sleep(wait);
  lastRequestAt = Date.now();
  const response = await fetch(url, {
    headers: {
      "User-Agent": "UmnyMozg-OpenAccessAssetProbe/1.0 (GitHub: grexov2017-sys/Igra)",
      "Accept": "image/jpeg,image/*;q=0.8"
    },
    signal: AbortSignal.timeout(45000)
  });
  if (!response.ok) throw new Error("Image HTTP " + response.status);
  const type = String(response.headers.get("content-type") || "").toLowerCase();
  if (!type.startsWith("image/")) throw new Error("Unexpected image content type: " + type);
  const declared = Number(response.headers.get("content-length") || 0);
  if (declared > MAX_IMAGE_BYTES) throw new Error("Image exceeds 24 MiB");
  const buffer = Buffer.from(await response.arrayBuffer());
  if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) throw new Error("Invalid image size: " + buffer.length);
  const metadata = await sharp(buffer, { limitInputPixels: 100000000 }).metadata();
  if (!metadata.width || !metadata.height || metadata.width < 1200 || metadata.height < 800) {
    throw new Error("Image dimensions below 1200x800: " + metadata.width + "x" + metadata.height);
  }
  fs.writeFileSync(file, buffer);
  return { bytes: buffer.length, width: metadata.width, height: metadata.height, format: metadata.format };
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const results = [];
  const seen = new Set();
  const seenImageUrls = new Set();
  const seenImageHashes = new Set();
  const rejected = [];
  const acceptedByTheme = new Map();

  for (const search of THEMES) {
    process.stdout.write("Searching The Met Open Access: " + search.theme + " / " + search.query + "\n");
    const params = new URLSearchParams({
      q: search.query,
      hasImages: "true",
      offset: "0",
      limit: "100"
    });
    const listing = await requestJson(SEARCH_API + "?" + params, "Met search " + search.query);
    const ids = Array.isArray(listing.objectIDs) ? listing.objectIDs : [];

    for (const objectID of ids) {
      if ((acceptedByTheme.get(search.theme) || 0) >= SAMPLE_PER_THEME) break;
      if (seen.has(objectID)) continue;
      seen.add(objectID);
      try {
        const object = await requestJson(OBJECT_API + "/" + objectID, "Met object " + objectID);
        if (object.isPublicDomain !== true) { rejected.push({ objectID, theme: search.theme, reason: "not-public-domain" }); continue; }
        const title = String(object.title || "");
        if (/\b(necklace|rifle|firearm|weapon|pistol|sword)\b/i.test(title)) {
          rejected.push({ objectID, theme: search.theme, title, reason: "irrelevant-object-title" });
          continue;
        }
        const imageUrl = object.primaryImage || object.primaryImageSmall;
        if (!imageUrl) { rejected.push({ objectID, theme: search.theme, title, reason: "no-image" }); continue; }
        if (seenImageUrls.has(imageUrl)) {
          rejected.push({ objectID, theme: search.theme, title, reason: "duplicate-image-url" });
          continue;
        }
        const fileName = search.theme + "-" + objectID + ".jpg";
        const image = await downloadImage(imageUrl, path.join(OUT, fileName));
        const imageHash = crypto.createHash("sha256").update(fs.readFileSync(path.join(OUT, fileName))).digest("hex");
        if (seenImageHashes.has(imageHash)) {
          fs.unlinkSync(path.join(OUT, fileName));
          rejected.push({ objectID, theme: search.theme, title, reason: "duplicate-image-content" });
          continue;
        }
        seenImageUrls.add(imageUrl);
        seenImageHashes.add(imageHash);
        results.push({
          provider: "The Metropolitan Museum of Art",
          theme: search.theme,
          objectID,
          title: object.title || "",
          creator: object.artistDisplayName || "Unknown",
          objectDate: object.objectDate || "",
          department: object.department || "",
          isPublicDomain: true,
          license: "CC0-1.0",
          licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
          sourceUrl: object.objectURL || "https://www.metmuseum.org/art/collection/search/" + objectID,
          imageUrl,
          file: fileName,
          ...image
        });
        acceptedByTheme.set(search.theme, (acceptedByTheme.get(search.theme) || 0) + 1);
        process.stdout.write("Verified CC0 image " + objectID + ": " + image.width + "x" + image.height + ", " + image.bytes + " bytes\n");
      } catch (error) {
        process.stdout.write("Skipped object " + objectID + ": " + (error.message || error) + "\n");
      }
    }
    process.stdout.write("Theme query complete: " + search.query + "; theme total " + (acceptedByTheme.get(search.theme) || 0) + "/" + SAMPLE_PER_THEME + "\n");
  }

  const report = {
    generatedAt: new Date().toISOString(),
    provider: "The Metropolitan Museum of Art Open Access",
    searchApi: SEARCH_API,
    objectApi: OBJECT_API,
    licensePolicy: "Only objects with isPublicDomain === true are accepted; image redistribution uses CC0-1.0.",
    samplePerTheme: SAMPLE_PER_THEME,
    sampleLimitMeaning: "Maximum accepted images per top-level theme across all queries in that theme.",
    acceptedByTheme: Object.fromEntries(acceptedByTheme),
    verifiedImages: results.length,
    rejectedCandidates: rejected.length,
    rejected,
    themes: [...new Set(results.map(x => x.theme))],
    results
  };
  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 2));
  process.stdout.write("Met Open Access probe complete: " + results.length + " verified images. Report: " + path.join(OUT, "report.json") + "\n");
  if (results.length < 4) throw new Error("Probe rejected: fewer than four verified images were downloaded.");
}

main().catch(error => {
  console.error(error.stack || error.message || error);
  process.exitCode = 1;
});
