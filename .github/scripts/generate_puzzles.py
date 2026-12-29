#!/usr/bin/env python3
"""Generate 1,000 vivid, source-attributed puzzle artworks from iNaturalist."""
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from urllib.error import HTTPError
import hashlib
import io
import json
import random
import threading
import time

import numpy as np
from PIL import Image, ImageEnhance, ImageOps

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "clean" / "Umny-Mozg" / "puzzles"
SIZE = (768, 1024)
COUNT = 1000
WORKERS = 8
QUALITY = 90
API = "https://api.inaturalist.org/v1/observations"
HEADERS = {"User-Agent": "UmnyMozgPuzzleArtworkBot/2.0 (educational puzzle image generator)"}
LOCK = threading.Lock()
USED_HASHES = set()
USED_PHOTOS = set()

TOPIC_QUERIES = [
    "tiger lion leopard",
    "colorful parrot macaw",
    "monarch butterfly flowers",
    "coral reef tropical fish",
    "sea turtle ocean",
    "waterfall mountain lake",
    "cherry blossom sakura",
    "tropical orchid flower",
    "dolphin whale ocean",
    "peacock flamingo bird",
    "fox wolf wildlife",
    "aurora borealis winter",
    "sunset beach palm",
    "alpine meadow flowers",
    "emerald rainforest",
]
THEMES = [
    {"name": "Big cats", "query": TOPIC_QUERIES[0]},
    {"name": "Colorful parrots", "query": TOPIC_QUERIES[1]},
    {"name": "Monarch butterflies", "query": TOPIC_QUERIES[2]},
    {"name": "Coral reef fish", "query": TOPIC_QUERIES[3]},
    {"name": "Sea turtles", "query": TOPIC_QUERIES[4]},
    {"name": "Waterfalls and mountain lakes", "query": TOPIC_QUERIES[5]},
    {"name": "Cherry blossoms", "query": TOPIC_QUERIES[6]},
    {"name": "Tropical orchids", "query": TOPIC_QUERIES[7]},
    {"name": "Dolphins and whales", "query": TOPIC_QUERIES[8]},
    {"name": "Peacocks and flamingos", "query": TOPIC_QUERIES[9]},
    {"name": "Foxes and wolves", "query": TOPIC_QUERIES[10]},
    {"name": "Aurora and winter wildlife", "query": TOPIC_QUERIES[11]},
    {"name": "Tropical beaches", "query": TOPIC_QUERIES[12]},
    {"name": "Alpine wildflowers", "query": TOPIC_QUERIES[13]},
    {"name": "Emerald rainforests", "query": TOPIC_QUERIES[14]},
]
ALLOWED_LICENSES = {"cc0", "cc-by", "cc-by-sa"}
THEME_POOLS = {}

def level_theme(level):
    return min((level - 1) * len(THEMES) // COUNT, len(THEMES) - 1)

def request_json(url, attempts=5):
    last_error = None
    for attempt in range(attempts):
        try:
            req = Request(url, headers={**HEADERS, "Accept": "application/json"})
            with urlopen(req, timeout=30) as response:
                return json.loads(response.read().decode("utf-8"))
        except HTTPError as error:
            last_error = error
            if error.code not in (429, 500, 502, 503, 504):
                raise
            retry = error.headers.get("Retry-After")
            try:
                delay = min(45.0, max(2.0, float(retry)))
            except (TypeError, ValueError):
                delay = min(30.0, 2.0 ** (attempt + 1))
            print(f"iNaturalist HTTP {error.code}; retrying in {delay:.0f}s ({attempt + 1}/{attempts})", flush=True)
            time.sleep(delay)
        except Exception as error:
            last_error = error
            time.sleep(min(20.0, 2.0 ** (attempt + 1)))
    raise RuntimeError(f"iNaturalist API retries exhausted: {last_error}")

def image_bytes(url):
    req = Request(url, headers=HEADERS)
    with urlopen(req, timeout=25) as response:
        content_type = response.headers.get("Content-Type", "").lower()
        if not content_type.startswith("image/"):
            raise ValueError(f"Expected image content, received {content_type or 'unknown'}")
        data = response.read()
        if not data:
            raise ValueError("Empty image response")
        return data

def image_quality(image):
    pixels = np.asarray(image.convert("RGB"), dtype=np.float32)
    brightness = float(pixels.mean())
    hi, lo = pixels.max(axis=2), pixels.min(axis=2)
    saturation = float(np.mean((hi - lo) / np.maximum(hi, 1.0)) * 255.0)
    deviation = float(pixels.std())
    return brightness, saturation, deviation

def normalize_image(data):
    with Image.open(io.BytesIO(data)) as source:
        if source.width < 900 or source.height < 900:
            raise ValueError("Low resolution")
        original = ImageOps.exif_transpose(source).convert("RGB")
        gray = np.asarray(original.convert("L"), dtype=np.float32)
        lap = (
            gray[:-2, 1:-1]
            + gray[2:, 1:-1]
            + gray[1:-1, :-2]
            + gray[1:-1, 2:]
            - 4 * gray[1:-1, 1:-1]
        )
        sharpness = float(lap.var())
        if sharpness < 240:
            raise ValueError("Blurry / out of focus")
        image = ImageOps.fit(original, SIZE, method=Image.Resampling.LANCZOS, centering=(0.5, 0.48))
        brightness, saturation, deviation = image_quality(image)
        if brightness < 115 or saturation < 45 or deviation < 35:
            raise ValueError(
                f"Quality gate failed: mean_brightness={brightness:.1f}, "
                f"saturation={saturation:.1f}, std={deviation:.1f}"
            )
        image = ImageEnhance.Sharpness(image).enhance(1.22)
        return image, {
            "mean_brightness": round(brightness, 2),
            "saturation": round(saturation, 2),
            "std": round(deviation, 2),
            "sharpness": round(sharpness, 2),
            "source_width": source.width,
            "source_height": source.height,
        }

def observation_candidates(params, label):
    pool, seen = [], set()
    for page_num in (1, 2, 3, 4):
        page_params = {**params, "per_page": 100, "page": page_num}
        try:
            payload = request_json(API + "?" + urlencode(page_params))
        except Exception as error:
            print(f"Skipping unavailable iNaturalist page {page_num} ({label}): {error}", flush=True)
            continue
        for obs in payload.get("results", []):
            photos = obs.get("photos") or []
            if not photos:
                continue
            photo = photos[0]
            orig = photo.get("original_dimensions") or {}
            if orig.get("width", 0) < 1024 or orig.get("height", 0) < 1024:
                continue
            license_code = (photo.get("license_code") or "").lower()
            if license_code not in ALLOWED_LICENSES:
                continue
            raw_url = photo.get("url") or ""
            photo_id = photo.get("id")
            if not raw_url or not photo_id or photo_id in seen:
                continue
            seen.add(photo_id)
            user = obs.get("user") or {}
            author = user.get("name") or user.get("login") or "Unknown iNaturalist observer"
            pool.append({
                "photo_id": photo_id,
                "url": raw_url.replace("square.", "large."),
                "author": str(author),
                "license": license_code,
                "observation_url": obs.get("uri") or "",
                "original_width": orig.get("width", 0),
                "original_height": orig.get("height", 0),
            })
    return pool

def build_theme_pool(theme_index):
    theme = THEMES[theme_index]
    params = {
        "quality_grade": "research",
        "photos": "true",
        "photo_license": "cc0,cc-by,cc-by-sa",
        "q": theme["query"],
    }
    pool = observation_candidates(params, theme["name"])
    random.Random(theme_index + 20261229).shuffle(pool)
    print(f"Prepared {len(pool)} HD licensed iNaturalist photos for {theme['name']}", flush=True)
    return pool

def prepare_theme_pools():
    THEME_POOLS.clear()
    for index in range(len(THEMES)):
        THEME_POOLS[index] = build_theme_pool(index)
    reserve_params = {
        "order_by": "votes",
        "quality_grade": "research",
        "photos": "true",
        "photo_license": "cc0,cc-by,cc-by-sa",
    }
    reserve = observation_candidates(reserve_params, "popular-voted reserve")
    known = {item["photo_id"] for pool in THEME_POOLS.values() for item in pool}
    for item in reserve:
        if item["photo_id"] not in known:
            THEME_POOLS.setdefault(len(THEMES), []).append(item)
            known.add(item["photo_id"])
    total = sum(len(pool) for pool in THEME_POOLS.values())
    print(f"Prepared {total} HD licensed iNaturalist photos including voted reserve.", flush=True)
    if total == 0:
        raise RuntimeError("iNaturalist returned no eligible HD licensed photos")

def choose_candidates(theme_index, level):
    own = THEME_POOLS.get(theme_index, [])
    others = [item for idx, pool in THEME_POOLS.items() if idx != theme_index for item in pool]
    combined = own + others
    if not combined:
        raise RuntimeError("No licensed iNaturalist photo candidates are available")
    start = (level * 37) % len(combined)
    for offset in range(len(combined)):
        item = combined[(start + offset) % len(combined)]
        with LOCK:
            if item["photo_id"] in USED_PHOTOS:
                continue
            USED_PHOTOS.add(item["photo_id"])
        yield item

def generate_one(level):
    theme_index = level_theme(level)
    theme = THEMES[theme_index]
    last_error = None
    for candidate in choose_candidates(theme_index, level):
        try:
            image, metrics = normalize_image(image_bytes(candidate["url"]))
            buffer = io.BytesIO()
            image.save(buffer, format="WEBP", quality=QUALITY, method=4)
            data = buffer.getvalue()
            digest = hashlib.sha256(data).hexdigest()
            with LOCK:
                if digest in USED_HASHES:
                    raise ValueError(f"Duplicate SHA-256 at level {level:04d}")
                USED_HASHES.add(digest)
            name = f"{level:04d}.webp"
            (OUT / name).write_bytes(data)
            metadata = {
                "id": level,
                "themeId": theme_index + 1,
                "themeName": theme["name"],
                "title": f"{theme['name']} — photograph {level:04d}",
                "file": name,
                "sha256": digest,
                "width": SIZE[0],
                "height": SIZE[1],
                "source": "iNaturalist",
                "url": candidate["url"],
                "observation_url": candidate["observation_url"],
                "author": candidate["author"],
                "license": candidate["license"],
                "photo_id": candidate["photo_id"],
                "quality": metrics,
            }
            return metadata
        except Exception as error:
            last_error = error
            print(f"Skipping iNaturalist photo {candidate['photo_id']} for level {level:04d}: {error}", flush=True)
    raise RuntimeError(f"No usable unique iNaturalist photo for level {level:04d}: {last_error}")

def main():
    import argparse
    parser = argparse.ArgumentParser(description="Generate a selected puzzle artwork range from iNaturalist.")
    parser.add_argument("--start", type=int, default=1)
    parser.add_argument("--end", type=int, default=COUNT)
    args = parser.parse_args()
    if not (1 <= args.start <= args.end <= COUNT):
        parser.error(f"--start/--end must satisfy 1 <= start <= end <= {COUNT}")
    OUT.mkdir(parents=True, exist_ok=True)
    manifest_path = OUT / "manifest.json"
    if manifest_path.exists():
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        levels = (manifest.get("levels") or [])
        levels = (levels + [None] * COUNT)[:COUNT]
        for item in levels:
            if item:
                if item.get("sha256"):
                    USED_HASHES.add(item["sha256"])
                if item.get("photo_id"):
                    USED_PHOTOS.add(item["photo_id"])
    else:
        levels = [None] * COUNT
    prepare_theme_pools()
    selected = range(args.start, args.end + 1)
    with ThreadPoolExecutor(max_workers=WORKERS) as executor:
        futures = {executor.submit(generate_one, level): level for level in selected}
        completed = 0
        for future in as_completed(futures):
            level = futures[future]
            levels[level - 1] = future.result()
            completed += 1
            if completed % 25 == 0 or completed == len(futures):
                print(f"Generated batch {args.start}-{args.end}: {completed}/{len(futures)}", flush=True)
    manifest = {
        "version": 11,
        "width": SIZE[0],
        "height": SIZE[1],
        "format": "webp",
        "quality": QUALITY,
        "count": COUNT,
        "generation": "iNaturalist HD licensed research-grade photos with Laplacian focus validation",
        "themes": [{"id": i + 1, "name": item["name"], "query": item["query"]} for i, item in enumerate(THEMES)],
        "levels": levels,
    }
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Complete batch {args.start}-{args.end}.", flush=True)

if __name__ == "__main__":
    main()
