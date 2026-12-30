import { mkdir, writeFile, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const center = { lat: 54.8555, lon: 83.0585 };
const bbox = [54.8475, 83.0465, 54.8635, 83.0705];
const q = `[out:json][timeout:90];(way["building"](${bbox.join(",")});way["highway"](${bbox.join(",")});way["natural"~"water|wood|scrub"](${bbox.join(",")});way["waterway"](${bbox.join(",")});way["landuse"~"forest|grass|residential"](${bbox.join(",")}););out geom tags;`;
const file = resolve("godot-fps/data/shlyuz-novosibirsk.json");
const fallback = { type: "FeatureCollection", name: "shlyuz-novosibirsk", source: "OpenStreetMap / Overpass API", attribution: "© OpenStreetMap contributors", license: "ODbL-1.0", center, bbox: { south: bbox[0], west: bbox[1], north: bbox[2], east: bbox[3] }, status: "offline-fallback", features: [] };

try {
  let data;
  for (const endpoint of ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://overpass.private.coffee/api/interpreter"]) {
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded;charset=UTF-8", "User-Agent": "BLACK-TIDE-Godot-MapFetcher/1.0 (https://github.com/grexov2017-sys/Igra)", "Accept": "application/json" }, body: new URLSearchParams({ data: q }), signal: AbortSignal.timeout(42000) });
      if (!response.ok) throw new Error("Overpass HTTP " + response.status);
      data = await response.json();
      break;
    } catch (error) { console.warn(String(error)); }
  }
  if (!data?.elements?.length) throw new Error("Overpass returned no OSM elements");
  const features = data.elements.filter(x => x.type === "way" && x.geometry?.length >= 2).map(x => {
    const tags = x.tags ?? {};
    const coordinates = x.geometry.map(p => [p.lon, p.lat]);
    const closed = coordinates.length > 3 && coordinates[0][0] === coordinates.at(-1)[0] && coordinates[0][1] === coordinates.at(-1)[1];
    const polygon = closed && (tags.building || tags.landuse || tags.natural === "water" || tags.natural === "wood" || tags.waterway === "riverbank");
    return { type: "Feature", id: "way/" + x.id, properties: { ...tags, osm_id: x.id, levels: Number(tags["building:levels"]) || null }, geometry: polygon ? { type: "Polygon", coordinates: [coordinates] } : { type: "LineString", coordinates } };
  });
  const snapshot = { ...fallback, status: "live-osm-snapshot", fetchedAt: new Date().toISOString(), featureCount: features.length, features };
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(snapshot) + "\n");
  console.log("Saved " + features.length + " real OSM ways to " + file);
} catch (error) {
  console.warn("OSM fetch skipped; keeping the checked-in snapshot if present: " + error);
  try { await readFile(file); } catch { await mkdir(dirname(file), { recursive: true }); await writeFile(file, JSON.stringify(fallback) + "\n"); }
}
