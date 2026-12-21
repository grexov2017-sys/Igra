import fs from "node:fs";
import path from "node:path";
import { build } from "esbuild";

const root = process.cwd();
const vendorDir = path.join(root, "projects/mafia-shared/vendor");
const outfile = path.join(vendorDir, "mafia-three.bundle.js");
fs.mkdirSync(vendorDir, { recursive: true });

const entry = [
  'import * as THREE from "three";',
  'import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";',
  'import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";',
  'globalThis.UMMafiaThree = Object.freeze({ THREE, GLTFLoader, MeshoptDecoder });'
].join("\n");

await build({
  stdin: { contents: entry, resolveDir: root, sourcefile: "mafia-three-entry.js", loader: "js" },
  bundle: true,
  format: "iife",
  platform: "browser",
  target: ["es2020"],
  minify: true,
  legalComments: "none",
  outfile
});

const licenseSource = path.join(root, "node_modules/three/LICENSE");
if (!fs.existsSync(licenseSource)) throw new Error("Three.js MIT license file is missing");
fs.copyFileSync(licenseSource, path.join(vendorDir, "THREE-LICENSE.txt"));
const size = fs.statSync(outfile).size;
if (size > 2 * 1024 * 1024) throw new Error("Three.js browser bundle exceeds 2 MiB budget: " + size);
console.log("Mafia Three.js bundle built: " + size + " bytes; GLTFLoader and MeshoptDecoder are local; MIT notice copied.");
