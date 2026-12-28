#!/usr/bin/env python3
"""Generate 1,000 distinct portrait puzzle artworks from Wikimedia Commons."""
from pathlib import Path
from io import BytesIO
from urllib.parse import urlencode
from urllib.request import Request, urlopen
import json
import time
from PIL import Image, ImageEnhance, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "clean" / "Umny-Mozg" / "puzzles"
WIDTH, HEIGHT, COUNT = 768, 1024, 1000
THEMES = [
    ("Животные — тигры, кошки, собаки и лошади", "tiger cat dog horse wildlife photography"),
    ("Птицы и дельфины", "wild birds dolphin wildlife photography"),
    ("Водопады и реки", "waterfall river landscape photography"),
    ("Горы и озёра", "mountain lake alpine landscape photography"),
    ("Леса и закаты", "forest sunset woodland landscape photography"),
    ("Спорткары и техника", "sports car classic automobile machinery photography"),
    ("Замки и архитектура", "castle architecture historic building photography"),
    ("Парусники и море", "sailing ship ocean sea photography"),
    ("Космос", "nebula galaxy space telescope astronomy"),
    ("Цветы и сады", "flower garden botanical photography"),
    ("Ночные города", "city skyline night urban photography"),
    ("Зима и северное сияние", "aurora borealis winter snow landscape"),
    ("Подводный мир", "underwater coral reef marine life photography"),
    ("Лошади и дикая природа", "wild horses wildlife nature photography"),
    ("Пейзажи и художественные картины", "landscape painting oil painting artwork"),
]
UA = "IgraPuzzleArtworkBot/3.0 (Wikimedia Commons public media)"
LICENSE_TOKENS = ("cc0", "creative commons", "cc by", "cc-by", "public domain", "public-domain", "pd-old", "pd-us", "pd-art", "gfdl", "free art license")

def get_json(url):
    request = Request(url, headers={"User-Agent": UA, "Api-User-Agent": UA, "Accept": "application/json"})
    with urlopen(request, timeout=45) as response:
        if response.status != 200:
            raise RuntimeError(f"Commons API HTTP {response.status}")
        return json.loads(response.read().decode("utf-8"))

def search_theme(query, needed):
    found, seen, continuation = [], set(), {}
    for page in range(8):
        params = {
            "action": "query", "format": "json", "generator": "search",
            "gsrsearch": "filetype:bitmap " + query, "gsrnamespace": 6,
            "gsrlimit": 50, "prop": "imageinfo",
            "iiprop": "url|size|extmetadata", "iiurlwidth": 1400,
        }
        params.update(continuation)
        data = get_json("https://commons.wikimedia.org/w/api.php?" + urlencode(params))
        for item in (data.get("query", {}).get("pages", {}) or {}).values():
            info = (item.get("imageinfo") or [{}])[0]
            meta = info.get("extmetadata", {})
            license_name = str(meta.get("LicenseShortName", {}).get("value", "")).lower()
            terms = str(meta.get("UsageTerms", {}).get("value", "")).lower()
            if not any(t in license_name + " " + terms for t in LICENSE_TOKENS):
                continue
            if min(int(info.get("width", 0)), int(info.get("height", 0))) < 600:
                continue
            url = info.get("thumburl") or info.get("url")
            title = item.get("title", "")
            if not url or title in seen:
                continue
            seen.add(title)
            found.append({"url": url, "title": title, "license": license_name or terms})
            if len(found) >= needed:
                return found
        continuation = data.get("continue", {})
        if not continuation:
            break
        time.sleep(0.35)
    return found

def download(item):
    request = Request(item["url"], headers={"User-Agent": UA})
    with urlopen(request, timeout=60) as response:
        if response.status != 200:
            raise RuntimeError(f"image HTTP {response.status}")
        raw = response.read()
    image = Image.open(BytesIO(raw)).convert("RGB")
    if min(image.size) < 600:
        raise ValueError(f"image too small: {image.size}")
    image = ImageOps.fit(image, (WIDTH, HEIGHT), method=Image.Resampling.LANCZOS, centering=(0.5, 0.48))
    image = ImageEnhance.Color(image).enhance(1.12)
    image = ImageEnhance.Contrast(image).enhance(1.06)
    image = ImageEnhance.Sharpness(image).enhance(1.3)
    return image.filter(ImageFilter.UnsharpMask(radius=1.5, percent=115, threshold=3))

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    quotas = [COUNT // len(THEMES) + (1 if i < COUNT % len(THEMES) else 0) for i in range(len(THEMES))]
    pools = []
    for index, (name, query) in enumerate(THEMES):
        pool = search_theme(query, quotas[index] + 8)
        if len(pool) < quotas[index]:
            raise RuntimeError(f"Not enough distinct licensed Commons images for {name}: {len(pool)}/{quotas[index]}")
        pools.append(pool)
        print(f"Theme {index+1}/{len(THEMES)}: {len(pool)} unique licensed sources", flush=True)
    levels = []
    number = 0
    for theme_index, pool in enumerate(pools):
        quota = quotas[theme_index]
        for item in pool[:quota]:
            number += 1
            image = download(item)
            filename = f"{number:04d}.webp"
            image.save(OUT / filename, "WEBP", quality=91, method=6)
            levels.append({
                "id": number, "themeId": theme_index + 1,
                "themeName": THEMES[theme_index][0],
                "title": item["title"].removeprefix("File:")[:120],
                "file": filename,
                "credit": {"source": "Wikimedia Commons", "title": item["title"],
                           "license": item["license"], "url": item["url"]},
            })
            if number % 50 == 0:
                print(f"Generated {number}/{COUNT}", flush=True)
    manifest = {
        "version": 3, "width": WIDTH, "height": HEIGHT, "format": "webp",
        "count": COUNT,
        "themes": [{"id": i + 1, "name": item[0]} for i, item in enumerate(THEMES)],
        "levels": levels,
    }
    (OUT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Complete: {len(levels)} distinct source images, {WIDTH}x{HEIGHT} WebP", flush=True)

if __name__ == "__main__":
    main()
