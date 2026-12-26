"use strict";
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const PROJECT_URL = "https://imlhbhmnmitryhonbqhl.supabase.co";
const BUCKET = "game-assets";
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const SOURCE = path.join(process.cwd(), ".server-build/node_modules/three/build/three.module.js");
const TARGET = PROJECT_URL + "/storage/v1/object/" + BUCKET + "/site/vendor/three.module.js";
const PUBLIC = PROJECT_URL + "/storage/v1/object/public/" + BUCKET + "/site/vendor/three.module.js";
async function main() {
  if (!SERVICE_KEY) throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing.");
  if (!fs.existsSync(SOURCE)) throw new Error("Three.js module is missing: " + SOURCE);
  const body = fs.readFileSync(SOURCE);
  if (body.length < 500000 || body.length > 10 * 1024 * 1024) throw new Error("Unexpected Three.js module size: " + body.length);
  const source = body.toString("utf8");
  if (!source.includes("REVISION") || !source.includes("160")) throw new Error("Expected pinned Three.js r160 module; refusing upload.");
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
  const upload = await fetch(TARGET, { method: "POST", headers: { ...headers, "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "public, max-age=31536000, immutable", "x-upsert": "true" }, body });
  if (!upload.ok) throw new Error("Three.js upload failed: HTTP " + upload.status + " " + (await upload.text()).slice(0, 500));
  const verify = await fetch(PUBLIC, { method: "GET", headers: { Range: "bytes=0-2047" } });
  if (!verify.ok) throw new Error("Three.js public verification failed: HTTP " + verify.status);
  const first = await verify.text();
  if (!first.includes("REVISION") || !first.includes("160")) throw new Error("Public Three.js module verification returned unexpected content.");
  process.stdout.write(JSON.stringify({ path: "site/vendor/three.module.js", bytes: body.length, sha256: crypto.createHash("sha256").update(body).digest("hex"), publicUrl: PUBLIC, verified: true }) + "\\n");
}
main().catch(error => { console.error(error.message || error); process.exitCode = 1; });
