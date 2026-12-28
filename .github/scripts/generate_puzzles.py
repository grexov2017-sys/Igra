#!/usr/bin/env python3
"""Build a 2,000-level puzzle library from verified CC0/Public Domain Commons art."""
from pathlib import Path
from io import BytesIO
from urllib.parse import urlencode
from urllib.request import Request, urlopen
import json
import random
import time
from PIL import Image, ImageEnhance, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "clean" / "Umny-Mozg" / "puzzles"
SIZE = 768
COUNT = 2000
THEMES = [
    ("Природа и водопады", "waterfall forest river landscape"),
    ("Космос и галактики", "nebula galaxy planets space telescope"),
    ("Дикие животные", "tiger cat dog horse wildlife animal portrait"),
    ("Замки и дворцы", "castle palace medieval architecture"),
    ("Подводный мир", "dolphin coral reef sea turtle underwater"),
    ("Горы и закаты", "mountain lake sunset alpine landscape"),
    ("Спорткары и техника", "sports car classic automobile racing car"),
    ("Фэнтези и драконы", "dragon fantasy castle illustration public domain"),
    ("Цветы и сады", "flowers roses tulips botanical garden"),
    ("Ночные мегаполисы", "city skyline night architecture"),
    ("Зима и северное сияние", "aurora borealis snowy forest winter"),
    ("Корабли и море", "sailing ship tall ship ocean"),
    ("Яркие витражи и мозаика", "stained glass mosaic artwork"),
    ("Фрукты и натюрморты", "fruit still life flowers vase"),
    ("Птицы и бабочки", "eagle owl parrot bird butterfly"),
]
UA = "IgraPuzzleArtworkBot/2.0 (CC0 and Public Domain media only)"
LICENSES = ("cc0", "public domain", "public-domain", "pd-old", "pd-us", "pd-art")
def request_json(url):
    req = Request(url, headers={"User-Agent": UA})
    with urlopen(req, timeout=30) as response:
        if response.status != 200:
            raise RuntimeError(f"HTTP {response.status}: {url}")
        return json.loads(response.read().decode("utf-8"))
def is_open_license(meta):
    short = str(meta.get("LicenseShortName", {}).get("value", "")).lower()
    terms = str(meta.get("UsageTerms", {}).get("value", "")).lower()
    url = str(meta.get("LicenseUrl", {}).get("value", "")).lower()
    text = " ".join((short, terms, url))
    return any(token in text for token in LICENSES)
def commons_pool(query, limit=18):
    params = {
        "action": "query", "format": "json", "generator": "search",
        "gsrsearch": "filetype:bitmap " + query, "gsrnamespace": 6,
        "gsrlimit": limit, "prop": "imageinfo", "iiprop": "url|size|extmetadata",
        "iiurlwidth": 1200,
    }
    try:
        data = request_json("https://commons.wikimedia.org/w/api.php?" + urlencode(params))
    except Exception as exc:
        print(f"Commons search unavailable for {query!r}: {exc}", flush=True)
        return []
    found = []
    for page in (data.get("query", {}).get("pages", {}) or {}).values():
        info = (page.get("imageinfo") or [{}])[0]
        if info.get("width", 0) < 600 or info.get("height", 0) < 600:
            continue
        if not is_open_license(info.get("extmetadata", {})):
            continue
        url = info.get("thumburl") or info.get("url")
        if url:
            found.append({"url": url, "title": page.get("title", ""),
                          "license": info.get("extmetadata", {}).get("LicenseShortName", {}).get("value", "Public Domain")})
    return found
def download_image(item):
    req = Request(item["url"], headers={"User-Agent": UA})
    with urlopen(req, timeout=40) as response:
        if response.status != 200:
            raise RuntimeError(f"HTTP {response.status}")
        raw = response.read()
    im = Image.open(BytesIO(raw)).convert("RGB")
    if min(im.size) < 600:
        raise ValueError(f"image too small: {im.size}")
    return im
def procedural_scene(theme_id, seed):
    rng = random.Random(seed)
    palettes = [
        ((10, 55, 72), (80, 155, 160), (215, 225, 190)),
        ((8, 12, 48), (73, 62, 145), (245, 180, 145)),
        ((32, 54, 35), (114, 139, 76), (228, 185, 125)),
        ((33, 38, 72), (121, 82, 105), (245, 207, 155)),
        ((4, 55, 82), (16, 150, 165), (180, 225, 190)),
    ]
    a, b, c = palettes[theme_id % len(palettes)]
    im = Image.new("RGB", (SIZE, SIZE), a)
    from PIL import ImageDraw
    d = ImageDraw.Draw(im, "RGBA")
    for y in range(SIZE):
        t = y / SIZE
        col = tuple(int(a[k] * (1-t) + b[k] * t) for k in range(3))
        d.line((0, y, SIZE, y), fill=col)
    if theme_id in (0, 5, 10):
        d.ellipse((535, 85, 665, 215), fill=(255, 225, 160, 245))
        d.polygon([(0, 455), (170, 175), (300, 455), (445, 145), (650, 455), (768, 270), (768, 768), (0, 768)], fill=(210, 220, 210, 255))
        d.polygon([(0, 520), (165, 430), (320, 500), (500, 420), (768, 505), (768, 768), (0, 768)], fill=(32, 91, 82, 255))
        d.polygon([(0, 565), (180, 520), (380, 575), (600, 515), (768, 560), (768, 768), (0, 768)], fill=(24, 111, 143, 255))
        for x in range(45, 750, 72):
            y = rng.randrange(445, 545)
            d.polygon([(x, y-85), (x-32, y+5), (x+32, y+5)], fill=(18, 68, 51, 255))
        if theme_id == 5:
            d.rectangle((505, 360, 630, 485), fill=(202, 180, 132, 255))
            d.polygon([(485, 360), (565, 278), (650, 360)], fill=(100, 54, 45, 255))
            d.rectangle((550, 405, 582, 485), fill=(76, 48, 36, 255))
    elif theme_id == 11:
        d.rectangle((0, 520, SIZE, SIZE), fill=(10, 65, 95, 255))
        d.polygon([(105, 525), (660, 525), (600, 590), (165, 590)], fill=(91, 53, 38, 255))
        d.line((385, 135, 385, 520), fill=(242, 222, 184, 255), width=9)
        d.polygon([(370, 155), (185, 465), (370, 465)], fill=(255, 241, 205, 255))
        d.polygon([(400, 220), (570, 465), (400, 465)], fill=(214, 143, 92, 255))
    elif theme_id == 9:
        d.rectangle((0, 440, SIZE, SIZE), fill=(9, 20, 45, 255))
        for x in range(0, SIZE, 54):
            h = rng.randrange(130, 370)
            d.rectangle((x, 440-h, x+42, SIZE), fill=(32, 53, 83, 255))
            for y in range(450-h, 740, 27):
                d.rectangle((x+9, y, x+18, y+13), fill=(255, 207, 125, 230))
    else:
        for i in range(120):
            x, y, r = rng.randrange(SIZE), rng.randrange(SIZE), rng.randrange(5, 34)
            d.ellipse((x-r, y-r, x+r, y+r), fill=(*c, rng.randrange(25, 100)))
    return im
def finish_image(im, seed):
    im = ImageOps.fit(im, (SIZE, SIZE), method=Image.Resampling.LANCZOS, centering=(0.5, 0.48))
    im = ImageEnhance.Color(im).enhance(1.16)
    im = ImageEnhance.Contrast(im).enhance(1.08)
    im = ImageEnhance.Sharpness(im).enhance(1.35)
    im = im.filter(ImageFilter.UnsharpMask(radius=1.6, percent=125, threshold=3))
    return im
def main():
    OUT.mkdir(parents=True, exist_ok=True)
    pools = []
    for theme_id, (name, query) in enumerate(THEMES):
        pool = []
        for attempt in range(3):
            pool = commons_pool(query + (" nature photo" if attempt == 0 else " photograph" if attempt == 1 else " artwork"), 35)
            if pool:
                break
        good = []
        for item in pool:
            try:
                good.append((item, download_image(item)))
                if len(good) >= 12:
                    break
            except Exception as exc:
                print(f"Skipping {item['title']}: {exc}", flush=True)
            time.sleep(0.08)
        pools.append(good)
        print(f"Theme {theme_id+1}/15 {name}: {len(good)} verified Commons images", flush=True)
    levels = []
    for n in range(1, COUNT+1):
        theme_id = min(14, ((n-1)*15)//COUNT)
        pool = pools[theme_id]
        seed = 0x1A2B3C + n*7919
        if pool:
            item, source = pool[(n*7 + n//13) % len(pool)]
            im = source.copy()
            if (n // max(1, len(pool))) % 2:
                im = ImageOps.mirror(im)
            if n % 5 == 0:
                im = im.rotate((n % 7 - 3) * 1.2, resample=Image.Resampling.BICUBIC)
            title = item["title"].replace("File:", "")[:110]
            credit = {"source": "Wikimedia Commons", "title": title, "license": item["license"], "url": item["url"]}
        else:
            im = procedural_scene(theme_id, seed)
            title = f"{THEMES[theme_id][0]} — резервная авторская сцена"
            credit = {"source": "procedural fallback", "license": "original"}
        finish_image(im, seed).save(OUT / f"{n:04d}.webp", "WEBP", quality=88, method=6)
        levels.append({"id": n, "themeId": theme_id+1, "themeName": THEMES[theme_id][0],
                       "title": title, "file": f"{n:04d}.webp", "credit": credit})
        if n % 100 == 0:
            print(f"Generated {n}/{COUNT}", flush=True)
    data = {"version": 2, "width": SIZE, "height": SIZE, "format": "webp", "count": COUNT,
            "themes": [{"id": i+1, "name": item[0]} for i, item in enumerate(THEMES)], "levels": levels}
    (OUT / "manifest.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("Puzzle artwork generation complete.")
if __name__ == "__main__":
    main()
