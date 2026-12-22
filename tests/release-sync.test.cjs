const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const source = fs.readFileSync(path.join(root, "Hello World.html"));
const release = fs.readFileSync(path.join(root, "ru.umnymozg.igra.html"));
if (!source.equals(release)) {
  throw new Error("Release HTML differs from the main standalone project. Regenerate ru.umnymozg.igra.html before publishing.");
}
console.log("Release HTML is byte-for-byte synchronized with Hello World.html.");
