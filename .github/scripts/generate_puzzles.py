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
    req = Request(url, headers={"User-Agent": UA, "Api-User-Agent": UA, "Accept": "application/json"})
    for attempt in range(2):
        try:
            with urlopen(req, timeout=40) as response:
                if response.status != 200:
                    raise RuntimeError(f"HTTP {response.status}: {url}")
                return json.loads(response.read().decode("utf-8"))
        except Exception as exc:
            code = getattr(exc, "code", None)
            if code != 429 or attempt == 1:
                raise
            headers = getattr(exc, "headers", {}) or {}
            try:
                delay = int(headers.get("Retry-After", "15"))
            except (TypeError, ValueError):
                delay = 15
            delay = max(12, min(delay, 60)) + attempt * 5
            print(f"Wikimedia rate limit; retrying in {delay}s", flush=True)
            time.sleep(delay)
    raise RuntimeError("Wikimedia API retry limit exceeded")
def is_open_license(meta):
    short = str(meta.get("LicenseShortName", {}).get("value", "")).lower()
    terms = str(meta.get("UsageTerms", {}).get("value", "")).lower()
    url = str(meta.get("LicenseUrl", {}).get("value", "")).lower()
    text = " ".join((short, terms, url))
    return any(token in text for token in LICENSES)
LAST_COMMONS_CALL = 0
def commons_pool(query, limit=18):
    global LAST_COMMONS_CALL
    wait = 2.4 - (time.monotonic() - LAST_COMMONS_CALL)
    if wait > 0:
        time.sleep(wait)
    params = {
        "action": "query", "format": "json", "generator": "search",
        "gsrsearch": "filetype:bitmap " + query, "gsrnamespace": 6,
        "gsrlimit": limit, "prop": "imageinfo", "iiprop": "url|size|extmetadata",
        "iiurlwidth": 1200,
    }
    try:
        data = request_json("https://commons.wikimedia.org/w/api.php?" + urlencode(params))
        LAST_COMMONS_CALL = time.monotonic()
    except Exception as exc:
        LAST_COMMONS_CALL = time.monotonic()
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
        d.polygon([(0,455),(170,175),(300,455),(445,145),(650,455),(768,270),(768,768),(0,768)], fill=(210,220,210,255))
        d.polygon([(0,520),(165,430),(320,500),(500,420),(768,505),(768,768),(0,768)], fill=(32,91,82,255))
        d.polygon([(0,565),(180,520),(380,575),(600,515),(768,560),(768,768),(0,768)], fill=(24,111,143,255))
        for x in range(45,750,72):
            y=rng.randrange(445,545)
            d.polygon([(x,y-85),(x-32,y+5),(x+32,y+5)],fill=(18,68,51,255))
        if theme_id == 5:
            d.rectangle((505,360,630,485),fill=(202,180,132,255))
            d.polygon([(485,360),(565,278),(650,360)],fill=(100,54,45,255))
            d.rectangle((550,405,582,485),fill=(76,48,36,255))
        if theme_id == 10:
            for x in range(80,700,110):
                d.arc((x-120,40,x+120,350),180,345,fill=(75,245,206,190),width=17)
                d.arc((x-100,55,x+100,330),180,345,fill=(120,175,255,170),width=8)
    elif theme_id == 1:
        for i in range(260):
            x,y=rng.randrange(SIZE),rng.randrange(SIZE)
            r=rng.choice((1,2,3,4))
            d.ellipse((x-r,y-r,x+r,y+r),fill=(255,246,214,rng.randrange(100,255)))
        d.ellipse((80,170,340,430),fill=(225,170,125,255),outline=(255,236,205,255),width=5)
        d.ellipse((410,310,710,610),fill=(90,145,185,255),outline=(220,235,255,255),width=5)
        d.arc((350,285,760,640),190,350,fill=(255,218,135,255),width=17)
        d.arc((40,140,380,460),195,340,fill=(150,215,255,230),width=10)
        d.ellipse((525,405,585,465),fill=(80,185,120,255))
    elif theme_id == 2:
        # Recognizable wildlife portrait: tiger, cat and dog forms with layered fur and eyes.
        d.rectangle((0,560,SIZE,SIZE),fill=(37,82,48,255))
        for x in range(30,760,70):
            d.polygon([(x,610),(x-25,440),(x+10,490),(x+30,385),(x+42,600)],fill=(19,70,42,255))
        d.ellipse((155,220,620,615),fill=(213,139,57,255),outline=(255,221,157,255),width=8)
        d.ellipse((210,135,565,480),fill=(231,164,85,255),outline=(255,224,175,255),width=8)
        d.polygon([(235,205),(190,95),(325,160)],fill=(174,91,54,255))
        d.polygon([(445,160),(580,95),(535,220)],fill=(174,91,54,255))
        d.ellipse((255,260,315,320),fill=(255,245,205,255));d.ellipse((445,260,505,320),fill=(255,245,205,255))
        d.ellipse((278,280,300,310),fill=(20,28,22,255));d.ellipse((468,280,490,310),fill=(20,28,22,255))
        d.polygon([(360,340),(330,365),(390,365)],fill=(70,36,32,255))
        d.arc((300,350,420,430),0,180,fill=(60,34,30,255),width=7)
        for x in (245,300,465,520):
            d.line((x,180,x-28,310),fill=(45,37,29,245),width=17)
            d.line((x+30,170,x+8,300),fill=(45,37,29,245),width=12)
        for i in range(45):
            x=rng.randrange(170,600);y=rng.randrange(350,620)
            d.arc((x,y,x+35,y+24),180,330,fill=(255,221,164,140),width=3)
    elif theme_id == 3:
        # Castle towers, flags, windows, stonework and a garden foreground.
        d.rectangle((0,590,SIZE,SIZE),fill=(39,92,55,255))
        d.rectangle((85,300,680,620),fill=(177,157,130,255),outline=(255,225,174,255),width=8)
        for x,w,h in ((95,125,270),(265,135,390),(455,125,315),(590,90,235)):
            d.rectangle((x,540-h,x+w,620),fill=(196,174,143,255),outline=(255,225,174,255),width=7)
            d.polygon([(x-15,540-h),(x+w/2,470-h),(x+w+15,540-h)],fill=(93,48,49,255))
            d.rectangle((x+w/2-15,540-h+55,x+w/2+15,540-h+115),fill=(28,45,70,255))
            d.line((x+w/2,540-h-5,x+w/2,540-h-90),fill=(244,225,181,255),width=5)
            d.polygon([(x+w/2,540-h-88),(x+w/2+62,540-h-67),(x+w/2,540-h-42)],fill=(191,54,48,255))
        d.rectangle((320,440,450,620),fill=(80,48,42,255))
        d.arc((320,390,450,500),180,360,fill=(255,224,174,255),width=12)
        for x in range(115,680,55):
            d.rectangle((x,350+(x%3)*20,x+16,395+(x%3)*20),fill=(255,216,139,255))
    elif theme_id == 4:
        # Dolphins, coral fans, fish and underwater light rays.
        d.polygon([(0,600),(120,520),(250,585),(390,515),(540,585),(680,510),(768,550),(768,768),(0,768)],fill=(8,70,110,255))
        for x in (90,650):
            d.polygon([(x,650),(x-40,490),(x-10,530),(x+20,440),(x+35,650)],fill=(232,104,104,255))
            d.polygon([(x+20,650),(x+65,520),(x+45,565),(x+90,480),(x+80,650)],fill=(242,165,102,255))
        d.ellipse((180,230,570,430),fill=(126,202,220,255),outline=(225,248,255,255),width=8)
        d.polygon([(500,300),(650,220),(610,350)],fill=(126,202,220,255))
        d.polygon([(320,250),(390,160),(430,270)],fill=(126,202,220,255))
        d.ellipse((470,280,490,300),fill=(12,35,55,255))
        d.arc((250,300,530,430),10,150,fill=(255,255,255,190),width=8)
        for i in range(22):
            x=rng.randrange(30,730);y=rng.randrange(70,680);r=rng.randrange(3,10)
            d.ellipse((x-r,y-r,x+r,y+r),outline=(190,240,255,130),width=2)
    elif theme_id == 6:
        # Sports car body, glass, wheels, highlights and road.
        d.rectangle((0,540,SIZE,SIZE),fill=(26,35,48,255))
        d.line((0,670,SIZE,670),fill=(246,221,160,255),width=7)
        d.ellipse((150,470,310,635),fill=(12,16,24,255),outline=(205,218,225,255),width=12)
        d.ellipse((183,503,277,597),fill=(104,129,145,255),outline=(245,224,176,255),width=7)
        d.ellipse((515,470,675,635),fill=(12,16,24,255),outline=(205,218,225,255),width=12)
        d.ellipse((548,503,642,597),fill=(104,129,145,255),outline=(245,224,176,255),width=7)
        d.polygon([(65,495),(145,390),(265,325),(490,340),(590,405),(710,450),(735,520),(685,565),(105,565)],fill=(206,44,52,255),outline=(255,220,166,255))
        d.polygon([(235,395),(300,350),(470,358),(545,420)],fill=(38,84,119,255),outline=(230,245,255,255))
        d.line((100,485,690,485),fill=(255,244,215,255),width=8)
        d.ellipse((665,455,715,485),fill=(255,242,196,255))
        d.ellipse((75,460,120,492),fill=(255,242,196,255))
    elif theme_id == 7:
        # Fantasy dragon above a mountain fortress.
        d.rectangle((0,570,SIZE,SIZE),fill=(43,42,70,255))
        d.polygon([(0,570),(170,360),(300,550),(480,300),(768,580),(768,768),(0,768)],fill=(63,65,100,255))
        d.ellipse((260,180,540,390),fill=(47,118,92,255),outline=(230,195,139,255),width=8)
        d.polygon([(315,230),(210,75),(370,200)],fill=(47,118,92,255),outline=(230,195,139,255))
        d.polygon([(470,225),(620,90),(550,275)],fill=(47,118,92,255),outline=(230,195,139,255))
        d.polygon([(320,285),(115,150),(215,350),(360,360)],fill=(39,93,81,255),outline=(230,195,139,255))
        d.polygon([(470,285),(680,155),(565,365),(420,360)],fill=(39,93,81,255),outline=(230,195,139,255))
        d.ellipse((350,260,370,280),fill=(255,220,130,255))
        d.ellipse((440,260,460,280),fill=(255,220,130,255))
        d.polygon([(380,345),(420,345),(400,395)],fill=(255,145,70,255))
        d.rectangle((65,460,180,620),fill=(92,63,79,255))
        d.polygon([(50,460),(120,365),(195,460)],fill=(51,43,73,255))
    elif theme_id == 8:
        # Garden flower heads, petals, leaves and stems.
        d.rectangle((0,575,SIZE,SIZE),fill=(43,103,54,255))
        for i in range(18):
            x=35+i*41;y=rng.randrange(210,500);r=rng.randrange(22,42)
            d.line((x,y+20,x+rng.randrange(-35,35),700),fill=(63,145,76,255),width=8)
            d.ellipse((x-70,y-18,x-10,y+20),fill=(56,143,76,255))
            d.ellipse((x+8,y+5,x+65,y+42),fill=(56,143,76,255))
            color=rng.choice(((232,91,130,255),(248,190,75,255),(180,135,220,255),(246,235,215,255)))
            for k in range(8):
                import math
                px=x+math.cos(k*math.pi/4)*r*.85;py=y+math.sin(k*math.pi/4)*r*.85
                d.ellipse((px-r*.55,py-r*.75,px+r*.55,py+r*.75),fill=color,outline=(255,245,220,220),width=2)
            d.ellipse((x-r*.45,y-r*.45,x+r*.45,y+r*.45),fill=(255,204,82,255),outline=(255,245,205,255),width=3)
    elif theme_id == 9:
        d.rectangle((0,440,SIZE,SIZE),fill=(9,20,45,255))
        for x in range(0,SIZE,54):
            h=rng.randrange(130,370)
            d.rectangle((x,440-h,x+42,SIZE),fill=(32,53,83,255))
            for y in range(450-h,740,27):
                d.rectangle((x+9,y,x+18,y+13),fill=(255,207,125,230))
        d.ellipse((300,90,455,245),fill=(255,190,125,240))
    elif theme_id == 11:
        d.rectangle((0,520,SIZE,SIZE),fill=(10,65,95,255))
        d.polygon([(105,525),(660,525),(600,590),(165,590)],fill=(91,53,38,255))
        d.line((385,135,385,520),fill=(242,222,184,255),width=9)
        d.polygon([(370,155),(185,465),(370,465)],fill=(255,241,205,255))
        d.polygon([(400,220),(570,465),(400,465)],fill=(214,143,92,255))
        d.line((385,135,385,515),fill=(255,244,210,255),width=4)
        for y in range(585,760,28):
            d.arc((0,y,768,y+38),0,180,fill=(145,220,230,160),width=4)
    elif theme_id == 12:
        d.ellipse((80,80,688,688),fill=(28,35,70,255),outline=(255,218,145,255),width=14)
        colors=((226,86,88,235),(66,153,190,235),(247,196,93,235),(90,157,116,235))
        for i in range(16):
            import math
            angle=i*math.pi/8
            x=384+230*math.cos(angle);y=384+230*math.sin(angle)
            d.polygon([(384,384),(x,y),(384+230*math.cos(angle+.32),384+230*math.sin(angle+.32))],fill=colors[i%4],outline=(255,240,195,255))
        d.ellipse((300,300,468,468),fill=(255,218,135,255),outline=(255,248,220,255),width=7)
    elif theme_id == 13:
        # Tabletop with fruit bowl, grapes, apples and a flower vase.
        d.rectangle((0,520,SIZE,SIZE),fill=(103,62,47,255))
        d.rectangle((45,565,720,590),fill=(193,139,90,255))
        d.ellipse((135,370,515,625),fill=(38,49,59,255),outline=(235,204,151,255),width=9)
        for x,y,r,col in ((230,390,65,(205,52,48,255)),(340,355,72,(237,169,57,255)),(420,425,66,(100,159,74,255)),(290,470,52,(130,72,148,255))):
            d.ellipse((x-r,y-r,x+r,y+r),fill=col,outline=(255,235,190,255),width=5)
            d.ellipse((x-r*.45,y-r*.55,x-r*.05,y-r*.15),fill=(255,255,225,110))
        d.polygon([(570,440),(650,440),(630,650),(590,650)],fill=(106,157,174,220),outline=(245,231,195,255))
        for x,y in ((600,330),(650,280),(555,270)):
            d.line((610,450,x,y+35),fill=(70,142,80,255),width=6)
            d.ellipse((x-36,y-35,x+36,y+35),fill=(225,93,137,255),outline=(255,228,203,255),width=4)
    elif theme_id == 14:
        # Large colorful bird with wings, beak, eye and branch.
        d.line((40,610,720,420),fill=(111,76,45,255),width=28)
        d.ellipse((205,240,570,530),fill=(42,146,153,255),outline=(239,223,174,255),width=7)
        d.polygon([(300,300),(90,170),(220,390),(390,445)],fill=(34,105,143,255),outline=(239,223,174,255))
        d.ellipse((445,185,605,355),fill=(239,179,93,255),outline=(255,237,196,255),width=6)
        d.polygon([(590,255),(715,295),(590,325)],fill=(240,126,60,255))
        d.ellipse((535,235,555,255),fill=(18,25,34,255))
        for x in (90,660):
            d.ellipse((x-28,390,x+28,446),fill=(235,104,113,255))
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
        pool = commons_pool(query, 45)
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
