"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const sharp = require(path.join(process.cwd(), ".server-build/node_modules/sharp"));

const API = "https://api.inaturalist.org/v1/observations";
const OUT = path.join(process.cwd(), "artifacts/inaturalist-photo-probe");
const SAMPLE_PER_GROUP = Math.max(1, Math.min(5, Number(process.env.SAMPLE_PER_GROUP || 3)));
const GAP_MS = 1100;
const MAX_BYTES = 24 * 1024 * 1024;
const ALLOWED_LICENSES = new Set(["cc0", "cc-by", "cc-by-sa"]);
const THEMES = [
  { theme: "nature", iconicTaxon: "Plantae", label: "plants" },
  { theme: "animals", iconicTaxon: "Aves", label: "birds" },
  { theme: "animals", iconicTaxon: "Mammalia", label: "mammals" },
  { theme: "animals", iconicTaxon: "Reptilia", label: "reptiles" },
  { theme: "animals", iconicTaxon: "Amphibia", label: "amphibians" },
  { theme: "animals", iconicTaxon: "Actinopterygii", label: "ray-finned fish" }
];

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let lastRequestAt = 0;

async function requestJson(url) {
  const wait = Math.max(0, GAP_MS - (Date.now() - lastRequestAt));
  if (wait) await sleep(wait);
  lastRequestAt = Date.now();
  const response = await fetch(url, {
    headers: {
      "User-Agent": "UmnyMozg-OpenAccessAssetProbe/1.0 (GitHub: grexov2017-sys/Igra)",
      "Accept": "application/json"
    },
    signal: AbortSignal.timeout(30000)
  });
  if (!response.ok) throw new Error("iNaturalist API HTTP " + response.status);
  return response.json();
}

function laplacianVariance(data, width, height, channels) {
  const values = [];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = (y * width + x) * channels;
      const center = data[i];
      const lap = data[i - channels] + data[i + channels] +
        data[i - width * channels] + data[i + width * channels] - 4 * center;
      values.push(lap);
    }
  }
  const mean = values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
  return values.reduce((sum, value) => sum + ((value - mean) ** 2), 0) / Math.max(1, values.length);
}

async function downloadImage(url, file) {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || parsed.hostname !== "inaturalist-open-data.s3.amazonaws.com") {
    throw new Error("Untrusted iNaturalist image host: " + parsed.hostname);
  }
  const wait = Math.max(0, GAP_MS - (Date.now() - lastRequestAt));
  if (wait) await sleep(wait);
  lastRequestAt = Date.now();
  const response = await fetch(url, {
    headers: { "User-Agent": "UmnyMozg-OpenAccessAssetProbe/1.0 (GitHub: grexov2017-sys/Igra)" },
    signal: AbortSignal.timeout(45000)
  });
  if (!response.ok) throw new Error("Image HTTP " + response.status);
  const type = String(response.headers.get("content-type") || "").toLowerCase();
  if (!type.startsWith("image/")) throw new Error("Unexpected image content type: " + type);
  const declared = Number(response.headers.get("content-length") || 0);
  if (declared > MAX_BYTES) throw new Error("Image exceeds 24 MiB");
  const buffer = Buffer.from(await response.arrayBuffer());
  if (!buffer.length || buffer.length > MAX_BYTES) throw new Error("Invalid image size: " + buffer.length);
  const meta = await sharp(buffer, { limitInputPixels: 100000000 }).metadata();
  if (!meta.width || !meta.height || Math.max(meta.width, meta.height) < 1200 || Math.min(meta.width, meta.height) < 800) {
    throw new Error("Image dimensions below 1200x800 minimum: " + meta.width + "x" + meta.height);
  }
  const sample = await sharp(buffer, { limitInputPixels: 100000000 })
    .resize({ width: 512, height: 512, fit: "inside", withoutEnlargement: true })
    .greyscale().raw().toBuffer({ resolveWithObject: true });
  const sharpness = laplacianVariance(sample.data, sample.info.width, sample.info.height, sample.info.channels);
  if (sharpness < 220) {
    throw new Error("Image rejected as insufficiently sharp (Laplacian variance " + sharpness.toFixed(1) + "; minimum 220)");
  }
  fs.writeFileSync(file, buffer);
  return { bytes: buffer.length, width: meta.width, height: meta.height, format: meta.format, sharpnessScore: Number(sharpness.toFixed(1)) };
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const results = [];
  const rejected = [];
  const seenObservations = new Set();
  const seenUrls = new Set();
  const seenHashes = new Set();
  const seenTaxaByTheme = new Map();
  const acceptedByTheme = new Map();

  const acceptedByGroup = new Map();

  for (const search of THEMES) {
    const groupLimit = SAMPLE_PER_GROUP;
    if ((acceptedByGroup.get(search.label) || 0) >= groupLimit) continue;
    const params = new URLSearchParams({
      per_page: "100",
      page: "1",
      order_by: "votes",
      order: "desc",
      quality_grade: "research",
      "has[]": "photos",
      photo_license: "cc0,cc-by,cc-by-sa",
      "iconic_taxa[]": search.iconicTaxon,
      q: search.label
    });
    process.stdout.write("Searching iNaturalist: " + search.theme + " / " + search.label + " (" + search.iconicTaxon + ")\n");
    const listing = await requestJson(API + "?" + params.toString());
    for (const observation of (listing.results || [])) {
      if ((acceptedByGroup.get(search.label) || 0) >= groupLimit) break;
      if (seenObservations.has(observation.id)) continue;
      seenObservations.add(observation.id);
      const taxonName = String(observation.taxon?.name || "").trim().toLowerCase();
      if (taxonName) {
        const taxa = seenTaxaByTheme.get(search.theme) || new Set();
        if (taxa.has(taxonName)) {
          rejected.push({ observationId: observation.id, theme: search.theme, taxon: taxonName, reason: "duplicate-taxon-in-theme" });
          continue;
        }
      }
      const photos = Array.isArray(observation.photos) ? observation.photos : [];
      const licensedPhotos = photos.filter(photo =>
        ALLOWED_LICENSES.has(String(photo.license_code || "").toLowerCase()) && photo.url
      );
      if (!licensedPhotos.length) {
        rejected.push({ observationId: observation.id, theme: search.theme, reason: "no-explicitly-accepted-photo-license" });
        continue;
      }

      let best = null;
      for (let index = 0; index < licensedPhotos.length; index++) {
        const photo = licensedPhotos[index];
        const candidateUrl = String(photo.url)
          .replace("/square.", "/original.")
          .replace("/small.", "/original.")
          .replace("/medium.", "/original.");
        if (seenUrls.has(candidateUrl)) continue;
        const candidatePath = path.join(OUT, "." + search.theme + "-" + observation.id + "-" + index + ".candidate.jpg");
        try {
          const candidateImage = await downloadImage(candidateUrl, candidatePath);
          if (!best || candidateImage.sharpnessScore > best.image.sharpnessScore) {
            if (best && fs.existsSync(best.filePath)) fs.unlinkSync(best.filePath);
            best = { photo, imageUrl: candidateUrl, image: candidateImage, filePath: candidatePath };
          } else {
            fs.unlinkSync(candidatePath);
          }
        } catch (error) {
          rejected.push({ observationId: observation.id, theme: search.theme, photoId: photo.id || null, reason: error.message || String(error) });
          if (fs.existsSync(candidatePath)) fs.unlinkSync(candidatePath);
        }
      }
      if (!best) continue;

      const selected = best.photo;
      const license = String(selected.license_code).toLowerCase();
      const imageUrl = best.imageUrl;
      const image = best.image;
      const fileName = search.theme + "-" + observation.id + ".jpg";
      const filePath = path.join(OUT, fileName);
      try {
        fs.renameSync(best.filePath, filePath);
        const hash = crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
        if (seenHashes.has(hash)) {
          fs.unlinkSync(filePath);
          rejected.push({ observationId: observation.id, theme: search.theme, reason: "duplicate-image-content" });
          continue;
        }
        seenUrls.add(imageUrl);
        seenHashes.add(hash);
        if (taxonName) {
          const taxa = seenTaxaByTheme.get(search.theme) || new Set();
          taxa.add(taxonName);
          seenTaxaByTheme.set(search.theme, taxa);
        }
        results.push({
          provider: "iNaturalist",
          theme: search.theme,
          observationId: observation.id,
          taxon: observation.taxon?.name || "",
          observedOn: observation.observed_on || "",
          photographer: selected.attribution || "",
          photoLicense: license,
          licenseUrl: license === "cc0" ? "https://creativecommons.org/publicdomain/zero/1.0/" :
            license === "cc-by" ? "https://creativecommons.org/licenses/by/4.0/" :
            "https://creativecommons.org/licenses/by-sa/4.0/",
          sourceUrl: "https://www.inaturalist.org/observations/" + observation.id,
          imageUrl,
          file: fileName,
          ...image
        });
        acceptedByTheme.set(search.theme, (acceptedByTheme.get(search.theme) || 0) + 1);
        acceptedByGroup.set(search.label, (acceptedByGroup.get(search.label) || 0) + 1);
        process.stdout.write("Verified " + license + " photo " + observation.id + " (" + search.label + "; " + (taxonName || "unknown taxon") + "): " + image.width + "x" + image.height + "\n");
      } catch (error) {
        rejected.push({ observationId: observation.id, theme: search.theme, reason: error.message || String(error) });
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      }
    }
    process.stdout.write("Group total " + search.label + ": " + (acceptedByGroup.get(search.label) || 0) + "/" + SAMPLE_PER_GROUP + "\n");
  }

  const report = {
    generatedAt: new Date().toISOString(),
    provider: "iNaturalist API",
    api: API,
    licensePolicy: "Only individual photo licenses cc0, cc-by, and cc-by-sa are accepted. Observation license alone is not used as a substitute for photo license.",
    attributionPolicy: "Keep photographer attribution, source observation URL, and exact photo license with every asset.",
    diversityPolicy: "Collect up to SAMPLE_PER_GROUP candidates for each explicit group (plants, birds, mammals, reptiles, amphibians, and ray-finned fish); animal groups are sampled independently so birds cannot consume the mammal/reptile/amphibian/fish quota. At most one accepted observation per taxon per theme.",
    searchPolicy: "Only research-grade observations with licensed photos are considered; results are candidates for human visual curation, not automatically approved production assets.",
    samplePerGroup: SAMPLE_PER_GROUP,
    sharpnessPolicy: "512px grayscale Laplacian variance >= 220 as a preliminary technical filter only; human visual review is required to reject blur, overlays, watermarks, weak framing, and non-distinct subjects.",
    acceptedByTheme: Object.fromEntries(acceptedByTheme),
    acceptedByGroup: Object.fromEntries(acceptedByGroup),
    verifiedImages: results.length,
    rejectedCandidates: rejected.length,
    rejected,
    results
  };
  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 2));
  process.stdout.write("iNaturalist probe complete: " + results.length + " verified photos.\n");
  const expectedGroups = THEMES.length;
  if (results.length < expectedGroups) throw new Error("Probe rejected: fewer than one verified photo per requested group were downloaded.");
}

main().catch(error => {
  console.error(error.stack || error.message || error);
  process.exitCode = 1;
});
