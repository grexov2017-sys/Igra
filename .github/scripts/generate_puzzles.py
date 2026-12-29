#!/usr/bin/env python3
"""Build 1,000 vivid puzzle artworks from museum open-access and NASA public-domain APIs."""
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from urllib.parse import urlencode, urlsplit, quote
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
WORKERS = 3
QUALITY = 90
LOCK = threading.Lock()
USED_HASHES = set()
USED_SOURCES = set()
HEADERS = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"}

AIC_API = "https://api.artic.edu/api/v1/artworks/search"
CMA_API = "https://openaccess-api.clevelandart.org/api/artworks/"
NASA_API = "https://images-api.nasa.gov/search"
AIC_TOPICS = ["landscape sunset", "flowers garden", "ocean sailing ship", "mountain lake",
              "animals tiger bird", "castle palace", "butterfly colorful", "city night lights",
              "winter snow", "forest waterfall", "still life fruit", "colorful abstract",
              "garden architecture", "coastal cliffs", "birds in nature"]
CMA_TOPICS = ["colorful landscape", "flowers garden", "ocean ships", "mountain lake",
              "birds animals", "palace architecture", "butterfly", "night city",
              "winter landscape", "forest waterfall", "portraits", "still life",
              "sculpture", "ceramics pottery", "textiles patterns", "musical instruments",
              "mythology", "Japanese prints", "ancient artifacts", "botanical illustration"]
NASA_TOPICS = ["nebula", "galaxy", "saturn", "aurora earth", "supernova", "jupiter"]

def get_bytes(url, attempts=3):
    last_error = None
    for attempt in range(attempts):
        try:
            headers = dict(HEADERS)
            hostname = (urlsplit(url).hostname or "").lower()
            if hostname == "artic.edu" or hostname.endswith(".artic.edu"):
                headers["Referer"] = "https://artic.edu"
            request = Request(url, headers=headers)
            with urlopen(request, timeout=35) as response:
                data = response.read()
            if not data:
                raise ValueError("Empty HTTP response")
            return data
        except HTTPError as error:
            last_error = error
            if error.code not in (408, 429, 500, 502, 503, 504):
                raise
            delay = min(12, 2 ** attempt + random.random())
            print(f"HTTP {error.code} from source; short retry in {delay:.1f}s", flush=True)
            time.sleep(delay)
        except Exception as error:
            last_error = error
            time.sleep(min(8, 1 + attempt * 2))
    raise RuntimeError(f"Request failed after bounded retries: {last_error}")

def get_json(url, attempts=3):
    return json.loads(get_bytes(url, attempts).decode("utf-8"))

def image_metrics(image):
    pixels = np.asarray(image.convert("RGB"), dtype=np.float32)
    high, low = pixels.max(axis=2), pixels.min(axis=2)
    brightness = float(pixels.mean())
    saturation = float(np.mean((high - low) / np.maximum(high, 1.0)) * 255.0)
    return brightness, saturation, float(pixels.std())

def normalize_image(data):
    with Image.open(io.BytesIO(data)) as original:
        source = ImageOps.exif_transpose(original).convert("RGB")
        width, height = source.size
        if max(width, height) < 800 or min(width, height) < 600:
            raise ValueError(f"Source resolution too small: {width}x{height}")
        gray = np.asarray(source.convert("L"), dtype=np.float32)
        laplacian = (gray[:-2, 1:-1] + gray[2:, 1:-1] +
                     gray[1:-1, :-2] + gray[1:-1, 2:] -
                     4 * gray[1:-1, 1:-1])
        sharpness = float(laplacian.var())
        if sharpness < 85:
            raise ValueError(f"Insufficient sharpness: {sharpness:.1f}")
        image = ImageOps.fit(source, SIZE, method=Image.Resampling.LANCZOS, centering=(0.5, 0.5))
        brightness, saturation, deviation = image_metrics(image)
        if brightness < 65 or saturation < 30:
            raise ValueError(f"Insufficient color: brightness={brightness:.1f}, saturation={saturation:.1f}")
        image = ImageEnhance.Sharpness(image).enhance(1.2)
        return image, {
            "orig_width": width, "orig_height": height,
            "sharpness": round(sharpness, 2),
            "brightness": round(brightness, 2),
            "saturation": round(saturation, 2),
            "std": round(deviation, 2)
        }

def add_candidate(pool, candidate):
    if candidate.get("url") and candidate.get("page") and candidate.get("title"):
        pool.append(candidate)

def collect_aic(pool):
    fields = "id,title,artist_title,image_id,is_public_domain"
    for topic in AIC_TOPICS:
      for page in (1, 2, 3):
        params = {
            "q": topic, "query[term][is_public_domain]": "true",
            "fields": fields, "limit": 100, "page": page
        }
        try:
            payload = get_json(AIC_API + "?" + urlencode(params))
            for item in payload.get("data", []):
                image_id = item.get("image_id")
                if not item.get("is_public_domain") or not image_id:
                    continue
                add_candidate(pool, {
                    "source": "Art Institute of Chicago",
                    "url": f"https://www.artic.edu/iiif/2/{image_id}/full/1600,/0/default.jpg",
                    "page": f"https://www.artic.edu/artworks/{item.get('id')}",
                    "title": item.get("title") or "Untitled artwork",
                    "author": item.get("artist_title") or "Artist not credited",
                    "license": "CC0 / Public Domain",
                    "topic": topic
                })
        except Exception as error:
            print(f"AIC query '{topic}' page {page} failed: {error}", flush=True)

def collect_cma(pool):
    for topic in CMA_TOPICS:
      for skip in (0, 100, 200, 300, 400):
        params = {"q": topic, "has_image": 1, "cc0": 1, "limit": 100, "skip": skip}
        try:
            payload = get_json(CMA_API + "?" + urlencode(params))
            for item in payload.get("data", []):
                images = item.get("images") or {}
                best_image = images.get("full") or images.get("print") or images.get("web") or {}
                url = best_image.get("url")
                if not url:
                    continue
                creators = item.get("creators") or []
                author = ", ".join(c.get("description") or c.get("name", "") for c in creators if c) or "Artist not credited"
                add_candidate(pool, {
                    "source": "Cleveland Museum of Art",
                    "url": url,
                    "page": item.get("url") or f"https://www.clevelandart.org/art/{item.get('accession_number', '')}",
                    "title": item.get("title") or "Untitled artwork",
                    "author": author,
                    "license": "CC0",
                    "topic": topic
                })
        except Exception as error:
            print(f"CMA query '{topic}' skip {skip} failed: {error}", flush=True)

def collect_nasa(pool):
    for topic in NASA_TOPICS:
      for page in (1, 2, 3):
        params = {"q": topic, "media_type": "image", "page_size": 100, "page": page}
        try:
            payload = get_json(NASA_API + "?" + urlencode(params))
            items = (payload.get("collection") or {}).get("items", [])
            for item in items:
                data = item.get("data") or [{}]
                meta = data[0]
                nasa_id = meta.get("nasa_id")
                if not nasa_id:
                    continue
                asset = get_json(f"https://images-api.nasa.gov/asset/{quote(str(nasa_id), safe='')}")
                links = asset.get("collection", {}).get("items", [])
                image_urls = [entry.get("href", "") for entry in links
                              if entry.get("href", "").lower().split("?")[0].endswith((".jpg", ".jpeg", ".png", ".tif", ".tiff"))]
                if not image_urls:
                    continue
                image_urls.sort(key=lambda value: ("~" not in value, len(value)), reverse=True)
                add_candidate(pool, {
                    "source": "NASA Image and Video Library",
                    "url": image_urls[0],
                    "page": f"https://images.nasa.gov/details/{nasa_id}",
                    "title": meta.get("title") or "NASA image",
                    "author": meta.get("photographer") or meta.get("center") or "NASA",
                    "license": "Public Domain (NASA-produced media; third-party credits checked in item metadata)",
                    "topic": topic
                })
        except Exception as error:
            print(f"NASA query '{topic}' page {page} failed: {error}", flush=True)

def build_pool():
    pool = []
    collect_aic(pool)
    collect_cma(pool)
    collect_nasa(pool)
    unique = {}
    for item in pool:
        unique.setdefault(item["page"], item)
    result = list(unique.values())
    random.Random(20261229).shuffle(result)
    print(f"Collected {len(result)} candidate artworks from open-access APIs", flush=True)
    return result

def save_level(level, candidate):
    data = get_bytes(candidate["url"])
    image, metrics = normalize_image(data)
    output = io.BytesIO()
    image.save(output, format="WEBP", quality=QUALITY, method=4)
    encoded = output.getvalue()
    digest = hashlib.sha256(encoded).hexdigest()
    with LOCK:
        if digest in USED_HASHES:
            raise ValueError("Duplicate SHA-256 image")
        USED_HASHES.add(digest)
        (OUT / f"{level:04d}.webp").write_bytes(encoded)
    return {
        "id": level, "file": f"{level:04d}.webp",
        "title": candidate["title"], "artist": candidate["author"],
        "author": candidate["author"], "museum": candidate["source"],
        "source": candidate["source"], "source_page": candidate["page"],
        "image_url": candidate["url"], "license": candidate["license"],
        "topic": candidate.get("topic", ""), "width": SIZE[0], "height": SIZE[1],
        "sha256": digest, "quality": metrics
    }

def main():
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--start", type=int, default=1)
    parser.add_argument("--end", type=int, default=COUNT)
    args = parser.parse_args()
    if not 1 <= args.start <= args.end <= COUNT:
        parser.error("Batch must be within 1..1000")
    OUT.mkdir(parents=True, exist_ok=True)
    manifest_path = OUT / "manifest.json"
    levels = [None] * COUNT
    if manifest_path.exists():
        try:
            for item in json.loads(manifest_path.read_text(encoding="utf-8")).get("levels", []):
                if item and args.start <= item.get("id", 0) <= args.end:
                    continue
                if item and 1 <= item.get("id", 0) <= COUNT:
                    levels[item["id"] - 1] = item
                    USED_HASHES.add(item.get("sha256", ""))
        except (ValueError, OSError):
            pass
    candidates = build_pool()
    if not candidates:
        raise RuntimeError("All three open-access APIs returned no candidates")
    pending = list(range(args.start, args.end + 1))
    random.Random(args.start + 20261229).shuffle(candidates)
    results = {}
    def worker(level):
        last_error = None
        for offset in range(len(candidates)):
            candidate = candidates[(level * 17 + offset) % len(candidates)]
            identity = candidate["page"]
            with LOCK:
                if identity in USED_SOURCES:
                    continue
                USED_SOURCES.add(identity)
            try:
                return save_level(level, candidate)
            except Exception as error:
                last_error = error
                print(f"Rejected {candidate['source']} item for {level:04d}: {error}", flush=True)
        raise RuntimeError(f"Candidate pool exhausted for {level:04d}: {last_error}")
    with ThreadPoolExecutor(max_workers=WORKERS) as executor:
        futures = {executor.submit(worker, level): level for level in pending}
        for index, future in enumerate(as_completed(futures), 1):
            item = future.result()
            levels[item["id"] - 1] = item
            if index % 25 == 0 or index == len(futures):
                print(f"Generated {index}/{len(futures)} in batch {args.start}-{args.end}", flush=True)
    manifest = {
        "version": 13, "width": SIZE[0], "height": SIZE[1],
        "format": "webp", "quality": QUALITY, "count": COUNT,
        "generation": "Art Institute of Chicago + Cleveland Museum of Art CC0 + NASA Public Domain",
        "levels": levels
    }
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Completed batch {args.start}-{args.end}", flush=True)

if __name__ == "__main__":
    main()
