#!/usr/bin/env python3
"""Download and prepare 100 real Picsum photographs for puzzle levels."""
from pathlib import Path
import hashlib
import io
import json
import time
import urllib.error
import urllib.request

import numpy as np
from PIL import Image, ImageFilter, ImageStat

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "clean" / "Umny-Mozg" / "puzzles"
SIZE = (768, 1024)
COUNT = 100
API = "https://picsum.photos/v2/list"
THEMES = [
    "Природа и пейзажи", "Города и архитектура", "Путешествия и открытия",
    "Животные и дикая природа", "Море и океан", "Цвета и фактуры",
    "Люди и повседневная жизнь", "Горы и леса", "Детали окружающего мира",
    "Красота планеты"
]


def get_json(url):
    request = urllib.request.Request(url, headers={"User-Agent": "Umny-Mozg-Puzzle-Generator/1.0"})
    with urllib.request.urlopen(request, timeout=30) as response:
        if response.status != 200:
            raise RuntimeError(f"HTTP {response.status}: {url}")
        return json.loads(response.read().decode("utf-8"))


def get_bytes(url, attempts=5):
    for attempt in range(attempts):
        request = urllib.request.Request(url, headers={"User-Agent": "Umny-Mozg-Puzzle-Generator/1.0"})
        try:
            with urllib.request.urlopen(request, timeout=45) as response:
                if response.status != 200:
                    raise RuntimeError(f"HTTP {response.status}: {url}")
                return response.read()
        except urllib.error.HTTPError as error:
            if error.code == 429 or 500 <= error.code < 600:
                time.sleep(min(2 ** attempt, 20))
                continue
            raise
        except (urllib.error.URLError, TimeoutError):
            if attempt + 1 == attempts:
                raise
            time.sleep(min(2 ** attempt, 20))
    raise RuntimeError(f"Could not download after {attempts} attempts: {url}")


def prepare_image(raw, name):
    with Image.open(io.BytesIO(raw)) as source:
        source.load()
        if source.width < 768 or source.height < 1024:
            raise ValueError(f"{name}: source too small ({source.size})")
        image = source.convert("RGB")
    pixels = np.asarray(image, dtype=np.float32)
    if float(pixels.std()) <= 28:
        raise ValueError(f"{name}: image is blank or too uniform")
    target_ratio = SIZE[0] / SIZE[1]
    ratio = image.width / image.height
    if ratio > target_ratio:
        crop_width = int(image.height * target_ratio)
        left = (image.width - crop_width) // 2
        image = image.crop((left, 0, left + crop_width, image.height))
    else:
        crop_height = int(image.width / target_ratio)
        top = (image.height - crop_height) // 2
        image = image.crop((0, top, image.width, top + crop_height))
    image = image.resize(SIZE, Image.Resampling.LANCZOS)
    image = image.filter(ImageFilter.UnsharpMask(radius=1.0, percent=115, threshold=3))
    buffer = io.BytesIO()
    image.save(buffer, format="WEBP", quality=85, method=6)
    return buffer.getvalue()


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("*.webp"):
        old.unlink()
    manifest_path = OUT / "manifest.json"
    if manifest_path.exists():
        manifest_path.unlink()

    candidates = []
    seen_ids = set()
    for page in (1, 2, 3):
        records = get_json(f"{API}?page={page}&limit=100")
        for record in records:
            photo_id = str(record.get("id", "")).strip()
            if photo_id and photo_id not in seen_ids:
                seen_ids.add(photo_id)
                candidates.append(record)
        if len(candidates) >= COUNT:
            break

    levels = []
    hashes = set()
    rejected = []
    for record in candidates:
        if len(levels) == COUNT:
            break
        photo_id = str(record["id"])
        source_url = str(record.get("url", ""))
        author = str(record.get("author", "")).strip()
        if not source_url or not author:
            rejected.append(f"{photo_id}: missing author/source URL")
            continue
        download_url = f"https://picsum.photos/id/{photo_id}/900/1200"
        try:
            raw = get_bytes(download_url)
            webp = prepare_image(raw, photo_id)
            digest = hashlib.sha256(webp).hexdigest()
            if digest in hashes:
                rejected.append(f"{photo_id}: duplicate SHA-256")
                continue
            hashes.add(digest)
            level_id = len(levels) + 1
            filename = f"{level_id:04d}.webp"
            (OUT / filename).write_bytes(webp)
            theme_id = (level_id - 1) % len(THEMES) + 1
            levels.append({
                "id": level_id,
                "themeId": theme_id,
                "themeName": THEMES[theme_id - 1],
                "title": f"{THEMES[theme_id - 1]} — фотография {level_id:04d}",
                "file": filename,
                "photoId": photo_id,
                "author": author,
                "sourceUrl": source_url
            })
            print(f"Downloaded {level_id}/{COUNT}: {filename} (Picsum photo {photo_id})", flush=True)
        except Exception as error:
            rejected.append(f"{photo_id}: {error}")
            print(f"Rejected Picsum photo {photo_id}: {error}", flush=True)

    if len(levels) != COUNT:
        raise RuntimeError(f"Only {len(levels)}/{COUNT} usable unique photos; rejected: {rejected}")

    manifest = {
        "version": 7,
        "width": SIZE[0],
        "height": SIZE[1],
        "format": "webp",
        "quality": 85,
        "count": COUNT,
        "themes": [{"id": i + 1, "name": name} for i, name in enumerate(THEMES)],
        "levels": levels
    }
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Complete: {COUNT} real photos, {len(hashes)} unique SHA-256 hashes.", flush=True)


if __name__ == "__main__":
    main()
