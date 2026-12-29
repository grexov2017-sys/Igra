#!/usr/bin/env python3
"""Generate 1,000 vivid, source-attributed puzzle artworks."""
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from urllib.parse import quote
from urllib.request import Request, urlopen
from urllib.error import URLError, HTTPError
import hashlib
import io
import json
import random
import re
import threading
import time

import numpy as np
from PIL import Image, ImageEnhance, ImageOps

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "clean" / "Umny-Mozg" / "puzzles"
SIZE = (768, 1024)
COUNT = 1000
WORKERS = 8
QUALITY = 84
LOCK = threading.Lock()
USED_HASHES = set()
USED_COMMONS = set()

THEMES = [
    {
        "name": "Sunlit tropical waterfalls",
        "prompt": "Majestic sunlit waterfall in emerald tropical canyon, rainbow mist, vibrant turquoise lagoon, photorealistic, ultra detailed, 8k",
        "search": ["tropical waterfall turquoise lagoon", "rainforest waterfall rainbow mist", "emerald canyon waterfall"],
    },
    {
        "name": "Fairytale castles",
        "prompt": "Fairytale white stone castle with golden spires on green hill at golden sunset, blooming garden, river reflection, fantasy oil painting",
        "search": ["white fairytale castle golden spires", "castle garden river reflection", "European castle green hill sunset"],
    },
    {
        "name": "Tropical coral reefs",
        "prompt": "Vibrant coral reef underwater paradise, sunbeams through crystal turquoise ocean, colorful tropical fish and sea turtles, photorealistic",
        "search": ["tropical coral reef colorful fish sea turtle", "turquoise ocean coral reef sunlight", "underwater coral garden fish"],
    },
    {
        "name": "Sakura gardens",
        "prompt": "Blooming sakura cherry blossom garden and colorful butterflies in warm spring sunlight, vivid colors, ultra detailed",
        "search": ["sakura cherry blossom garden spring", "cherry blossoms butterflies garden", "Japanese spring flower garden"],
    },
    {
        "name": "Cosmic nebulae",
        "prompt": "Colorful cosmic nebula and ringed planet Saturn with glowing stars and aurora galaxy, vibrant space art, 8k",
        "search": ["colorful nebula space telescope", "Saturn planet rings NASA", "galaxy nebula stars space"],
    },
    {
        "name": "Sailing ships",
        "prompt": "Classic tall sailing ship with white sails on bright turquoise ocean waves at sunny golden hour, lighthouse on cliff, photorealistic",
        "search": ["tall sailing ship full sails ocean", "historic sailing ship turquoise sea", "lighthouse cliff sunny ocean"],
    },
    {
        "name": "Hot air balloons",
        "prompt": "Colorful hot air balloons floating over scenic sunlit valley and red rock canyon at sunrise, vibrant sky, photorealistic",
        "search": ["hot air balloons red rock canyon sunrise", "colorful balloons Cappadocia valley", "hot air balloon scenic valley"],
    },
    {
        "name": "Alpine landscapes",
        "prompt": "Alpine mountain peaks with snow, crystal mirror lake and bright wildflowers meadow in sunny daylight, photorealistic",
        "search": ["alpine mountain lake wildflower meadow", "snowy mountain reflection crystal lake", "Swiss Alps summer flowers lake"],
    },
    {
        "name": "Coastal sports cars",
        "prompt": "Luxury red and gold sports car driving along scenic coastal highway at sunny sunset, photorealistic, ultra detailed",
        "search": ["red sports car scenic coastal road", "luxury sports car seaside highway", "sports car coastal sunset"],
    },
    {
        "name": "Tropical island beaches",
        "prompt": "Tropical paradise island beach with palm trees, turquoise crystal water, dolphins and coral sunset, photorealistic",
        "search": ["tropical island palm beach turquoise water", "dolphins tropical sea sunset", "paradise beach palm trees aerial"],
    },
    {
        "name": "Rainforest wildlife",
        "prompt": "Colorful exotic parrot and monarch butterflies in lush sunlit rainforest flowers, macro wildlife photography, 8k",
        "search": ["scarlet macaw parrot rainforest flowers", "monarch butterflies tropical flowers", "colorful parrot wildlife photography"],
    },
    {
        "name": "Northern lights cabins",
        "prompt": "Magical snowy winter log cabin with warm glowing windows under bright emerald and violet northern lights aurora, crisp snow",
        "search": ["wooden cabin northern lights snowy forest", "aurora borealis winter cabin", "bright northern lights snow landscape"],
    },
    {
        "name": "Big cats and puppies",
        "prompt": "Majestic Bengal tiger and cute golden retriever puppy in sunlit blooming meadow, wildlife portrait photography, 8k",
        "search": ["Bengal tiger wildlife portrait", "golden retriever puppy meadow", "tiger green nature portrait"],
    },
    {
        "name": "Illuminated waterfront cities",
        "prompt": "Vibrant illuminated night city skyline with golden bridge, fireworks and colorful reflections on river water, 8k",
        "search": ["illuminated city skyline golden bridge fireworks", "colorful city river reflections night", "waterfront skyline fireworks"],
    },
    {
        "name": "Enchanted sunlit forests",
        "prompt": "Enchanted sunlit forest with golden sunbeams, crystal stream, glowing fireflies and lush flowers, fantasy realism",
        "search": ["sunlit forest stream wildflowers", "enchanted forest golden sunbeams", "woodland creek sunlight flowers"],
    },
]

VARIATIONS = [
    "wide cinematic composition with rich foreground detail",
    "low viewpoint looking into the luminous scene",
    "elevated panoramic viewpoint with layered depth",
    "close foreground detail and dramatic natural background",
    "golden-hour lighting with luminous highlights",
    "fresh clear daylight, vivid natural colors",
    "delicate atmospheric perspective and sparkling reflections",
    "rich painterly texture with realistic materials",
    "crisp editorial travel photography composition",
    "balanced composition with intricate environmental details",
    "brilliant jewel-toned palette and natural light",
    "soft sunlit haze, detailed textures and depth",
    "dynamic perspective, beautiful reflections and color",
    "ultra-realistic fine-art photography, natural scene",
    "vibrant fine-art landscape with exquisite detail",
    "subtle clouds, sparkling highlights and saturated color",
    "beautiful foreground framing and deep scenic vista",
    "photorealistic textures, natural shadows and bright light",
    "masterful landscape composition, vivid but believable",
    "crystal-clear details and luminous color harmony",
]

COMMONS_API = "https://commons.wikimedia.org/w/api.php"
HEADERS = {"User-Agent": "UmnyMozgPuzzleArtworkBot/1.0 (educational puzzle image generator)"}


def level_theme(level):
    return min((level - 1) * len(THEMES) // COUNT, len(THEMES) - 1)


def build_prompt(level, theme, seed):
    variation = VARIATIONS[(level * 7 + seed) % len(VARIATIONS)]
    detail = f"unique scene variation {level:04d}, {variation}, no text, no watermark, no logo"
    return f"{theme['prompt']}, {detail}"


def request_bytes(url, timeout=12):
    req = Request(url, headers=HEADERS)
    with urlopen(req, timeout=timeout) as response:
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
    hi = pixels.max(axis=2)
    lo = pixels.min(axis=2)
    saturation = float(np.mean((hi - lo) / np.maximum(hi, 1.0)) * 255.0)
    deviation = float(pixels.std())
    return brightness, saturation, deviation


def normalize_image(data):
    with Image.open(io.BytesIO(data)) as source:
        image = ImageOps.exif_transpose(source).convert("RGB")
        image = ImageOps.fit(image, SIZE, method=Image.Resampling.LANCZOS, centering=(0.5, 0.48))
        brightness, saturation, deviation = image_quality(image)
        if brightness < 115 or saturation < 45 or deviation < 35:
            raise ValueError(
                f"Image rejected by quality gate: brightness={brightness:.1f}, "
                f"saturation={saturation:.1f}, std={deviation:.1f}"
            )
        return image, {"mean_brightness": round(brightness, 2),
                       "saturation": round(saturation, 2),
                       "std": round(deviation, 2)}


POLLINATIONS_ENABLED = True
POLLINATIONS_FAILURES = 0
THEME_POOLS = {}

def pollinations_image(prompt, seed):
    global POLLINATIONS_ENABLED, POLLINATIONS_FAILURES
    with LOCK:
        if not POLLINATIONS_ENABLED: raise RuntimeError('Pollinations disabled after repeated failures')
    url = 'https://image.pollinations.ai/prompt/' + quote(prompt, safe='') + f'?width={SIZE[0]}&height={SIZE[1]}&seed={seed}&nologo=true&enhance=true'
    try:
        image, metrics = normalize_image(request_bytes(url, timeout=8))
        with LOCK: POLLINATIONS_FAILURES = 0
        return image, {'source':'Pollinations.ai','url':url,'author':'Pollinations AI model','license':'AI-generated; Pollinations service terms','quality':metrics}
    except Exception:
        with LOCK:
            POLLINATIONS_FAILURES += 1
            if POLLINATIONS_FAILURES >= 5:
                POLLINATIONS_ENABLED = False
                print('Pollinations disabled after 5 consecutive failures; using Commons pools.', flush=True)
        raise

COMMONS_REQUEST_LOCK = threading.Lock()

def commons_candidates(query, offset):
    params = ('action=query&generator=search&gsrnamespace=6&gsrlimit=50' +
              f'&gsroffset={offset}&gsrsearch={quote(query + " filetype:bitmap", safe="")}' +
              '&prop=imageinfo&iiprop=url%7Cextmetadata&iiurlwidth=800&format=json')
    req = Request(COMMONS_API + '?' + params, headers=HEADERS)
    last_error = None
    for attempt in range(5):
        try:
            with COMMONS_REQUEST_LOCK:
                with urlopen(req, timeout=20) as response:
                    payload = json.loads(response.read().decode('utf-8'))
                time.sleep(1.0)
            return list(payload.get('query', {}).get('pages', {}).values())
        except HTTPError as error:
            last_error = error
            if error.code not in (429, 500, 502, 503, 504): raise
            retry_after = error.headers.get('Retry-After', '')
            try: delay = min(30.0, max(2.0, float(retry_after)))
            except (TypeError, ValueError): delay = min(30.0, 2.0 ** (attempt + 1))
            print(f'Commons API HTTP {error.code}; retrying in {delay:.0f}s ({attempt + 1}/5)', flush=True)
            time.sleep(delay)
        except Exception as error:
            last_error = error
            time.sleep(min(15.0, 2.0 ** (attempt + 1)))
    raise RuntimeError(f'Commons API retries exhausted for {query}: {last_error}')

def is_raster_candidate(page, info):
    allowed = ('.jpg', '.jpeg', '.png', '.webp')
    title = page.get('title', '').lower()
    urls = ' '.join(str(info.get(key, '')).lower() for key in ('url', 'thumburl', 'descriptionurl'))
    mime = str(info.get('mime', '')).lower()
    return (title.endswith(allowed) or any(ext in urls for ext in allowed)) and mime in ('image/jpeg', 'image/png', 'image/webp')

def build_theme_pool(theme_index):
    theme = THEMES[theme_index]
    pool, seen = [], set()
    for query in theme['search'][:2]:
        for offset in (0, 50):
            try:
                pages = commons_candidates(query, offset)
            except Exception as error:
                print(f'Commons pool query failed for {theme["name"]}: {error}; continuing.', flush=True)
                continue
            for page in pages:
                info = (page.get('imageinfo') or [{}])[0]
                url = info.get('thumburl') or info.get('url')
                title = page.get('title', '')
                if url and title not in seen and is_raster_candidate(page, info):
                    seen.add(title)
                    pool.append((page, info))
            if len(pool) >= 50: break
        if len(pool) >= 50: break
    random.Random(theme_index + 20261229).shuffle(pool)
    print(f'Prepared {len(pool)} raster Commons candidates for {theme["name"]}', flush=True)
    return pool

def prepare_theme_pools():
    THEME_POOLS.clear()
    for index in range(len(THEMES)):
        try:
            THEME_POOLS[index] = build_theme_pool(index)
        except Exception as error:
            print(f'Skipping unavailable theme pool {THEMES[index]["name"]}: {error}', flush=True)
            THEME_POOLS[index] = []
    total = sum(len(pool) for pool in THEME_POOLS.values())
    print(f'Prepared {total} total raster Commons candidates across {len(THEMES)} themes.', flush=True)
    if total == 0:
        print('Commons returned no candidates; generation will use Pollinations until its failure circuit breaker opens.', flush=True)

def commons_image(theme_index, level):
    own_pool = THEME_POOLS.get(theme_index, [])
    fallback_pool = [candidate for index, pool in THEME_POOLS.items() if index != theme_index for candidate in pool]
    pool = own_pool + fallback_pool
    if not pool:
        raise RuntimeError('No raster Wikimedia candidates are currently available')
    offset = (level * 37) % len(pool)
    for step in range(len(pool)):
        page, info = pool[(offset + step) % len(pool)]
        title = page.get('title', '')
        with LOCK:
            if title in USED_COMMONS: continue
        image_url = info.get('thumburl') or info.get('url')
        if not image_url: continue
        try:
            image, metrics = normalize_image(request_bytes(image_url, timeout=12))
            ext = info.get('extmetadata', {})
            author = re.sub('<[^>]+>', '', ext.get('Artist', {}).get('value', 'Unknown author'))
            license_name = re.sub('<[^>]+>', '', ext.get('LicenseShortName', {}).get('value', 'See source page'))
            license_url = ext.get('LicenseUrl', {}).get('value', '')
            with LOCK: USED_COMMONS.add(title)
            return image, {'source':'Wikimedia Commons','url':info.get('descriptionurl') or info.get('url'),'author':author[:500],'license':license_name[:160],'license_url':license_url,'commons_title':title,'quality':metrics}
        except Exception as error:
            print(f'Skipping bad Commons file {title}: {error}', flush=True)
            continue
    raise RuntimeError(f'All raster Commons candidates failed quality/download checks for level {level:04d}')
def generate_one(level):
    theme_index=level_theme(level); theme=THEMES[theme_index]; seed=910000+level*7919; prompt=build_prompt(level,theme,seed)
    try:
        image,metadata=pollinations_image(prompt,seed)
    except Exception as error:
        print(f'Pollinations fallback for {level:04d}: {error}',flush=True)
        image,metadata=commons_image(theme_index,level)
    buffer=io.BytesIO(); image.save(buffer,format='WEBP',quality=QUALITY,method=4); data=buffer.getvalue(); digest=hashlib.sha256(data).hexdigest()
    with LOCK:
        if digest in USED_HASHES: raise RuntimeError(f'Duplicate SHA-256 at level {level:04d}')
        USED_HASHES.add(digest)
    name=f'{level:04d}.webp'; (OUT/name).write_bytes(data)
    metadata.update({'id':level,'themeId':theme_index+1,'themeName':theme['name'],'title':f'{theme["name"]} — artwork {level:04d}','file':name,'sha256':digest,'width':SIZE[0],'height':SIZE[1],'prompt':prompt,'seed':seed})
    return metadata

def main():
    import argparse
    parser=argparse.ArgumentParser(description='Generate a selected puzzle artwork range.')
    parser.add_argument('--start',type=int,default=1); parser.add_argument('--end',type=int,default=COUNT); args=parser.parse_args()
    if not (1<=args.start<=args.end<=COUNT): parser.error(f'--start/--end must satisfy 1 <= start <= end <= {COUNT}')
    OUT.mkdir(parents=True,exist_ok=True); manifest_path=OUT/'manifest.json'
    if manifest_path.exists():
        manifest=json.loads(manifest_path.read_text(encoding='utf-8')); levels=(manifest.get('levels') or [])
        levels=(levels+[None]*COUNT)[:COUNT]
        for item in levels:
            if item:
                if item.get('sha256'): USED_HASHES.add(item['sha256'])
                if item.get('commons_title'): USED_COMMONS.add(item['commons_title'])
    else: levels=[None]*COUNT
    prepare_theme_pools(); selected=range(args.start,args.end+1)
    with ThreadPoolExecutor(max_workers=WORKERS) as executor:
        futures={executor.submit(generate_one,level):level for level in selected}; completed=0
        for future in as_completed(futures):
            level=futures[future]; levels[level-1]=future.result(); completed+=1
            if completed%25==0 or completed==len(futures): print(f'Generated batch {args.start}-{args.end}: {completed}/{len(futures)}',flush=True)
    manifest={'version':10,'width':SIZE[0],'height':SIZE[1],'format':'webp','quality':QUALITY,'count':COUNT,'generation':'Batched Wikimedia Commons themed pools with short-timeout Pollinations fallback','themes':[{'id':i+1,'name':item['name'],'prompt':item['prompt']} for i,item in enumerate(THEMES)],'levels':levels}
    manifest_path.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(f'Complete batch {args.start}-{args.end}.',flush=True)

if __name__ == "__main__":
    main()
