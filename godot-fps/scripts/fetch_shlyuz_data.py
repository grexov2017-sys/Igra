#!/usr/bin/env python3
"""Fetch a georeferenced OSM snapshot and nearby Wikimedia Commons photo references."""
from __future__ import annotations
import json
import os
import sys
import mimetypes
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "shlyuz-novosibirsk.json"
PHOTOS = ROOT / "data" / "shlyuz-photo-references.json"
PHOTO_DIR = ROOT / "assets" / "references" / "wikimedia"
LAT0, LON0 = 54.8555, 83.0585
SOUTH, WEST, NORTH, EAST = 54.847, 83.042, 54.864, 83.075
BBOX = f"{SOUTH},{WEST},{NORTH},{EAST}"
UA = "BLACK-TIDE-Godot-MapFetcher/2.0 (https://github.com/grexov2017-sys/Igra)"
OVERPASS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
]

def get_json(url: str, data: bytes | None = None, timeout: int = 75):
    req = urllib.request.Request(url, data=data, headers={
        "User-Agent": UA,
        "Accept": "application/json",
        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" if data else "application/json",
    })
    with urllib.request.urlopen(req, timeout=timeout) as response:
        return json.loads(response.read())

def overpass_snapshot():
    query = f"""[out:json][timeout:120];
(
  way["building"]({BBOX});
  relation["type"="multipolygon"]["building"]({BBOX});
  way["highway"]({BBOX});
  way["waterway"]({BBOX});
  way["natural"~"water|wood|scrub|beach"]({BBOX});
  way["landuse"~"forest|grass|residential|industrial|garages|commercial"]({BBOX});
  way["leisure"~"park|playground|pitch"]({BBOX});
  way["amenity"~"school|kindergarten|bus_station"]({BBOX});
  node["highway"="bus_stop"]({BBOX});
  node["highway"="crossing"]({BBOX});
  node["natural"="tree"]({BBOX});
  node["public_transport"="platform"]({BBOX});
);
out body geom;"""
    last = None
    for endpoint in OVERPASS:
        try:
            raw = get_json(endpoint, urllib.parse.urlencode({"data": query}).encode(), 140)
            if raw.get("elements"):
                return raw["elements"]
        except Exception as exc:
            last = exc
            print(f"[Overpass fallback] {endpoint}: {exc}", file=sys.stderr)
            time.sleep(1)
    raise RuntimeError(f"all Overpass endpoints failed: {last}")

def close_ring(points):
    if len(points) < 3:
        return []
    ring = [[float(p["lon"]), float(p["lat"])] for p in points]
    if ring[0] != ring[-1]:
        ring.append(ring[0])
    return ring

def ring_area_m2(ring):
    projected = [((lon-LON0)*111320.0*__import__("math").cos(__import__("math").radians(LAT0)), -(lat-LAT0)*110574.0) for lon, lat in ring]
    if len(projected) < 4: return 0.0
    return abs(sum(projected[i][0]*projected[i+1][1]-projected[i+1][0]*projected[i][1] for i in range(len(projected)-1))) * 0.5

def stitch_relation_outer(members):
    segments = []
    for member in members or []:
        if member.get("role") != "outer" or not member.get("geometry"):
            continue
        segments.append([[float(p["lon"]), float(p["lat"])] for p in member["geometry"]])
    rings = []
    while segments:
        ring = segments.pop(0)
        changed = True
        while changed and ring[0] != ring[-1]:
            changed = False
            for i, seg in enumerate(segments):
                if ring[-1] == seg[0]:
                    ring.extend(seg[1:]); segments.pop(i); changed = True; break
                if ring[-1] == seg[-1]:
                    ring.extend(list(reversed(seg))[1:]); segments.pop(i); changed = True; break
                if ring[0] == seg[-1]:
                    ring = seg[:-1] + ring; segments.pop(i); changed = True; break
                if ring[0] == seg[0]:
                    ring = list(reversed(seg))[:-1] + ring; segments.pop(i); changed = True; break
        if len(ring) >= 4 and ring[0] == ring[-1]:
            rings.append(ring)
    return rings

def to_feature(element):
    typ, oid = element.get("type"), element.get("id")
    tags = element.get("tags") or {}
    props = dict(tags)
    props["osm_type"] = typ
    props["osm_id"] = oid
    props["osm_key"] = f"{typ}/{oid}"
    try:
        props["levels"] = float(tags.get("building:levels", 0)) or None
    except (TypeError, ValueError):
        props["levels"] = None
    try:
        props["height_m"] = float(str(tags.get("height", "")).replace(" m", "").replace("m", "")) or None
    except (TypeError, ValueError):
        props["height_m"] = None
    props["height_source"] = "height" if props["height_m"] else ("building:levels" if props["levels"] else "estimated_fallback")

    if typ == "node":
        return {"type": "Feature", "id": props["osm_key"], "properties": props,
                "geometry": {"type": "Point", "coordinates": [element["lon"], element["lat"]]}}
    if typ == "relation":
        rings = stitch_relation_outer(element.get("members"))
        if rings:
            props["footprint_area_m2"] = round(sum(ring_area_m2(ring) for ring in rings), 2)
            return {"type": "Feature", "id": props["osm_key"], "properties": props,
                    "geometry": {"type": "MultiPolygon", "coordinates": [[r] for r in rings]}}
        return None
    points = element.get("geometry") or []
    if len(points) < 2:
        return None
    coords = [[float(p["lon"]), float(p["lat"])] for p in points]
    closed = len(coords) >= 4 and coords[0] == coords[-1]
    if closed and (tags.get("building") or tags.get("landuse") or tags.get("natural") in ("water", "wood", "scrub", "beach") or tags.get("leisure") or tags.get("amenity")):
        if tags.get("building"): props["footprint_area_m2"] = round(ring_area_m2(coords), 2)
        return {"type": "Feature", "id": props["osm_key"], "properties": props,
                "geometry": {"type": "Polygon", "coordinates": [coords]}}
    return {"type": "Feature", "id": props["osm_key"], "properties": props,
            "geometry": {"type": "LineString", "coordinates": coords}}

def wikimedia_photos():
    params = {
        "action": "query", "format": "json", "generator": "geosearch",
        "ggscoord": f"{LAT0}|{LON0}", "ggsradius": "1500", "ggslimit": "50",
        "ggsnamespace": "6", "prop": "imageinfo", "iiprop": "url|extmetadata",
        "iiurlwidth": "640",
    }
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params)
    try:
        raw = get_json(url, timeout=35)
        pages = raw.get("query", {}).get("pages", {})
        result = []
        PHOTO_DIR.mkdir(parents=True, exist_ok=True)
        downloaded_previews = 0
        for page in pages.values():
            info = (page.get("imageinfo") or [{}])[0]
            meta = info.get("extmetadata") or {}
            license_name = (meta.get("LicenseShortName") or {}).get("value", "")
            title = page.get("title", "")
            thumbnail = info.get("thumburl") or info.get("url")
            local_preview = None
            if downloaded_previews < 15 and thumbnail and any(token in license_name.lower() for token in ("cc0", "cc-by", "cc-by-sa", "public domain", "pd-")):
                try:
                    suffix = Path(urllib.parse.urlparse(thumbnail).path).suffix.lower()
                    if suffix not in (".jpg", ".jpeg", ".png", ".webp"): suffix = ".jpg"
                    target = PHOTO_DIR / (str(page.get("pageid", "photo")) + suffix)
                    req = urllib.request.Request(thumbnail, headers={"User-Agent": UA, "Accept": "image/*"})
                    with urllib.request.urlopen(req, timeout=25) as response:
                        payload = response.read(2 * 1024 * 1024 + 1)
                        content_type = response.headers.get("Content-Type", "")
                    valid_magic = payload[:3] == b"\xff\xd8\xff" or payload[:4] == b"\x89PNG" or payload[:4] == b"RIFF"
                    if len(payload) <= 2 * 1024 * 1024 and content_type.startswith("image/") and valid_magic:
                        target.write_bytes(payload)
                        downloaded_previews += 1
                        local_preview = "res://assets/references/wikimedia/" + target.name
                except Exception as exc:
                    print(f"[Wikimedia preview skipped] {title}: {exc}", file=sys.stderr)
            result.append({
                "title": title,
                "page_url": "https://commons.wikimedia.org/wiki/" + urllib.parse.quote(page.get("title", "").replace(" ", "_")),
                "thumbnail": thumbnail,
                "local_preview": local_preview,
                "original": info.get("url"),
                "license": license_name,
                "artist": (meta.get("Artist") or {}).get("value", ""),
                "description": (meta.get("ImageDescription") or {}).get("value", ""),
                "attribution_required": True,
                "source": "Wikimedia Commons",
            })
        return result
    except Exception as exc:
        print(f"[Wikimedia fallback] {exc}", file=sys.stderr)
        return []

def main():
    OUT.parent.mkdir(parents=True, exist_ok=True)
    try:
        elements = overpass_snapshot()
        features = [f for e in elements if (f := to_feature(e)) is not None]
    except Exception as exc:
        if not OUT.exists():
            raise
        print(f"[OSM fallback] retaining checked-in geodata: {exc}", file=sys.stderr)
        previous = json.loads(OUT.read_text(encoding="utf-8"))
        features = previous.get("features", [])
        if not features:
            raise RuntimeError("No live OSM response and checked-in snapshot is empty")
    buildings = sum(1 for f in features if f["properties"].get("building"))
    roads = sum(1 for f in features if f["properties"].get("highway"))
    if buildings < 1 or roads < 1:
        raise RuntimeError(f"incomplete OSM snapshot: {buildings} buildings, {roads} roads")
    snapshot = {
        "type": "FeatureCollection", "name": "shlyuz-novosibirsk",
        "source": "OpenStreetMap / Overpass API", "attribution": "© OpenStreetMap contributors",
        "license": "ODbL-1.0", "status": "live-osm-snapshot",
        "fetchedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "projection": {"type": "local-equirectangular", "lat0": LAT0, "lon0": LON0,
                       "x_formula": "(lon-LON0)*111320*cos(deg2rad(LAT0))",
                       "z_formula": "-(lat-LAT0)*110574"},
        "center": {"lat": LAT0, "lon": LON0},
        "bbox": {"south": SOUTH, "west": WEST, "north": NORTH, "east": EAST},
        "featureCount": len(features), "buildingCount": buildings, "roadCount": roads,
        "features": features,
    }
    OUT.write_text(json.dumps(snapshot, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    photos = wikimedia_photos()
    if not photos and PHOTOS.exists():
        previous_photos = json.loads(PHOTOS.read_text(encoding="utf-8"))
        photos = previous_photos.get("photos", [])
        print(f"[Wikimedia fallback] retaining {len(photos)} checked-in photo references", file=sys.stderr)
    PHOTO_DIR.mkdir(parents=True, exist_ok=True)
    (PHOTO_DIR / ".gitkeep").touch(exist_ok=True)
    PHOTOS.write_text(json.dumps({"center": snapshot["center"], "radius_m": 1500,
        "source": "Wikimedia Commons Geosearch API", "photos": photos}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Saved {len(features)} OSM features ({buildings} buildings, {roads} roads) to {OUT}")
    print(f"Saved {len(photos)} Wikimedia Commons photo references to {PHOTOS}")

if __name__ == "__main__":
    main()
