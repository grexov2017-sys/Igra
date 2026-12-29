#!/usr/bin/env python3
"""Create 1,000 vivid AI-rendered puzzle artworks, with Wikimedia Featured Pictures as fallback."""
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from urllib.parse import quote, urlencode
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
COMMONS_API = "https://commons.wikimedia.org/w/api.php"
HEADERS = {"User-Agent": "UmnyMozgPuzzleArtworkBot/3.0 (educational image puzzle generator)"}

PROMPTS = [
    "luminous stained glass glowing butterfly with golden sparkles and bokeh lights, exquisite vibrant colors, premium 3d digital art, ultra detailed 8k wallpaper",
    "crystal transparent butterflies hovering over dark blue water ripples with glowing droplets, magical reflections, cinematic 3d render, 8k",
    "dramatic snow mountain peaks reflected in mirror fjord lake at fiery red and gold sunset, spectacular clouds, National Geographic landscape, ultra detailed 8k",
    "cute stylized 3d character smiling sunflower wearing glossy sunglasses in sunlit meadow, joyful vibrant colors, polished animated feature quality, 8k",
    "majestic fairytale castle with golden spires above a turquoise lake at sunset, glowing windows, magical atmosphere, cinematic 3d environment, 8k",
    "colorful cosmic nebula and enormous ringed planet in deep space, radiant magenta cyan and gold stars, spectacular science fiction 3d art, 8k",
    "luxury red sports car on dramatic coastal sunset highway, glossy reflections, dynamic cinematic composition, premium automotive 3d render, 8k",
    "vibrant coral reef with glowing tropical fish, crystal clear turquoise water, sunbeams and colorful corals, breathtaking underwater 3d art, 8k",
    "fantasy sailing ship with luminous white sails crossing brilliant sapphire sea beneath golden sunset, cinematic 3d illustration, 8k",
    "enchanted waterfall cascading into emerald pool surrounded by luminous tropical forest and flowers, magical cinematic landscape, 8k",
    "iridescent hummingbird hovering among radiant blossoms, sparkling particles, dreamy bokeh, highly detailed colorful 3d illustration, 8k",
    "glowing crystal city among snowy mountains under brilliant aurora borealis, vivid emerald violet and blue lights, fantasy 3d environment, 8k",
    "magnificent golden phoenix soaring above clouds at sunrise, glowing feathers and sparkling embers, epic fantasy 3d artwork, 8k",
    "colorful hot air balloons floating above a storybook valley of lakes and flower fields at sunrise, vibrant cinematic landscape, 8k",
    "majestic white tiger in a magical luminous forest with glowing flowers and fireflies, tasteful stylized 3d character art, vivid 8k"
]

def request_bytes(url, attempts=5, accept="*/*"):
    error_last = None
    for attempt in range(attempts):
        try:
            req = Request(url, headers={**HEADERS, "Accept": accept})
            with urlopen(req, timeout=75) as response:
                data = response.read()
                if not data:
                    raise ValueError("Empty response")
                return data
        except HTTPError as error:
            error_last = error
            if error.code not in (408, 429, 500, 502, 503, 504):
                raise
            retry_after = error.headers.get("Retry-After")
            try:
                delay = min(60.0, max(2.0, float(retry_after)))
            except (TypeError, ValueError):
                delay = min(45.0, 2 ** (attempt + 1) + random.random())
            print(f"HTTP {error.code}; retrying in {delay:.1f}s ({attempt + 1}/{attempts})", flush=True)
            time.sleep(delay)
        except Exception as error:
            error_last = error
            delay = min(30.0, 2 ** (attempt + 1) + random.random())
            print(f"Request failed: {error}; retrying in {delay:.1f}s", flush=True)
            time.sleep(delay)
    raise RuntimeError(f"Request retries exhausted: {error_last}")

def request_json(url, attempts=5):
    return json.loads(request_bytes(url, attempts, "application/json").decode("utf-8"))

def image_metrics(image):
    pixels = np.asarray(image.convert("RGB"), dtype=np.float32)
    high, low = pixels.max(axis=2), pixels.min(axis=2)
    return (
        float(pixels.mean()),
        float(np.mean((high - low) / np.maximum(high, 1.0)) * 255.0),
        float(pixels.std())
    )

def normalize_image(data, min_width=900, min_height=900, min_sharpness=220):
    with Image.open(io.BytesIO(data)) as source:
        oriented = ImageOps.exif_transpose(source).convert("RGB")
        width, height = oriented.size
        if width < min_width or height < min_height:
            raise ValueError(f"Low resolution: {width}x{height}")
        gray = np.asarray(oriented.convert("L"), dtype=np.float32)
        laplacian = (
            gray[:-2, 1:-1] + gray[2:, 1:-1] +
            gray[1:-1, :-2] + gray[1:-1, 2:] -
            4 * gray[1:-1, 1:-1]
        )
        sharpness = float(laplacian.var())
        if sharpness < min_sharpness:
            raise ValueError(f"Image too soft: sharpness {sharpness:.1f}")
        image = ImageOps.fit(oriented, SIZE, method=Image.Resampling.LANCZOS, centering=(0.5, 0.5))
        brightness, saturation, deviation = image_metrics(image)
        if brightness < 105 or saturation < 45:
            raise ValueError(f"Image lacks vividness: brightness={brightness:.1f}, saturation={saturation:.1f}")
        image = ImageEnhance.Sharpness(image).enhance(1.2)
        return image, {
            "orig_width": width, "orig_height": height,
            "sharpness": round(sharpness, 2),
            "brightness": round(brightness, 2),
            "saturation": round(saturation, 2),
            "std": round(deviation, 2)
        }

def pollinations_image(level, attempt):
    prompt_index = (level + attempt * 7) % len(PROMPTS)
    prompt = PROMPTS[prompt_index]
    seed = level * 1009 + attempt * 7919 + 20261229
    url = "https://pollinations.ai/prompt/" + quote(prompt, safe="") + "?" + urlencode({
        "width": 768, "height": 1024, "seed": seed,
        "nologo": "true", "enhance": "true", "model": "flux"
    })
    data = request_bytes(url, attempts=3)
    image, metrics = normalize_image(data, 768, 1024, 220)
    return image, metrics, {
        "source": "Pollinations.ai",
        "url": url,
        "author": "AI-generated artwork",
        "license": "Generated via Pollinations.ai",
        "prompt": prompt,
        "seed": seed
    }

def commons_candidates():
    params = {
        "action": "query", "format": "json", "generator": "categorymembers",
        "gcmtitle": "Category:Featured pictures on Wikimedia Commons",
        "gcmtype": "file", "gcmlimit": "100", "gcmnamespace": "6",
        "prop": "imageinfo", "iiprop": "url|size|extmetadata", "iiurlwidth": "0"
    }
    pool = []
    for page in range(1, 9):
        query = dict(params)
        if page > 1 and "continue_token" in globals():
            query["gcmcontinue"] = globals()["continue_token"]
        payload = request_json(COMMONS_API + "?" + urlencode(query))
        pages = ((payload.get("query") or {}).get("pages") or {})
        for item in pages.values():
            info = (item.get("imageinfo") or [{}])[0]
            width, height = info.get("width", 0), info.get("height", 0)
            url = info.get("url", "")
            if width < 1024 or height < 1024 or not url:
                continue
            meta = info.get("extmetadata") or {}
            pool.append({
                "url": url, "width": width, "height": height,
                "title": item.get("title", "Wikimedia Featured Picture"),
                "description": (meta.get("ImageDescription") or {}).get("value", ""),
                "artist": (meta.get("Artist") or {}).get("value", "Wikimedia Commons contributor"),
                "license": (meta.get("LicenseShortName") or {}).get("value", "See Wikimedia Commons file page"),
                "page": "https://commons.wikimedia.org/wiki/" + quote(item.get("title", "").replace(" ", "_"))
            })
        continuation = payload.get("continue") or {}
        if not continuation.get("gcmcontinue"):
            break
        params["gcmcontinue"] = continuation["gcmcontinue"]
    random.Random(20261229).shuffle(pool)
    print(f"Loaded {len(pool)} high-resolution Wikimedia Featured Pictures", flush=True)
    return pool

def get_commons_pool():
    try:
        return commons_candidates()
    except Exception as error:
        print(f"Wikimedia Featured Pictures fallback unavailable: {error}", flush=True)
        return []

def save_unique(level, image, metrics, source):
    buffer = io.BytesIO()
    image.save(buffer, format="WEBP", quality=QUALITY, method=4)
    data = buffer.getvalue()
    digest = hashlib.sha256(data).hexdigest()
    with LOCK:
        if digest in USED_HASHES:
            raise ValueError("Duplicate SHA-256 artwork")
        USED_HASHES.add(digest)
    name = f"{level:04d}.webp"
    (OUT / name).write_bytes(data)
    prompt = source.get("prompt", source.get("description", ""))
    return {
        "id": level, "themeId": (level - 1) % len(PROMPTS) + 1,
        "themeName": "AI fantasy and 3D wallpaper" if source["source"] == "Pollinations.ai" else "Wikimedia Featured Picture",
        "title": f"Puzzle artwork {level:04d}", "file": name,
        "sha256": digest, "width": SIZE[0], "height": SIZE[1],
        "source": source["source"], "url": source["url"],
        "source_page": source.get("page", source["url"]),
        "author": source["author"], "license": source["license"],
        "prompt": prompt, "seed": source.get("seed"), "quality": metrics
    }

def generate_one(level, commons_pool):
    last_error = None
    for attempt in range(7):
        try:
            image, metrics, source = pollinations_image(level, attempt)
            return save_unique(level, image, metrics, source)
        except Exception as error:
            last_error = error
            print(f"Pollinations attempt {attempt + 1}/7 failed for {level:04d}: {error}", flush=True)
            time.sleep(min(8, attempt + 1))
    start = (level * 13) % max(1, len(commons_pool))
    for offset in range(len(commons_pool)):
        candidate = commons_pool[(start + offset) % len(commons_pool)]
        identity = candidate["page"]
        with LOCK:
            if identity in USED_SOURCES:
                continue
            USED_SOURCES.add(identity)
        try:
            data = request_bytes(candidate["url"], attempts=4)
            image, metrics = normalize_image(data, 1024, 1024, 220)
            if metrics["brightness"] < 105 or metrics["saturation"] < 45:
                raise ValueError("Wikimedia artwork below brightness/saturation gate")
            source = {
                "source": "Wikimedia Commons Featured Pictures",
                "url": candidate["url"], "page": candidate["page"],
                "author": candidate["artist"], "license": candidate["license"],
                "description": candidate["description"]
            }
            return save_unique(level, image, metrics, source)
        except Exception as error:
            last_error = error
            print(f"Skipping Wikimedia candidate for {level:04d}: {error}", flush=True)
    raise RuntimeError(f"No valid unique artwork for level {level:04d}: {last_error}")

def main():
    import argparse
    parser = argparse.ArgumentParser(description="Generate a selected batch of 1,000 puzzle artworks.")
    parser.add_argument("--start", type=int, default=1)
    parser.add_argument("--end", type=int, default=COUNT)
    args = parser.parse_args()
    if not (1 <= args.start <= args.end <= COUNT):
        parser.error(f"--start/--end must satisfy 1 <= start <= end <= {COUNT}")
    OUT.mkdir(parents=True, exist_ok=True)
    manifest_path = OUT / "manifest.json"
    levels = [None] * COUNT
    if manifest_path.exists():
        try:
            old = json.loads(manifest_path.read_text(encoding="utf-8")).get("levels", [])
            for item in old:
                if item and 1 <= item.get("id", 0) <= COUNT and item.get("id") not in range(args.start, args.end + 1):
                    levels[item["id"] - 1] = item
                    USED_HASHES.add(item.get("sha256", ""))
        except (ValueError, OSError):
            pass
    commons_pool = get_commons_pool()
    selected = range(args.start, args.end + 1)
    with ThreadPoolExecutor(max_workers=WORKERS) as executor:
        futures = {executor.submit(generate_one, level, commons_pool): level for level in selected}
        for index, future in enumerate(as_completed(futures), 1):
            level = futures[future]
            levels[level - 1] = future.result()
            if index % 25 == 0 or index == len(futures):
                print(f"Generated {index}/{len(futures)} for batch {args.start}-{args.end}", flush=True)
    manifest = {
        "version": 12, "width": SIZE[0], "height": SIZE[1],
        "format": "webp", "quality": QUALITY, "count": COUNT,
        "generation": "Pollinations Flux AI art with Wikimedia Commons Featured Pictures fallback",
        "prompts": PROMPTS, "levels": levels
    }
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Completed batch {args.start}-{args.end}", flush=True)

if __name__ == "__main__":
    main()
