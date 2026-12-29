#!/usr/bin/env python3
"""Generate 1,000 vivid, focused photographic puzzles from Wikimedia Commons Quality images."""
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from urllib.parse import urlencode, quote
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
from html import unescape
import hashlib, io, json, re, threading, time
import numpy as np
from PIL import Image, ImageEnhance, ImageOps

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "clean" / "Umny-Mozg" / "puzzles"
SIZE = (768, 1024)
COUNT = 650
WORKERS = 2
QUALITY = 90
REQUEST_PAUSE = 0.8
USER_AGENT = "UmnyMozgPuzzleBot/3.0 (https://github.com; umnymozg@github.com)"
API = "https://commons.wikimedia.org/w/api.php"
CACHE = Path("/tmp/umnymozg_commons_quality_candidates_v5.json")
TOPICS = [
    ("Cities", 'incategory:"Quality_images" skyline bridge palace cathedral evening lights'),
    ("Food", 'incategory:"Quality_images" fruits berries cake dessert pastry coffee'),
    ("Insects", 'incategory:"Quality_images" butterfly blossom orchid tulip garden'),
    ("Ships", 'incategory:"Quality_images" sailboat yacht harbor lighthouse coast'),
    ("Transport", 'incategory:"Quality_images" locomotive train sports car vintage car aircraft'),
]
STOP_WORDS = (
    "dead","skeleton","bones","carcass","remains","blood","skull","fossil","corpse","grave",
    "manuscript","book","page","document","diagram","portrait","people","meeting",
    "injury","wound","medical","decay","roadkill","prey","hunt","rotting","mud","dirt",
    "cemetery","ruin","trash","garbage","folio","text","letter","certificate","map","chart",
    "logo","engineer","laboratory","office"
)
AUDIT_STOP_WORDS = STOP_WORDS
TOPIC_CATEGORIES = {
    "Cities": (
        "Category:Quality images of architecture",
        "Category:Quality images of cityscapes",
        "Category:Quality images of bridges",
        "Category:Quality images of palaces",
        "Category:Quality images of cathedrals"
    ),
    "Food": (
        "Category:Quality images of food",
        "Category:Quality images of fruit, berries, seeds etc",
        "Category:Quality still-life photographs",
        "Category:Quality images of desserts"
    ),
    "Insects": (
        "Category:Quality images of insects",
        "Category:Quality images of Lepidoptera",
        "Category:Quality images of butterflies",
        "Category:Quality images of flowers",
        "Category:Quality images of orchids"
    ),
    "Ships": (
        "Category:Quality images of ships",
        "Category:Quality images of boats",
        "Category:Quality images of sailing ships",
        "Category:Quality images of lighthouses"
    ),
    "Transport": (
        "Category:Quality images of vehicles",
        "Category:Quality images of road vehicles",
        "Category:Quality images of aircraft",
        "Category:Quality images of trains",
        "Category:Quality images of locomotives"
    )
}
TOPIC_TERMS = {
    "Cities": ("skyline","bridge","palace","cathedral","cityscape","architecture","city","urban","street","skyscraper"),
    "Food": ("fruit","fruits","berry","berries","cake","dessert","pastry","coffee","food","bread","pizza"),
    "Insects": ("butterfly","butterflies","blossom","orchid","tulip","garden","flower","insect","moth"),
    "Ships": ("sailboat","sailing","yacht","harbor","harbour","lighthouse","coast","ship","boat","vessel"),
    "Transport": ("locomotive","train","sports car","vintage car","aircraft","car","airplane","helicopter","vehicle")
}
LOCK = threading.Lock()
REQUEST_LOCK = threading.Lock()
LAST_REQUEST = 0.0
USED_HASHES = set()
USED_SOURCES = set()
CURSORS = {}

def request_bytes(url, timeout=45, attempts=4):
    global LAST_REQUEST
    error_last = None
    for attempt in range(attempts):
        with REQUEST_LOCK:
            delay = REQUEST_PAUSE - (time.monotonic() - LAST_REQUEST)
            if delay > 0:
                time.sleep(delay)
            LAST_REQUEST = time.monotonic()
        req = Request(url, headers={"User-Agent": USER_AGENT, "Accept": "image/*,*/*;q=0.8"})
        try:
            with urlopen(req, timeout=timeout) as response:
                return response.read()
        except HTTPError as error:
            error_last = error
            if error.code not in (429, 500, 502, 503, 504):
                raise
            retry = error.headers.get("Retry-After")
            delay = min(30.0, float(retry)) if retry and retry.isdigit() else min(20.0, 2 ** attempt)
            print(f"HTTP {error.code}; retrying after {delay:.1f}s", flush=True)
            time.sleep(delay)
        except (URLError, TimeoutError, OSError) as error:
            error_last = error
            time.sleep(min(15.0, 2 ** attempt))
    raise RuntimeError(f"Request failed after {attempts} attempts: {error_last}")

def get_json(url):
    last_error = None
    for attempt in range(4):
        payload = json.loads(request_bytes(url).decode("utf-8"))
        api_error = payload.get("error")
        if not api_error:
            return payload
        last_error = api_error
        if api_error.get("code") not in ("cirrussearch-too-busy-error", "maxlag"):
            raise RuntimeError(f"Wikimedia API error: {api_error}")
        delay = 5 * (attempt + 1)
        print(f"Wikimedia search busy; retry {attempt + 1}/4 in {delay}s", flush=True)
        time.sleep(delay)
    raise RuntimeError(f"Wikimedia API remained busy: {last_error}")

def clean_text(value):
    value = unescape(re.sub(r"<[^>]+>", " ", str(value or "")))
    return re.sub(r"\s+", " ", value).strip()

def blocked(candidate):
    text = " ".join((candidate.get("filename",""),candidate.get("title",""),candidate.get("description",""))).lower()
    return any(re.search(r"\\b" + re.escape(word) + r"\\b", text) for word in STOP_WORDS)

def candidate_from_page(page, topic, fallback=False):
    infos = page.get("imageinfo") or []
    if not infos:
        return None
    info = infos[0]
    width, height = int(info.get("width") or 0), int(info.get("height") or 0)
    thumb = info.get("thumburl")
    if not thumb or width < 800:
        return None
    meta = info.get("extmetadata") or {}
    title = page.get("title", "").replace("File:", "")
    if not title.lower().endswith((".jpg", ".jpeg")):
        return None
    description = clean_text((meta.get("ImageDescription") or {}).get("value", ""))
    item = {
        "filename": title, "title": title, "description": description,
        "url": thumb,
        "page": "https://commons.wikimedia.org/wiki/" + quote(page.get("title","").replace(" ","_"), safe=":_"),
        "author": clean_text((meta.get("Artist") or {}).get("value", "")) or clean_text((meta.get("Credit") or {}).get("value", "")) or "Author not credited",
        "license": clean_text((meta.get("LicenseShortName") or {}).get("value", "")) or "See Wikimedia Commons file page",
        "license_url": clean_text((meta.get("LicenseUrl") or {}).get("value", "")),
        "width": width, "height": height, "topic": topic, "fallback": fallback
    }
    return None if blocked(item) else item

def collect_topic(name, query):
    found, seen, continuation = [], set(), {}
    for page_number in range(15):
        params = {
            "action":"query","generator":"search","gsrsearch":query,"gsrnamespace":6,
            "gsrlimit":50,"prop":"imageinfo","iiprop":"url|size|extmetadata",
            "iiurlwidth":960,"format":"json","formatversion":2
        }
        params.update(continuation)
        payload = get_json(API + "?" + urlencode(params))
        pages = (payload.get("query") or {}).get("pages") or []
        for page in pages:
            item = candidate_from_page(page, name)
            if item and item["page"] not in seen:
                seen.add(item["page"])
                found.append(item)
        continuation = payload.get("continue") or {}
        if not continuation or not pages:
            break
    print(f"{name}: {len(found)} eligible Quality_images candidates", flush=True)
    return found

def collect_category_files(topic, category, pool, seen, max_files=1200):
    continuation = {}
    subcategories = []
    for page_number in range(12):
        params = {
            "action":"query","generator":"categorymembers",
            "gcmtitle":category,"gcmtype":"file|subcat","gcmlimit":500,
            "prop":"imageinfo|categories","iiprop":"url|size|extmetadata",
            "iiextmetadatafilter":"Artist|LicenseShortName|LicenseUrl|ImageDescription",
            "cllimit":20,"clshow":"!hidden",
            "iiurlwidth":960,"format":"json","formatversion":2
        }
        params.update(continuation)
        payload = get_json(API + "?" + urlencode(params))
        pages = (payload.get("query") or {}).get("pages") or []
        for page in pages:
            if page.get("ns") == 14:
                subcategories.append(page.get("title",""))
                continue
            item = candidate_from_page(page,topic,fallback=True)
            if item and item["page"] not in seen and len(pool) < max_files:
                seen.add(item["page"])
                pool.append(item)
        continuation = payload.get("continue") or {}
        if not continuation or len(pool) >= max_files:
            break
    for subcategory in subcategories[:12]:
        if len(pool) >= max_files:
            break
        sub_continue = {}
        for page_number in range(6):
            params = {
                "action":"query","generator":"categorymembers",
                "gcmtitle":subcategory,"gcmtype":"file","gcmlimit":500,
                "prop":"imageinfo|categories","iiprop":"url|size|extmetadata",
                "iiextmetadatafilter":"Artist|LicenseShortName|LicenseUrl|ImageDescription",
                "cllimit":20,"clshow":"!hidden",
                "iiurlwidth":960,"format":"json","formatversion":2
            }
            params.update(sub_continue)
            payload = get_json(API + "?" + urlencode(params))
            pages = (payload.get("query") or {}).get("pages") or []
            for page in pages:
                item = candidate_from_page(page,topic,fallback=True)
                if item and item["page"] not in seen and len(pool) < max_files:
                    seen.add(item["page"])
                    pool.append(item)
            sub_continue = payload.get("continue") or {}
            if not sub_continue or len(pool) >= max_files:
                break

def collect_root_quality_fallback(topic, pool, seen, max_files=1200):
    """Last-resort topical scan of files directly in Category:Quality_images."""
    continuation = {}
    terms = TOPIC_TERMS[topic]
    for page_number in range(12):
        params = {
            "action":"query","generator":"categorymembers",
            "gcmtitle":"Category:Quality_images","gcmtype":"file","gcmlimit":500,
            "prop":"imageinfo","iiprop":"url|size|extmetadata",
            "iiextmetadatafilter":"Artist|LicenseShortName|LicenseUrl|ImageDescription",
            "iiurlwidth":960,"format":"json","formatversion":2
        }
        params.update(continuation)
        payload = get_json(API + "?" + urlencode(params))
        pages = (payload.get("query") or {}).get("pages") or []
        for page in pages:
            item = candidate_from_page(page,topic,fallback=True)
            if not item or item["page"] in seen:
                continue
            searchable = (item["filename"] + " " + item["description"]).lower()
            if not any(term in searchable for term in terms):
                continue
            seen.add(item["page"])
            pool.append(item)
            if len(pool) >= max_files:
                return
        continuation = payload.get("continue") or {}
        if not continuation:
            break

def collect_category_fallback():
    pools = {name: [] for name, _ in TOPICS}
    for topic, categories in TOPIC_CATEGORIES.items():
        seen = set()
        for category in categories:
            if len(pools[topic]) >= 1200:
                break
            try:
                topic_limit = 1800 if topic == "Nature" else 1200
                collect_category_files(topic,category,pools[topic],seen,max_files=topic_limit)
            except Exception as error:
                print(f"Quality category {category} failed: {error}",flush=True)
            print(f"{topic}: {len(pools[topic])} Quality-images candidates after {category}",flush=True)
        if len(pools[topic]) < 2500:
            try:
                collect_root_quality_fallback(topic,pools[topic],seen,max_files=2500)
            except Exception as error:
                print(f"Root Quality_images fallback failed for {topic}: {error}",flush=True)
            print(f"{topic}: {len(pools[topic])} candidates after root Quality_images fallback",flush=True)
    return pools

def build_pools():
    if CACHE.is_file():
        try:
            cached = json.loads(CACHE.read_text(encoding="utf-8"))
            if cached.get("version") == 6 and all(cached.get(name) for name,_ in TOPICS):
                print("Using cached Wikimedia candidate pool", flush=True)
                return cached
        except (ValueError, OSError):
            pass
    pools = {}
    search_failed = False
    for name, query in TOPICS:
        try:
            pools[name] = collect_topic(name, query)
        except Exception as error:
            print(f"Search failed for {name}: {error}; switching to Quality images category pagination", flush=True)
            pools[name] = []
            search_failed = True
            break
    for name, _ in TOPICS:
        pools.setdefault(name, [])
    if search_failed or any(len(pools[name]) < 800 for name, _ in TOPICS):
        fallback = collect_category_fallback()
        for name, _ in TOPICS:
            known = {item["page"] for item in pools[name]}
            pools[name].extend(item for item in fallback[name] if item["page"] not in known)
    if not any(pools.values()):
        raise RuntimeError("Wikimedia Commons returned no eligible Quality_images candidates")
    CACHE.write_text(json.dumps({"version":6, **pools}, ensure_ascii=False), encoding="utf-8")
    return pools

def center_lap_var(image):
    rgb = image.convert("RGB")
    width, height = rgb.size
    crop = rgb.crop((int(width*0.2), int(height*0.2), int(width*0.8), int(height*0.8)))
    gray = np.asarray(crop, dtype=np.float32).mean(axis=2)
    lap = -4.0*gray[1:-1,1:-1] + gray[:-2,1:-1] + gray[2:,1:-1] + gray[1:-1,:-2] + gray[1:-1,2:]
    return float(lap.var())

def image_metrics(image):
    sample = image.convert("RGB")
    sample.thumbnail((960,960))
    rgb = np.asarray(sample, dtype=np.float32)
    gray = rgb.mean(axis=2)
    brightness = float(gray.mean())
    hsv = np.asarray(sample.convert("HSV"), dtype=np.float32)
    saturation = float(hsv[:,:,1].mean()*100.0/255.0)
    return center_lap_var(sample), brightness, saturation

def normalize_image(data, source_width):
    with Image.open(io.BytesIO(data)) as original:
        original.load()
        if source_width < 800 or original.width < 800:
            raise ValueError(f"Source width below 800: {original.width}")
        sharp, bright, sat = image_metrics(original)
        if sharp < 220:
            raise ValueError(f"Insufficient center sharpness: {sharp:.1f} (minimum 220)")
        if bright < 110:
            raise ValueError(f"Insufficient brightness: {bright:.1f} (minimum 110)")
        if sat < 45:
            raise ValueError(f"Insufficient saturation: {sat:.1f} (minimum 45)")
        image = ImageOps.fit(original.convert("RGB"), SIZE, method=Image.Resampling.LANCZOS, centering=(0.5,0.5))
        image = ImageEnhance.Sharpness(image).enhance(1.15)
        return image, {"orig_width":source_width,"download_width":original.width,"download_height":original.height,
                       "center_lap_var":round(sharp,2),"sharpness":round(sharp,2),"min_sharpness":220,
                       "brightness":round(bright,2),"saturation":round(sat,2)}

def save_level(level, item):
    image, metrics = normalize_image(request_bytes(item["url"]), item["width"])
    buffer = io.BytesIO()
    image.save(buffer, format="WEBP", quality=QUALITY, method=4)
    data = buffer.getvalue()
    if len(data) < 50*1024:
        raise ValueError(f"WebP below 50 KB: {len(data)} bytes")
    digest = hashlib.sha256(data).hexdigest()
    with LOCK:
        if digest in USED_HASHES:
            raise ValueError("Duplicate SHA-256 image")
        USED_HASHES.add(digest)
        (OUT / f"{level:04d}.webp").write_bytes(data)
    return {"id":level,"file":f"{level:04d}.webp","title":item["title"],"author":item["author"],
            "source":"Wikimedia Commons","source_page":item["page"],"image_url":item["url"],
            "license":item["license"],"license_url":item["license_url"],"topic":item["topic"],
            "width":SIZE[0],"height":SIZE[1],"sha256":digest,"file_size_bytes":len(data),"quality":metrics}

BASE_COUNT = 0

def topic_for_level(level):
    total_new = max(1, COUNT - BASE_COUNT)
    index = min(len(TOPICS)-1, max(0, ((level-BASE_COUNT-1)*len(TOPICS))//total_new))
    return TOPICS[index][0]

def topic_for_level(level):
    return TOPICS[min(6,(level-1)//143)][0]

def next_candidate(pool, topic):
    with LOCK:
        cursor = CURSORS.get(topic,0)
        while cursor < len(pool):
            item = pool[cursor]
            cursor += 1
            CURSORS[topic] = cursor
            if item["page"] not in USED_SOURCES:
                USED_SOURCES.add(item["page"])
                return item
    return None

def main():
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--start",type=int,default=1)
    parser.add_argument("--end",type=int,default=COUNT)
    args = parser.parse_args()
    if not 1 <= args.start <= args.end <= COUNT:
        parser.error("Batch must be within 1..1000")
    OUT.mkdir(parents=True,exist_ok=True)
    manifest_path = OUT / "manifest.json"
    levels = [None]*COUNT
    if manifest_path.exists():
        try:
            old = json.loads(manifest_path.read_text(encoding="utf-8")).get("levels",[])
            for item in old:
                if not item:
                    continue
                number = int(item.get("id",0))
                if not 1 <= number <= COUNT:
                    continue
                path = OUT / f"{number:04d}.webp"
                try:
                    with Image.open(path) as existing:
                        existing.verify()
                    with Image.open(path) as existing:
                        valid_image = existing.format == "WEBP" and existing.size == SIZE
                    quality = item.get("quality") or {}
                    minimum = int(quality.get("min_sharpness",180))
                    valid = (
                        valid_image
                        and item.get("file") == path.name
                        and item.get("source") == "Wikimedia Commons"
                        and item.get("sha256")
                        and hashlib.sha256(path.read_bytes()).hexdigest() == item.get("sha256")
                        and quality.get("orig_width",0) >= 800
                        and quality.get("sharpness",0) >= minimum
                        and quality.get("brightness",0) >= 105
                        and quality.get("saturation",0) >= 42
                    )
                    if valid:
                        levels[number-1] = item
                        USED_HASHES.add(item["sha256"])
                        if item.get("source_page"):
                            USED_SOURCES.add(item["source_page"])
                except (OSError,ValueError):
                    continue
        except (ValueError,OSError,TypeError):
            pass
    jobs = [(level,topic_for_level(level)) for level in range(args.start,args.end+1) if levels[level-1] is None]
    print(f"Resume: {len(jobs)} missing/invalid levels in requested batch {args.start}-{args.end}",flush=True)
    if not jobs:
        print(f"Batch {args.start}-{args.end} already complete; preserving validated files.",flush=True)
    pools = build_pools() if jobs else {}
    def worker(level,topic):
        pool = pools.get(topic) or []
        last_error = None
        while True:
            item = next_candidate(pool,topic)
            if item is None:
                raise RuntimeError(f"Candidate pool exhausted for {topic}, level {level:04d}: {last_error}")
            try:
                return save_level(level,item)
            except Exception as error:
                last_error = error
                print(f"Rejected {item['filename']} for {level:04d}: {error}",flush=True)
    with ThreadPoolExecutor(max_workers=WORKERS) as executor:
        futures = {executor.submit(worker,level,topic):level for level,topic in jobs}
        for index,future in enumerate(as_completed(futures),1):
            item = future.result()
            levels[item["id"]-1] = item
            if index%25 == 0 or index == len(futures):
                print(f"Generated {index}/{len(futures)} in batch {args.start}-{args.end}",flush=True)
    manifest = {
        "version":15,"width":SIZE[0],"height":SIZE[1],"format":"webp","quality":QUALITY,"count":COUNT,
        "generation":"Wikimedia Commons Quality_images; seven photographic themes",
        "topic_ranges":{"Nature":"0001-0143","Animals":"0144-0286","Cities":"0287-0429",
                        "Food":"0430-0572","Insects":"0573-0715","Ships":"0716-0858","Transport":"0859-1000"},
        "levels":levels
    }
    manifest_path.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(f"Completed batch {args.start}-{args.end}",flush=True)

if __name__ == "__main__":
    main()
