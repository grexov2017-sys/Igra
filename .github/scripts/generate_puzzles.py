#!/usr/bin/env python3
"""Download 1,000 freely licensed Wikimedia Commons photographs and paintings."""
from pathlib import Path
from io import BytesIO
from html.parser import HTMLParser
from urllib.parse import quote
import hashlib
import json
import os
import re
import time
from email.utils import parsedate_to_datetime
from datetime import datetime, timezone
import requests
from PIL import Image, ImageEnhance, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "clean" / "Umny-Mozg" / "puzzles"
API = "https://commons.wikimedia.org/w/api.php"
USER_AGENT = os.environ.get(
    "WIKIMEDIA_USER_AGENT",
    "IgraPuzzleBot/1.0 (https://github.com/grexov2017-sys/Igra; contact: https://github.com/grexov2017-sys/Igra/issues)"
)
COUNT = 1000
SIZE = (768, 1024)
LICENSES = {"CC0", "CC BY", "CC BY-SA", "Public domain"}
THEMES = [
    ("Животные", ["Category:Quality images of animals", "Category:Featured pictures of animals", "animals wildlife mammal"]),
    ("Птицы", ["Category:Quality images of birds", "Category:Featured pictures of birds", "birds wild bird"]),
    ("Водопады", ["Category:Quality images of waterfalls", "Category:Featured pictures of waterfalls", "waterfall cascade"]),
    ("Горы", ["Category:Quality images of mountains", "Category:Featured pictures of mountains", "mountain alpine peaks"]),
    ("Лес", ["Category:Quality images of forests", "Category:Featured pictures of forests", "forest woodland trees"]),
    ("Космос", ["Category:Quality images of outer space", "Category:Featured pictures of astronomy", "galaxy nebula space telescope"]),
    ("Замки и архитектура", ["Category:Quality images of castles", "Category:Featured pictures of castles", "castle architecture historic building"]),
    ("Спорткары и техника", ["Category:Quality images of automobiles", "Category:Featured pictures of automobiles", "sports car machinery technology"]),
    ("Парусники и море", ["Category:Quality images of sailing ships", "Category:Featured pictures of ships", "sailing ship ocean sea"]),
    ("Цветы и сады", ["Category:Quality images of flowers", "Category:Featured pictures of flowers", "flower garden botanical"]),
    ("Ночные города", ["Category:Quality images of cityscapes at night", "Category:Featured pictures of cities at night", "city skyline night"]),
    ("Зима и северное сияние", ["Category:Quality images of aurora", "Category:Featured pictures of snow", "winter snow aurora borealis"]),
    ("Подводный мир", ["Category:Quality images of underwater life", "Category:Featured pictures of marine life", "underwater coral reef marine life"]),
    ("Закаты", ["Category:Quality images of sunsets", "Category:Featured pictures of sunsets", "sunset twilight landscape"]),
    ("Классическая живопись", ["Category:Featured pictures of paintings", "Category:Quality images of paintings", "classical painting oil painting masterpiece"]),
]

class TextOnly(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
    def handle_data(self, data):
        self.parts.append(data)
    def text(self):
        return re.sub(r"\s+", " ", " ".join(self.parts)).strip()

session = requests.Session()
session.headers.update({"User-Agent": USER_AGENT, "Accept": "application/json"})
def api(params):
    params = {"format": "json", "formatversion": 2, **params}
    for attempt in range(8):
        try:
            response = session.get(API, params=params, timeout=45)
            response.raise_for_status()
            payload = response.json()
            if "error" in payload:
                raise RuntimeError(payload["error"])
            time.sleep(0.4)
            return payload
        except requests.HTTPError as error:
            if error.response is not None and error.response.status_code == 429:
                if attempt == 7:
                    raise
                retry_after = error.response.headers.get("Retry-After", "")
                try:
                    delay = max(0.0, float(retry_after))
                except (TypeError, ValueError):
                    try:
                        retry_at = parsedate_to_datetime(retry_after)
                        if retry_at.tzinfo is None:
                            retry_at = retry_at.replace(tzinfo=timezone.utc)
                        delay = max(0.0, (retry_at - datetime.now(timezone.utc)).total_seconds())
                    except (TypeError, ValueError, OverflowError):
                        delay = min(2 ** attempt, 60)
                print(f"Wikimedia API rate limited; retrying in {delay:.1f}s", flush=True)
                time.sleep(delay)
            elif attempt == 7:
                raise
            else:
                time.sleep(min(2 ** attempt, 30))
        except Exception:
            if attempt == 7:
                raise
            time.sleep(min(2 ** attempt, 30))

def clean_meta(value):
    parser = TextOnly()
    parser.feed(value or "")
    return parser.text() or "Автор не указан"

def category_pages(category):
    cont = None
    while True:
        params = {
            "action": "query", "generator": "categorymembers",
            "gcmtitle": category, "gcmtype": "file", "gcmlimit": "max",
            "prop": "imageinfo", "iiprop": "url|size|extmetadata",
            "iiurlwidth": 1024
        }
        if cont:
            params["gcmcontinue"] = cont
        data = api(params)
        for page in data.get("query", {}).get("pages", []):
            yield page
        cont = data.get("continue", {}).get("gcmcontinue")
        if not cont:
            break

def search_pages(query):
    offset = 0
    while True:
        data = api({
            "action": "query", "generator": "search", "gsrsearch": query,
            "gsrnamespace": 6, "gsrlimit": 50, "gsroffset": offset,
            "prop": "imageinfo", "iiprop": "url|size|extmetadata",
            "iiurlwidth": 1024
        })
        pages = data.get("query", {}).get("pages", [])
        for page in pages:
            yield page
        if not data.get("continue") or not pages:
            break
        offset = data["continue"].get("gsroffset", offset + len(pages))

def image_info(page):
    infos = page.get("imageinfo") or []
    return infos[0] if infos else {}

def permitted(info):
    meta = info.get("extmetadata") or {}
    license_name = clean_meta((meta.get("LicenseShortName") or {}).get("value", ""))
    normalized = license_name.lower().replace("-", " ").strip()
    allowed = normalized == "public domain" or normalized == "cc0" or normalized.startswith("cc0 ") or re.fullmatch(r"cc by(?: sa)?(?: [0-9.]+)?", normalized) is not None
    if not allowed:
        return None
    mime = (info.get("mime") or "").lower()
    url = info.get("url", "")
    if mime not in {"image/jpeg", "image/png", "image/webp", "image/tiff"}:
        return None
    if not url or re.search(r"\.(svg|pdf|ico)(?:$|\?)", url, re.I):
        return None
    if int(info.get("width", 0)) < 768 or int(info.get("height", 0)) < 768:
        return None
    return license_name

def make_webp(raw):
    im = Image.open(BytesIO(raw))
    im = ImageOps.exif_transpose(im).convert("RGB")
    target_ratio = SIZE[0] / SIZE[1]
    ratio = im.width / im.height
    if ratio > target_ratio:
        new_width = int(im.height * target_ratio)
        left = (im.width - new_width) // 2
        im = im.crop((left, 0, left + new_width, im.height))
    else:
        new_height = int(im.width / target_ratio)
        top = (im.height - new_height) // 2
        im = im.crop((0, top, im.width, top + new_height))
    im = im.resize(SIZE, Image.Resampling.LANCZOS)
    im = im.filter(ImageFilter.UnsharpMask(radius=1.15, percent=115, threshold=3))
    im = ImageEnhance.Contrast(im).enhance(1.025)
    output = BytesIO()
    im.save(output, "WEBP", quality=82, method=4)
    return output.getvalue()

def download(info):
    url = info.get("thumburl") or info.get("url")
    for attempt in range(8):
        try:
            response = session.get(url, timeout=90)
            response.raise_for_status()
            time.sleep(0.4)
            return response.content
        except requests.HTTPError as error:
            if error.response is not None and error.response.status_code == 429:
                retry_after = error.response.headers.get("Retry-After", "")
                try:
                    delay = max(0.0, float(retry_after))
                except (TypeError, ValueError):
                    try:
                        retry_at = parsedate_to_datetime(retry_after)
                        if retry_at.tzinfo is None:
                            retry_at = retry_at.replace(tzinfo=timezone.utc)
                        delay = max(0.0, (retry_at - datetime.now(timezone.utc)).total_seconds())
                    except (TypeError, ValueError, OverflowError):
                        delay = min(2 ** attempt, 60)
                print(f"Download rate limited; retrying in {delay:.1f}s", flush=True)
                time.sleep(delay)
            elif attempt == 7:
                raise
            else:
                time.sleep(min(2 ** attempt, 30))
        except Exception:
            if attempt == 7:
                raise
            time.sleep(min(2 ** attempt, 30))
    raise RuntimeError(f"Unable to download {url}")
def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("*.webp"):
        old.unlink()
    seen_titles, seen_hashes, levels = set(), set(), []
    theme_counts = [0] * len(THEMES)

    def add_page(page, theme_index):
        if len(levels) >= COUNT or theme_counts[theme_index] >= 67:
            return
        title = page.get("title", "")
        if not title or title in seen_titles:
            return
        info = image_info(page)
        license_name = permitted(info)
        if not license_name:
            return
        try:
            raw = download(info)
            digest = hashlib.sha256(raw).hexdigest()
            if digest in seen_hashes:
                return
            converted = make_webp(raw)
            converted_digest = hashlib.sha256(converted).hexdigest()
            if converted_digest in seen_hashes:
                return
        except Exception as error:
            print(f"Skip {title}: {error}", flush=True)
            return
        seen_titles.add(title)
        seen_hashes.add(digest)
        seen_hashes.add(converted_digest)
        number = len(levels) + 1
        filename = f"{number:04d}.webp"
        (OUT / filename).write_bytes(converted)
        meta = info.get("extmetadata") or {}
        artist = clean_meta((meta.get("Artist") or {}).get("value", ""))
        description = page.get("descriptionurl") or info.get("descriptionurl") or ""
        theme_name = THEMES[theme_index][0]
        levels.append({
            "id": number, "themeId": theme_index + 1, "themeName": theme_name,
            "title": title.removeprefix("File:").rsplit(".", 1)[0],
            "file": filename, "author": artist, "license": license_name,
            "sourceUrl": description,
            "credit": f"{artist} · {license_name}"
        })
        theme_counts[theme_index] += 1
        if number % 25 == 0:
            print(f"Downloaded {number}/{COUNT}", flush=True)

    for theme_index, (theme_name, sources) in enumerate(THEMES):
        for source in sources:
            if len(levels) >= COUNT or theme_counts[theme_index] >= 67:
                break
            candidates = category_pages(source) if source.startswith("Category:") else search_pages(source)
            for page in candidates:
                if len(levels) >= COUNT or theme_counts[theme_index] >= 67:
                    break
                add_page(page, theme_index)

    if len(levels) < COUNT:
        for source in ("Category:Featured pictures", "Category:Quality images"):
            if len(levels) >= COUNT:
                break
            for page in category_pages(source):
                if len(levels) >= COUNT:
                    break
                eligible = [i for i, count in enumerate(theme_counts) if count < 67]
                if not eligible:
                    break
                add_page(page, min(eligible, key=lambda i: theme_counts[i]))

    if len(levels) != COUNT:
        shortages = {THEMES[i][0]: 67 - count for i, count in enumerate(theme_counts) if count < 67}
        raise RuntimeError(f"Only {len(levels)} valid unique images found; refusing incomplete manifest. Remaining capacity: {shortages}")
    manifest = {
        "version": 5, "width": SIZE[0], "height": SIZE[1], "format": "webp",
        "count": COUNT, "themes": [{"id": i + 1, "name": item[0]} for i, item in enumerate(THEMES)],
        "levels": levels
    }
    (OUT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Complete: {COUNT} licensed Wikimedia Commons images.", flush=True)

if __name__ == "__main__":
    main()
