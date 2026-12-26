"use strict";

// Audits the complete curated Commons seed in batches before any bulk download.
// This deliberately does not substitute images: replacements require a separate
// attribution record and must never inherit the deleted file's creator/license.

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = process.cwd();
const SOURCE = path.join(ROOT, "games/jigsaw-commons-catalog.js");
const OUT = path.join(ROOT, "assets/puzzles/commons-catalog-audit.json");
const ALLOWED = /^(?:CC0|Public domain|CC BY(?:-SA)?\s*[1-4](?:\.0)?|CC BY(?:-SA)?\s*[1-4]\.0)$/i;
const UA = "UmnyMozg-JigsawCatalogAudit/1.0 (https://github.com/grexov2017-sys/Igra)";
const BATCH_SIZE = 35;

const sandbox = {};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.runInNewContext(fs.readFileSync(SOURCE, "utf8"), sandbox, { timeout: 15000 });
const seed = sandbox.UMJigsawCommonsSeed;
if (!seed?.themes) throw new Error("Missing UMJigsawCommonsSeed.");

const rows = Object.entries(seed.themes).flatMap(([theme, items]) =>
  items.map(item => ({ theme, ...item }))
);
if (rows.length !== 1000) throw new Error("Expected 1,000 catalog rows; found " + rows.length);

function extValue(info, key) {
  const value = info?.extmetadata?.[key]?.value;
  return typeof value === "string" ? value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() : "";
}
function licenseCode(info) {
  const short = extValue(info, "LicenseShortName");
  if (/^CC0|public domain/i.test(short)) return "CC0/PDM";
  if (/CC BY-SA/i.test(short)) return "BY-SA";
  if (/CC BY/i.test(short)) return "BY";
  return short || "UNKNOWN";
}
async function requestBatch(batch, batchNo, totalBatches) {
  const params = new URLSearchParams({
    action: "query",
    prop: "imageinfo",
    iiprop: "url|size|extmetadata",
    iiurlwidth: "2048",
    redirects: "1",
    format: "json",
    formatversion: "2"
  });
  params.set("titles", batch.map(x => x.id).join("|"));
  const response = await fetch("https://commons.wikimedia.org/w/api.php?" + params, {
    headers: { "User-Agent": UA, "Accept": "application/json" }
  });
  if (!response.ok) throw new Error("Commons API HTTP " + response.status + " for batch " + batchNo);
  const data = await response.json();
  const pages = Array.isArray(data?.query?.pages) ? data.query.pages : [];
  const byTitle = new Map(pages.map(page => [String(page.title || "").toLocaleLowerCase(), page]));
  return batch.map(item => {
    const page = byTitle.get(String(item.id).toLocaleLowerCase()) ||
      pages.find(p => String(p.title || "").toLocaleLowerCase() === String(item.id).toLocaleLowerCase());
    const info = page?.imageinfo?.[0];
    const creator = extValue(info, "Artist") || extValue(info, "Credit") || extValue(info, "Attribution");
    const license = licenseCode(info);
    const width = Number(info?.width || 0);
    const height = Number(info?.height || 0);
    const url = info?.thumburl || info?.url || "";
    const licenseAllowed = /^(CC0\/PDM|BY|BY-SA)$/.test(license);
    const creatorPresent = Boolean(creator);
    const dimensionsOk = width >= 1200 && height >= 800;
    return {
      id: item.id, theme: item.theme, category: item.category || "",
      status: !page || page.missing !== undefined ? "missing"
        : !info ? "no-imageinfo"
        : !url ? "no-download-url"
        : !licenseAllowed ? "license-review"
        : !creatorPresent ? "creator-review"
        : !dimensionsOk ? "dimensions-review" : "reachable",
      resolvedTitle: page?.title || "",
      pageUrl: page?.canonicalurl || "",
      downloadUrl: url,
      creator,
      license,
      licenseUrl: extValue(info, "LicenseUrl"),
      width, height,
      sourceUrl: item.sourceUrl
    };
  });
}

(async () => {
  const results = [];
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const batch = rows.slice(i, i + BATCH_SIZE);
    const batchNo = Math.floor(i / BATCH_SIZE) + 1;
    const batchResults = await requestBatch(batch, batchNo, Math.ceil(rows.length / BATCH_SIZE));
    results.push(...batchResults);
    process.stdout.write("Audited " + results.length + "/" + rows.length + "\n");
    await new Promise(resolve => setTimeout(resolve, 350));
  }
  const counts = Object.fromEntries([...new Set(results.map(x => x.status))].map(status =>
    [status, results.filter(x => x.status === status).length]
  ));
  const report = {
    generatedAt: new Date().toISOString(),
    source: "Wikimedia Commons API",
    total: results.length,
    counts,
    items: results
  };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(report, null, 2));
  process.stdout.write("Commons catalog audit written to assets/puzzles/commons-catalog-audit.json\n");
  process.stdout.write(JSON.stringify(counts) + "\n");
})().catch(error => {
  process.stderr.write((error.stack || error.message || String(error)) + "\n");
  process.exitCode = 1;
});
