"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const sharp = require(path.join(process.cwd(), ".server-build/node_modules/sharp"));

const API = "https://api.gbif.org/v1/occurrence/search";
const OUT = path.join(process.cwd(), "artifacts/gbif-photo-probe");
const SAMPLE_PER_GROUP = Math.max(1, Math.min(5, Number(process.env.SAMPLE_PER_GROUP || 3)));
const GAP_MS = 1100;
const MAX_BYTES = 24 * 1024 * 1024;
const GROUPS = [
  { label: "plants", theme: "nature", taxonKey: 6 },
  { label: "birds", theme: "animals", taxonKey: 212 },
  { label: "mammals", theme: "animals", taxonKey: 359 },
  { label: "reptiles", theme: "animals", taxonKey: 358 },
  { label: "amphibians", theme: "animals", taxonKey: 131 },
  { label: "ray-finned-fish", theme: "animals", taxonKey: 204 }
];
const ACCEPTED = [
  { code: "cc0", url: "https://creativecommons.org/publicdomain/zero/1.0/" },
  { code: "cc-by", url: "https://creativecommons.org/licenses/by/4.0/" },
  { code: "cc-by-sa", url: "https://creativecommons.org/licenses/by-sa/4.0/" }
];
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let lastRequestAt = 0;

function normalizeLicense(value) {
  const s = String(value || "").toLowerCase().split("?")[0];
  if (s.includes("creativecommons.org/publicdomain/zero") || s === "cc0" || s.includes("cc0_1_0")) return "cc0";
  if (s.includes("creativecommons.org/licenses/by-sa/4.0") || s === "cc-by-sa") return "cc-by-sa";
  if (s.includes("creativecommons.org/licenses/by/4.0") || s === "cc-by") return "cc-by";
  return "";
}

async function getJson(url) {
  const wait = Math.max(0, GAP_MS - (Date.now() - lastRequestAt));
  if (wait) await sleep(wait);
  lastRequestAt = Date.now();
  const response = await fetch(url, { headers: { "User-Agent": "UmnyMozg-GBIF-OpenAssetProbe/1.0 (GitHub: grexov2017-sys/Igra)", Accept: "application/json" }, signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error("GBIF API HTTP " + response.status);
  return response.json();
}

async function downloadImage(url, file) {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) throw new Error("Image URL must be public HTTPS");
  const wait = Math.max(0, GAP_MS - (Date.now() - lastRequestAt));
  if (wait) await sleep(wait);
  lastRequestAt = Date.now();
  const response = await fetch(url, { headers: { "User-Agent": "UmnyMozg-GBIF-OpenAssetProbe/1.0 (GitHub: grexov2017-sys/Igra)" }, signal: AbortSignal.timeout(45000), redirect: "follow" });
  if (!response.ok) throw new Error("Image HTTP " + response.status);
  if (!String(response.headers.get("content-type") || "").toLowerCase().startsWith("image/")) throw new Error("Response is not an image");
  const buffer = Buffer.from(await response.arrayBuffer());
  if (!buffer.length || buffer.length > MAX_BYTES) throw new Error("Invalid image size: " + buffer.length);
  const meta = await sharp(buffer, { limitInputPixels: 100000000 }).metadata();
  if (!meta.width || !meta.height || Math.max(meta.width, meta.height) < 1200 || Math.min(meta.width, meta.height) < 800) throw new Error("Image dimensions below 1200x800: " + meta.width + "x" + meta.height);
  const sample = await sharp(buffer).resize({ width: 512, height: 512, fit: "inside", withoutEnlargement: true }).greyscale().raw().toBuffer({ resolveWithObject: true });
  const data = sample.data, w = sample.info.width, h = sample.info.height, c = sample.info.channels;
  let sum = 0, sum2 = 0, count = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = (y * w + x) * c;
    const lap = data[i-c] + data[i+c] + data[i-w*c] + data[i+w*c] - 4*data[i];
    sum += lap; sum2 += lap*lap; count++;
  }
  const variance = sum2 / Math.max(1,count) - (sum / Math.max(1,count)) ** 2;
  if (variance < 180) throw new Error("Insufficient sharpness: " + variance.toFixed(1));
  fs.writeFileSync(file, buffer);
  return { bytes: buffer.length, width: meta.width, height: meta.height, format: meta.format, sharpnessScore: Number(variance.toFixed(1)) };
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const results = [], rejected = [], seenHashes = new Set(), seenUrls = new Set();
  for (const group of GROUPS) {
    const params = new URLSearchParams({
      taxonKey: String(group.taxonKey), mediaType: "StillImage",
      basisOfRecord: "HUMAN_OBSERVATION", hasCoordinate: "true",
      limit: "300", offset: "0", facet: "false"
    });
    params.append("license", "CC0_1_0");
    params.append("license", "CC_BY_4_0");
    params.append("license", "CC_BY_SA_4_0");
    process.stdout.write("GBIF search " + group.label + " (taxonKey " + group.taxonKey + ")\\n");
    for (let offset = 0; offset < 1500 && results.filter(x => x.group === group.label).length < SAMPLE_PER_GROUP; offset += 300) {
      params.set("offset", String(offset));
      const listing = await getJson(API + "?" + params.toString());
      const occurrences = Array.isArray(listing.results) ? listing.results : [];
      if (!occurrences.length) break;
      for (const occurrence of occurrences) {
        if (results.filter(x => x.group === group.label).length >= SAMPLE_PER_GROUP) break;
      const mediaItems = Array.isArray(occurrence.media) ? occurrence.media : [];
      for (let i = 0; i < mediaItems.length; i++) {
        if (results.filter(x => x.group === group.label).length >= SAMPLE_PER_GROUP) break;
        const media = mediaItems[i];
        if (media.type !== "StillImage" || !media.identifier) continue;
        const mediaLicense = normalizeLicense(media.license);
        if (!mediaLicense) {
          rejected.push({ occurrenceKey: occurrence.key, group: group.label, reason: "media-item-has-no-accepted-explicit-license", mediaLicense: media.license || null });
          continue;
        }
        if (seenUrls.has(media.identifier)) continue;
        const tmp = path.join(OUT, "." + group.label + "-" + occurrence.key + "-" + i + ".tmp");
        try {
          const image = await downloadImage(media.identifier, tmp);
          const hash = crypto.createHash("sha256").update(fs.readFileSync(tmp)).digest("hex");
          if (seenHashes.has(hash)) { fs.unlinkSync(tmp); rejected.push({ occurrenceKey: occurrence.key, group: group.label, reason: "duplicate-image-content" }); continue; }
          const file = group.theme + "-" + group.label + "-" + occurrence.key + ".jpg";
          fs.renameSync(tmp, path.join(OUT, file));
          seenHashes.add(hash); seenUrls.add(media.identifier);
          results.push({
            provider: "GBIF", group: group.label, theme: group.theme,
            occurrenceKey: occurrence.key, scientificName: occurrence.scientificName || "",
            basisOfRecord: occurrence.basisOfRecord || "",
            photographer: media.creator || media.rightsHolder || occurrence.recordedBy || "",
            rightsHolder: media.rightsHolder || "",
            mediaLicense, licenseUrl: ACCEPTED.find(x => x.code === mediaLicense).url,
            occurrenceLicense: occurrence.license || "",
            sourceUrl: "https://www.gbif.org/occurrence/" + occurrence.key,
            imageUrl: media.identifier, file, ...image
          });
          process.stdout.write("Candidate " + group.label + ": " + occurrence.scientificName + " (" + mediaLicense + ")\\n");
          break;
        } catch (error) {
          rejected.push({ occurrenceKey: occurrence.key, group: group.label, mediaUrl: media.identifier, reason: error.message || String(error) });
          if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
        }
      }
      }
      if (occurrences.length < 300) break;
    }
    process.stdout.write("Group total " + group.label + ": " + results.filter(x => x.group === group.label).length + "/" + SAMPLE_PER_GROUP + "\\n");
  }
  const report = {
    generatedAt: new Date().toISOString(), provider: "GBIF Occurrence API", api: API,
    licensePolicy: "Require an explicit accepted license on each media item (CC0, CC BY 4.0, or CC BY-SA 4.0). The occurrence record license is recorded separately and is never substituted for media rights.",
    searchPolicy: "Taxon-keyed occurrence search, StillImage, HUMAN_OBSERVATION, coordinate-present. All files are candidates for human visual review, not production-approved assets.",
    samplePerGroup: SAMPLE_PER_GROUP, groups: GROUPS, acceptedByGroup: Object.fromEntries(GROUPS.map(g => [g.label, results.filter(x => x.group === g.label).length])),
    verifiedImages: results.length, rejectedCandidates: rejected.length, rejected, results
  };
  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 2));
  process.stdout.write("GBIF probe complete: " + results.length + " candidates.\\n");
  if (results.length < GROUPS.length) throw new Error("Probe rejected: fewer than one licensed image in one or more groups.");
}
main().catch(error => { console.error(error.stack || error.message || error); process.exitCode = 1; });
