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
const CONCURRENCY = 4;
const ALLOWED_LICENSES = new Set(["CC0", "PDM", "BY", "BY-SA"]);
const OPENVERSE_THEMES = {
  nature:["nature landscape","forest mountains lake","wildflowers waterfall coast"],
  animals:["wildlife animals","birds mammals reptiles","wild animals close up"],
  sea:["underwater ocean coral reef","marine life fish sea turtle","coastal seascape waves"],
  space:["space nebula galaxy","astronomy planets moon","milky way night sky"],
  cities:["cityscape skyline","historic city street","urban aerial city"],
  architecture:["architecture buildings","historic architecture monument","bridges cathedrals"],
  travel:["islands scenic landscape","mountain lake national park","waterfall canyon travel"],
  art:["fine art painting","public domain painting","museum artwork sculpture"],
  transport:["bridges trains aircraft","ships boats railway","historic transportation"],
  plants:["plants flowers botanical","trees forest garden","macro flowers leaves"]
};
const openversePools = new Map();
const openverseCursors = new Map();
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
    if (item.serverImagePath && item.serverImagePath !== expected) throw new Error("Runtime path hash mismatch for " + item.id);
    ids.add(item.id);
    items.push({ id: item.id, theme, title: item.title, creator: item.creator, creatorUrl: item.creatorUrl || "", sourceUrl: item.sourceUrl,
      license: item.license, licenseVersion: item.licenseVersion, licenseUrl: item.licenseUrl,
      width: Number(item.width), height: Number(item.height), originalImageUrl: original, fallbackImageUrl: item.fallbackImageUrl || "", path: expected });
  }
}
if (items.length !== Number(seed.target) || items.length !== 1000) throw new Error("Expected exactly 1,000 unique licensed puzzle images; found " + items.length);
function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
let wikimediaCooldownUntil = 0;
let openverseCooldownUntil = 0;
function noteWikimediaRateLimit(response, retry) {
  const retryAfter = response && response.headers && response.headers.get("retry-after");
  const seconds = retryAfter && /^\d+(?:\.\d+)?$/.test(retryAfter) ? Number(retryAfter) : 0;
  const date = retryAfter && !seconds ? Date.parse(retryAfter) : NaN;
  const serverMs = seconds > 0 ? seconds * 1000 : Number.isFinite(date) ? Math.max(1000, date - Date.now()) : 0;
  const delay = Math.min(15 * 60 * 1000, Math.max(serverMs, 60 * 1000 * (2 ** Math.min(retry || 0, 4))));
  wikimediaCooldownUntil = Math.max(wikimediaCooldownUntil, Date.now() + delay);
  process.stdout.write("Wikimedia global cooldown enabled for " + Math.ceil((wikimediaCooldownUntil - Date.now()) / 1000) + "s after rate limit\n");
}
async function getOpenversePool(theme) {
 if(openversePools.has(theme))return openversePools.get(theme);
 const task=(async()=>{
  const queries=OPENVERSE_THEMES[theme];if(!Array.isArray(queries))throw new Error("No Openverse queries for "+theme);
  if(Date.now()<openverseCooldownUntil){process.stdout.write("Openverse skipped for "+theme+": global rate-limit cooldown active\\n");return [];}
  const found=[],seen=new Set();
  for(const query of queries){
   for(let page=1;page<=5&&found.length<100;page++){
    const params=new URLSearchParams({q:query,license:"cc0,pdm,by,by-sa",license_type:"commercial,modification",size:"large",aspect_ratio:"wide",extension:"jpg,jpeg,png,webp",filter_dead:"true",mature:"false",page:String(page),page_size:"20"});
    let response;
    for(let attempt=0;attempt<2;attempt++){
     const controller=new AbortController();
     const requestTimer=setTimeout(()=>controller.abort(),20000);
     try {
      response=await fetch("https://api.openverse.org/v1/images/?"+params.toString(),{signal:controller.signal,headers:{"User-Agent":"UmnyMozg-GameAssetMirror/1.0 (https://github.com/grexov2017-sys/Igra)","Accept":"application/json"}});
     } finally {
      clearTimeout(requestTimer);
     }
     if(response.ok)break;
     const status=response.status;
     if(status===429){
      const retryAfter=Number(response.headers.get("retry-after")||0);
      openverseCooldownUntil=Math.max(openverseCooldownUntil,Date.now()+Math.min(15*60*1000,Math.max(60000,retryAfter*1000)));
      process.stdout.write("Openverse rate limited; defer remaining theme searches for "+Math.ceil((openverseCooldownUntil-Date.now())/1000)+"s and use licensed fallbacks.\\n");
      return found;
     }
     if(![500,502,503,504].includes(status)||attempt===1)throw new Error("Openverse API HTTP "+status+" for "+theme);
     await sleep(5000*(2**attempt));
    }
    const data=await response.json();
    for(const row of data.results||[]){
     const license=String(row.license||"").toUpperCase(),width=Number(row.width),height=Number(row.height);let imageUrl,landingUrl,licenseUrl;
     try{imageUrl=new URL(row.url);landingUrl=new URL(row.foreign_landing_url);licenseUrl=new URL(row.license_url)}catch(_){continue}
     if(!row.id||seen.has(row.id)||!ALLOWED_LICENSES.has(license)||imageUrl.protocol!=="https:"||landingUrl.protocol!=="https:"||licenseUrl.protocol!=="https:"||width<1200||height<800||row.mature===true||!row.creator||!row.license_version)continue;
     seen.add(row.id);found.push({id:"Openverse:"+row.id,title:row.title||"",creator:row.creator,creatorUrl:row.creator_url||"",sourceUrl:row.foreign_landing_url,license,licenseVersion:String(row.license_version),licenseUrl:row.license_url,originalImageUrl:row.url,width,height,provider:row.provider||"Openverse",source:row.source||"",attribution:row.attribution||""});
    }
    if(!data.page_count||page>=Number(data.page_count))break;
    await sleep(600);
   }
   if(found.length>=100)break;
  }
  process.stdout.write("Openverse prepared "+found.length+" licensed alternatives for "+theme+"\\n");return found;
 })();openversePools.set(theme,task);return task;
}
function isWikimediaUrl(url) {
  try { return ["upload.wikimedia.org", "thumb.wikimedia.org", "commons.wikimedia.org"].includes(new URL(url).hostname); }
  catch (_) { return false; }
}
async function resolveCommonsThumbnail(item) {
  if (Date.now() < wikimediaCooldownUntil) throw new Error("Commons API skipped during global Wikimedia cooldown");
  const title = String(item.id || "").replace(/^File:/, "");
  // Page IDs embedded in old Commons Special:Redirect URLs can become stale.
  // Resolve by the canonical File: title so MediaWiki can normalize and follow
  // file-title redirects instead of repeatedly requesting an obsolete page ID.
  const params = new URLSearchParams({
    action: "query",
    prop: "imageinfo",
    iiprop: "url",
    iiurlwidth: "3840",
    format: "json",
    origin: "*"
  });
  params.set("titles", "File:" + title);
  const apiUrl = "https://commons.wikimedia.org/w/api.php?" + params.toString();
  process.stdout.write("Resolving official Commons thumbnail for " + item.id + "\n");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  let response;
  try {
    response = await fetch(apiUrl, {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent": "UmnyMozg-GameAssetMirror/1.0 (licensed image asset preparation; contact via GitHub repository)",
        "Accept": "application/json"
      }
    });
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) {
    if (response.status === 429 || response.status === 503) noteWikimediaRateLimit(response, 0);
    throw new Error("Commons API HTTP " + response.status);
  }
  const data = await response.json();
  const pages = data && data.query && data.query.pages;
  const page = pages && Object.values(pages)[0];
  const info = page && page.imageinfo && page.imageinfo[0];
  const thumb = info && (info.thumburl || info.url);
  if (!thumb) {
    const reason = page && (page.missing !== undefined ? "file page is missing" : page.title || "imageinfo unavailable");
    throw new Error("Commons API did not return image URL (" + reason + ")");
  }
  const parsed = new URL(thumb);
  if (parsed.protocol !== "https:" || !["upload.wikimedia.org", "thumb.wikimedia.org"].includes(parsed.hostname)) {
    throw new Error("Commons API returned an untrusted image host: " + parsed.hostname);
  }
  return thumb;
}
async function fetchImage(item) {
  let last;
  const sourceUrl = new URL(item.originalImageUrl);
  const proxyUrls = [
    "https://images.weserv.nl/?url=" + encodeURIComponent(sourceUrl.host + sourceUrl.pathname),
    "https://wsrv.nl/?url=" + encodeURIComponent(sourceUrl.host + sourceUrl.pathname)
  ];
  const candidates = [];
  const addCandidate=(url,name,metadata)=>{if(url&&!candidates.some(candidate=>candidate.url===url))candidates.push({url,name,metadata});};
  // Prefer openly licensed alternatives first. This removes one Commons API
  // request per catalog item and avoids global Wikimedia rate-limit stalls.
  try {
    const alternatives = await getOpenversePool(item.theme);
    // Reserve one distinct image synchronously per catalog entry. Workers
    // share this cursor, so reserving a range before downloading prevents
    // duplicate Openverse photos when CONCURRENCY > 1.
    const poolIndex = openverseCursors.get(item.theme) || 0;
    if (poolIndex < alternatives.length) {
      const row = alternatives[poolIndex];
      addCandidate(row.originalImageUrl, "Openverse " + row.provider, { ...row, poolIndex });
      openverseCursors.set(item.theme, poolIndex + 1);
    }
  } catch (error) {
    process.stdout.write("Openverse alternatives unavailable for " + item.theme + ": " + error.message + "\\n");
  }
  // Wikimedia is the fallback when the curated Openverse pool is unavailable.
  addCandidate(item.originalImageUrl, "Wikimedia original");
  if (item.fallbackImageUrl && new URL(item.fallbackImageUrl).hostname !== sourceUrl.hostname) {
    addCandidate(item.fallbackImageUrl, "catalogued Wikimedia thumbnail");
  }
  if (!candidates.some(candidate => candidate.metadata && candidate.metadata.provider === "Openverse")) {
    try {
      const thumb = await resolveCommonsThumbnail(item);
      addCandidate(thumb, "official Commons thumbnail");
    } catch (error) {
      process.stdout.write("Commons thumbnail lookup unavailable for " + item.id + ": " + error.message + "\\n");
    }
  }
  addCandidate(proxyUrls[0], "weserv proxy");
  addCandidate(proxyUrls[1], "wsrv proxy");
  for (let index = 0; index < candidates.length; index++) {
    const candidate = candidates[index];
    if(candidate.metadata&&Number.isInteger(candidate.metadata.poolIndex))openverseCursors.set(item.theme,candidate.metadata.poolIndex+1);
    const isWikimediaHost = isWikimediaUrl(candidate.url);
    if (isWikimediaHost && Date.now() < wikimediaCooldownUntil) {
      process.stdout.write("Skip " + candidate.name + " for " + item.id + ": global Wikimedia cooldown active\n");
      continue;
    }
    const maxRetries = isWikimediaHost ? 5 : 2;
    for (let retry = 0; retry < maxRetries; retry++) {
      process.stdout.write("Downloading " + item.id + " (source " + (index + 1) + "/" + candidates.length + ", try " + (retry + 1) + "/" + maxRetries + ")\n");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 45000);
      try {
        process.stdout.write("Source " + candidate.name + " for " + item.id + "\n");
        const response = await fetch(candidate.url, {
          signal: controller.signal,
          redirect: "follow",
          headers: {
            "User-Agent": "UmnyMozg-GameAssetMirror/1.0 (licensed image asset preparation; contact via GitHub repository)",
            "Accept": "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8"
          }
        });
        if (!response.ok) {
          const status = response.status;
          if (isWikimediaHost && (status === 429 || status === 503)) noteWikimediaRateLimit(response, retry);
          const retryAfter = response.headers.get("retry-after");
          const retrySeconds = retryAfter && /^\d+(?:\.\d+)?$/.test(retryAfter) ? Number(retryAfter) : 0;
          const retryDate = retryAfter && !retrySeconds ? Date.parse(retryAfter) : NaN;
          const serverWait = retrySeconds > 0 ? retrySeconds * 1000
            : Number.isFinite(retryDate) ? Math.max(1000, retryDate - Date.now()) : 0;
          const exponentialWait = Math.min(300000, 30000 * (2 ** retry));
          const waitMs = status === 429 || status === 503
            ? Math.max(serverWait, exponentialWait)
            : 0;
          const error = new Error("HTTP " + status);
          error.retryable = status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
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
        return { buffer: output, width: metadata.width, height: metadata.height, sourceMeta: candidate.metadata || null };
      } catch (error) {
        last = error;
        const canRetry = error.retryable === true && retry < maxRetries - 1 && !(isWikimediaHost && Date.now() < wikimediaCooldownUntil);
        if (canRetry) {
          const waitMs = Math.max(Number(error.retryAfterMs) || 0, Math.min(300000, 30000 * (2 ** retry)));
          process.stdout.write("Retry " + item.id + " after " + Math.ceil(waitMs / 1000) + "s: " + error.message + "\n");
          await sleep(waitMs);
        } else {
          process.stdout.write("Source failed for " + item.id + ": " + error.message + "\n");
          break;
        }
      } finally {
        clearTimeout(timer);
      }
    }
  }
  throw new Error("Could not mirror " + item.id + ": " + (last && last.message || "no usable source"));
}
async function main() {
  let index = 0, completed = 0, totalBytes = 0;
  const startedAt = Date.now();
  process.stdout.write("Starting puzzle mirror: " + items.length + " images; resumable local files will be reused.\n");
  const manifestItems = new Array(items.length);
  const previousManifestPath = path.join(ROOT, "assets/puzzles/manifest.partial.json");
  const previousCompletePath = path.join(ROOT, "assets/puzzles/manifest.json");
  const previousPath = fs.existsSync(previousCompletePath) ? previousCompletePath : previousManifestPath;
  let previousItems = new Map();
  if (fs.existsSync(previousPath)) {
    try {
      const previous = JSON.parse(fs.readFileSync(previousPath, "utf8"));
      if (Array.isArray(previous.items)) previousItems = new Map(previous.items.map(entry => [entry.id, entry]));
    } catch (error) {
      process.stdout.write("Previous puzzle manifest could not be reused; files without verified records will be downloaded again.\\n");
    }
  }
  const failures = new Map();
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
        const buffer = fs.readFileSync(out);
        const prior = previousItems.get(item.id);
        const verified = prior && Number(prior.bytes) === buffer.length &&
          /^[a-f0-9]{64}$/.test(String(prior.sha256 || "")) &&
          crypto.createHash("sha256").update(buffer).digest("hex") === prior.sha256;
        if (verified) {
          const sourceMeta = prior.provider && prior.provider !== "Wikimedia Commons" ? {
            title: prior.title, creator: prior.creator, creatorUrl: prior.creatorUrl,
            sourceUrl: prior.sourceUrl, license: prior.license, licenseVersion: prior.licenseVersion,
            licenseUrl: prior.licenseUrl, provider: prior.provider, attribution: prior.attribution
          } : null;
          result = { buffer, width: Number(prior.width) || item.width, height: Number(prior.height) || item.height, sourceMeta };
        } else {
          fs.unlinkSync(out);
        }
      }
      if (!result) {
        try {
          await sleep(1000);
          result = await fetchImage(item);
          fs.writeFileSync(out, result.buffer);
        } catch (error) {
          failures.set(item.id, { item, message: error.message || String(error), attempts: 1 });
          process.stdout.write("QUEUED FOR RETRY " + item.id + ": " + (error.message || error) + "\\n");
          continue;
        }
      }
      totalBytes += result.buffer.length;
      if (totalBytes > MAX_TOTAL_BYTES) throw new Error("Puzzle image mirror exceeds 900 MiB Storage budget.");
      const source=result.sourceMeta||item;
      manifestItems[current] = {
        id:item.id,theme:item.theme,title:source.title||item.title,creator:source.creator,creatorUrl:source.creatorUrl||item.creatorUrl,
        sourceUrl:source.sourceUrl,license:source.license,licenseVersion:source.licenseVersion,
        licenseUrl:source.licenseUrl,provider:source.provider||"Wikimedia Commons",attribution:source.attribution||"",
        path:item.path,width:result.width,height:result.height,
        bytes: result.buffer.length, sha256: crypto.createHash("sha256").update(result.buffer).digest("hex")
      };
      completed++;
      process.stdout.write("Mirrored " + completed + "/" + items.length + " puzzle images (" + (totalBytes / 1024 / 1024).toFixed(1) + " MiB; " + Math.round((Date.now() - startedAt) / 1000) + "s elapsed)\\n");
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  for (let round = 1; round <= 2 && failures.size; round++) {
    const waitMs = Math.max(0, wikimediaCooldownUntil - Date.now());
    if (waitMs > 0) {
      process.stdout.write("Retry pass " + round + ": waiting " + Math.ceil(waitMs / 1000) + "s for Wikimedia cooldown; " + failures.size + " images queued.\n");
      await sleep(waitMs);
    }
    const pending = Array.from(failures.values());
    process.stdout.write("Retry pass " + round + ": retrying " + pending.length + " failed images with " + Math.min(CONCURRENCY, pending.length) + " workers.\n");
    let retryIndex = 0;
    async function retryWorker() {
      while (true) {
        const next = retryIndex++;
        if (next >= pending.length) return;
        const failure = pending[next];
        try {
          const result = await fetchImage(failure.item);
          const out = path.join(ROOT, failure.item.path);
          fs.mkdirSync(path.dirname(out), { recursive: true });
          fs.writeFileSync(out, result.buffer);
          totalBytes += result.buffer.length;
          if (totalBytes > MAX_TOTAL_BYTES) throw new Error("Puzzle image mirror exceeds 900 MiB Storage budget.");
          const item = failure.item;
          const source=result.sourceMeta||item;
          manifestItems[items.indexOf(item)] = {
            id:item.id,theme:item.theme,title:source.title||item.title,creator:source.creator,creatorUrl:source.creatorUrl||item.creatorUrl,
            sourceUrl:source.sourceUrl,license:source.license,licenseVersion:source.licenseVersion,
            licenseUrl:source.licenseUrl,provider:source.provider||"Wikimedia Commons",attribution:source.attribution||"",
            path:item.path,width:result.width,height:result.height,
            bytes: result.buffer.length, sha256: crypto.createHash("sha256").update(result.buffer).digest("hex")
          };
          failures.delete(item.id);
          completed++;
          process.stdout.write("Recovered " + item.id + " (" + completed + "/" + items.length + ")\\n");
        } catch (error) {
          const prior = failures.get(failure.item.id);
          if (prior) { prior.message = error.message || String(error); prior.attempts++; }
          process.stdout.write("Still unavailable " + failure.item.id + ": " + (error.message || error) + "\\n");
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, pending.length) }, retryWorker));
  }
  if (failures.size) {
    const generatedAt = new Date().toISOString();
    const availableItems = manifestItems.filter(Boolean);
    const partialManifest = { version: 1, provider: "Wikimedia Commons + Openverse", format: "webp", maxDimension: 2048,
      quality: 84, total: items.length, mirrored: availableItems.length, complete: false,
      totalBytes, generatedAt, items: availableItems };
    const partialManifestPath = path.join(ROOT, "assets/puzzles/manifest.partial.json");
    fs.mkdirSync(path.dirname(partialManifestPath), { recursive: true });
    fs.writeFileSync(partialManifestPath, JSON.stringify(partialManifest));
    const report = { generatedAt, total: items.length, mirrored: availableItems.length,
      failed: Array.from(failures.values()).map(x => ({ id: x.item.id, theme: x.item.theme, sourceUrl: x.item.sourceUrl, message: x.message, attempts: x.attempts })) };
    const reportPath = path.join(ROOT, "assets/puzzles/mirror-failures.json");
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    throw new Error("Puzzle mirror incomplete: " + failures.size + "/" + items.length + " images unavailable after retry passes. A partial manifest was saved for safe resumable upload.");
  }
  const manifest = { version: 1, provider: "Wikimedia Commons + Openverse", format: "webp", maxDimension: 2048,
    quality: 84, total: manifestItems.length, mirrored: manifestItems.length, complete: true, totalBytes, generatedAt: new Date().toISOString(), items: manifestItems };
  const manifestPath = path.join(ROOT, "assets/puzzles/manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest));
  const stalePartialPath = path.join(ROOT, "assets/puzzles/manifest.partial.json");
  const staleFailuresPath = path.join(ROOT, "assets/puzzles/mirror-failures.json");
  if (fs.existsSync(stalePartialPath)) fs.unlinkSync(stalePartialPath);
  if (fs.existsSync(staleFailuresPath)) fs.unlinkSync(staleFailuresPath);
  const appManifestPath = path.join(ROOT, "assets/manifest.json");
  const appManifest = JSON.parse(fs.readFileSync(appManifestPath, "utf8"));
  appManifest.games = appManifest.games || {};
  const firstPerTheme = Object.keys(seed.themes).map(theme => {
    const first = seed.themes[theme][0];
    return { path: first.serverImagePath || ("assets/puzzles/" + theme + "/" + hashId(first.id) + ".webp"), required: true, alt: first.title, theme };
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
    const spdx=item.license==="CC0"?"CC0-1.0":item.license==="PDM"?"LicenseRef-Public-Domain-Mark":item.license==="BY"?"CC-BY-"+item.licenseVersion:"CC-BY-SA-"+item.licenseVersion;
    const attributionText=[item.creator,item.creatorUrl,item.title,item.sourceUrl,item.attribution,"Licensed under "+spdx].filter(Boolean).join(". ");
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
    title: "Openly licensed puzzle asset manifest",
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
