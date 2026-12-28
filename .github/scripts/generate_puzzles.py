#!/usr/bin/env python3
"""Create 1,000 original, deterministic painterly puzzle artworks locally."""
from pathlib import Path
import json
import hashlib
import math
import random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "clean" / "Umny-Mozg" / "puzzles"
WIDTH, HEIGHT, SCALE, COUNT = 768, 1024, 2, 1000
W, H = WIDTH * SCALE, HEIGHT * SCALE
THEMES = [
    "Сказочные замки и башни", "Парусники и морские волны", "Космические галактики",
    "Подводные коралловые рифы", "Горные водопады и сосновые леса", "Ночные мегаполисы",
    "Зимняя сказка и северное сияние", "Цветущие сады и бабочки", "Готические витражи",
    "Драгоценные кристаллы", "Воздушные шары над долиной", "Тропические острова",
    "Маяки на скалах", "Лунные сады и фонтаны", "Радужные долины и облака",
]
PALETTES = [
    ((18, 30, 75), (244, 115, 69)), ((9, 48, 91), (255, 178, 103)),
    ((5, 8, 39), (110, 63, 163)), ((2, 48, 77), (25, 173, 165)),
    ((20, 57, 78), (236, 165, 100)), ((8, 20, 48), (241, 100, 91)),
    ((7, 37, 83), (91, 225, 203)), ((69, 37, 93), (255, 183, 142)),
    ((31, 24, 76), (255, 111, 153)), ((22, 38, 84), (115, 226, 238)),
    ((31, 67, 109), (255, 193, 124)), ((4, 80, 103), (255, 194, 111)),
    ((17, 38, 77), (247, 126, 86)), ((42, 33, 87), (255, 192, 119)),
    ((40, 67, 122), (255, 177, 123)),
]

def gradient(seed, top, bottom):
    rng = np.random.default_rng(seed)
    y = np.linspace(0, 1, H, dtype=np.float32)[:, None, None]
    x = np.linspace(0, 1, W, dtype=np.float32)[None, :, None]
    a, b = np.array(top, dtype=np.float32), np.array(bottom, dtype=np.float32)
    glow = np.exp(-(((x - rng.uniform(.25, .78)) / .48) ** 2 + ((y - .43) / .55) ** 2) * 2.2)
    base = a * (1 - y) + b * y
    base = base + glow * np.array([42, 32, 24], dtype=np.float32)
    noise = rng.normal(0, 2.6, (H, W, 1)).astype(np.float32)
    arr = np.clip(base + noise, 0, 255).astype(np.uint8)
    return Image.fromarray(arr, "RGB")

def glow(draw, x, y, radius, color, layers=8):
    for i in range(layers, 0, -1):
        r = radius * (i / layers)
        alpha = int(5 + 13 * (layers - i) / layers)
        c = tuple(min(255, int(v * (0.25 + .75 * (layers - i + 1) / layers))) for v in color)
        draw.ellipse((x-r, y-r, x+r, y+r), fill=c)

def cloud(draw, x, y, scale, color):
    for dx, dy, rx, ry in [(-.55,.08,.42,.24),(-.25,-.08,.40,.34),(.10,-.16,.48,.38),(.48,.02,.43,.28),(.72,.12,.30,.20)]:
        draw.ellipse((x+(dx-rx)*scale,y+(dy-ry)*scale,x+(dx+rx)*scale,y+(dy+ry)*scale),fill=color)

def stars(draw, rng, count=150):
    for _ in range(count):
        x, y = rng.randrange(W), rng.randrange(int(H*.68))
        r = rng.choice([1, 1, 2, 3, 4]) * SCALE
        c = rng.choice([(255,248,218),(195,225,255),(255,211,167),(255,255,255)])
        draw.ellipse((x-r,y-r,x+r,y+r),fill=c)
        if r >= 3*SCALE:
            draw.line((x-5*SCALE,y,x+5*SCALE,y),fill=c,width=SCALE)
            draw.line((x,y-5*SCALE,x,y+5*SCALE),fill=c,width=SCALE)

def hills(draw, rng, base_y, colors, count=4):
    for layer in range(count):
        points = []
        phase = rng.random() * 6
        amp = (70 + layer*22) * SCALE
        y0 = base_y + layer*42*SCALE
        for i in range(41):
            x = i * W / 40
            y = y0 + math.sin(i*.32+phase)*amp*.36 + math.sin(i*.79+phase)*amp*.12
            points.append((x,y))
        draw.polygon([(0,H)] + points + [(W,H)], fill=colors[layer % len(colors)])

def water(draw, rng, horizon, base):
    draw.rectangle((0,horizon,W,H),fill=base)
    for i in range(260):
        y = rng.randint(horizon+4*SCALE,H-4*SCALE)
        x = rng.randint(-80*SCALE,W)
        length = rng.randint(8,100)*SCALE
        shade = rng.choice([(255,205,142),(111,204,219),(36,103,143),(255,239,197)])
        alpha_color = tuple(int((v + base[k])*.5) for k,v in enumerate(shade))
        draw.line((x,y,x+length,y+rng.randint(-2,2)*SCALE),fill=alpha_color,width=rng.choice([1,2,3])*SCALE)

def tower(draw, x, y, width, height, stone, roof, rng):
    draw.rounded_rectangle((x-width//2,y-height,width//2+x,y),radius=10*SCALE,fill=stone,outline=(245,203,139),width=2*SCALE)
    draw.polygon([(x-width*.62,y-height+8*SCALE),(x,y-height-48*SCALE),(x+width*.62,y-height+8*SCALE)],fill=roof)
    for wy in range(int(y-height*.78),int(y-12*SCALE),max(25*SCALE,int(height*.24))):
        for wx in (x-width*.22,x+width*.22):
            draw.rounded_rectangle((wx-5*SCALE,wy-8*SCALE,wx+5*SCALE,wy+8*SCALE),radius=5*SCALE,fill=(255,218,132))
            glow(draw,wx,wy,13*SCALE,(255,170,75),4)

def flower(draw, x, y, r, color, center):
    for a in range(5):
        angle = a*math.tau/5
        px=x+math.cos(angle)*r*.55
        py=y+math.sin(angle)*r*.55
        draw.ellipse((px-r*.52,py-r*.52,px+r*.52,py+r*.52),fill=color)
    draw.ellipse((x-r*.22,y-r*.22,x+r*.22,y+r*.22),fill=center)

def paint(seed, theme_id):
    rng = random.Random(seed)
    top, bottom = PALETTES[theme_id-1]
    im = gradient(seed, top, bottom)
    d = ImageDraw.Draw(im, "RGB")
    # atmospheric light and painterly cloud banks
    sunx, suny = rng.randint(int(W*.25),int(W*.78)), rng.randint(int(H*.20),int(H*.49))
    glow(d,sunx,suny,rng.randint(100,190)*SCALE,(255,190,115),10)
    d.ellipse((sunx-36*SCALE,suny-36*SCALE,sunx+36*SCALE,suny+36*SCALE),fill=(255,232,185))
    for _ in range(16):
        cloud(d,rng.randint(-100*SCALE,W),rng.randint(80*SCALE,int(H*.62)),rng.randint(45,130)*SCALE,rng.choice([(113,137,177),(145,115,151),(207,147,133),(77,113,151)]))
    if theme_id in (2,3,6,7,9,10,14):
        stars(d,rng,190)
    if theme_id == 1:
        hills(d,rng,int(H*.70),[(28,56,85),(42,66,95),(67,75,102),(115,77,85)],3)
        water(d,rng,int(H*.80),(22,55,77))
        for i in range(5):
            x=rng.randint(100*SCALE,W-100*SCALE); y=rng.randint(int(H*.55),int(H*.78))
            tower(d,x,y,rng.randint(45,80)*SCALE,rng.randint(120,260)*SCALE,(128,91,75),(91,45,57),rng)
        d.line((W*.08,H*.76,W*.92,H*.76),fill=(231,190,139),width=7*SCALE)
        for i in range(13):
            x=int(W*.1+i*W*.067); d.line((x,H*.76,x+rng.randint(-40,40)*SCALE,H*.68),fill=(192,155,122),width=4*SCALE)
    elif theme_id == 2:
        water(d,rng,int(H*.46),(8,58,101))
        for i in range(9):
            y=int(H*.48+i*H*.055)
            d.line((0,y,W,y),fill=(24,95+i*5,132+i*4),width=2*SCALE)
        for x, y, scale, color in [(W*.48,H*.55,1.0,(245,239,218)),(W*.72,H*.64,.7,(187,55,69))]:
            d.polygon([(x,y),(x,y-230*SCALE*scale),(x+125*SCALE*scale,y-28*SCALE*scale)],fill=color)
            d.line((x,y-230*SCALE*scale,x,y+100*SCALE*scale),fill=(60,46,49),width=5*SCALE)
            d.polygon([(x-65*SCALE,y+5*SCALE),(x+85*SCALE,y+5*SCALE),(x+50*SCALE,y+70*SCALE),(x-35*SCALE,y+70*SCALE)],fill=(45,38,47))
        for _ in range(8):
            x=rng.randint(0,W); y=rng.randint(int(H*.18),int(H*.42))
            d.arc((x,y,x+35*SCALE,y+18*SCALE),180,350,fill=(244,245,232),width=3*SCALE)
    elif theme_id == 3:
        for _ in range(7):
            x=rng.randint(0,W); y=rng.randint(0,H)
            r=rng.randint(35,115)*SCALE
            col=rng.choice([(48,103,187),(119,72,177),(46,159,171),(205,93,144)])
            d.ellipse((x-r,y-r,x+r,y+r),fill=col,outline=(219,197,255),width=3*SCALE)
            d.arc((x-r*1.35,y-r*.25,x+r*1.35,y+r*.25),0,360,fill=(255,220,165),width=5*SCALE)
        for _ in range(260):
            x,y=rng.randrange(W),rng.randrange(H); r=rng.choice([1,2,3])*SCALE
            d.ellipse((x-r,y-r,x+r,y+r),fill=(255,255,235))
        for _ in range(8):
            x=rng.randrange(W); y=rng.randrange(H)
            d.line((x,y,x+rng.randint(-35,35)*SCALE,y+rng.randint(20,90)*SCALE),fill=(107,93,171),width=3*SCALE)
    elif theme_id == 4:
        d.rectangle((0,H*.67,W,H),fill=(5,57,72))
        for i in range(12):
            x=rng.randint(0,W); y=rng.randint(int(H*.55),H)
            col=rng.choice([(245,105,117),(255,180,83),(70,210,174),(126,128,235)])
            d.ellipse((x-42*SCALE,y-22*SCALE,x+42*SCALE,y+22*SCALE),fill=col)
            for k in range(5):
                d.line((x+k*8*SCALE,y+18*SCALE,x+(k-2)*12*SCALE,y+65*SCALE),fill=(83,196,166),width=3*SCALE)
        for _ in range(35):
            x=rng.randint(0,W); y=rng.randint(0,int(H*.7))
            d.ellipse((x-9*SCALE,y-18*SCALE,x+9*SCALE,y+18*SCALE),outline=(170,232,246),width=3*SCALE)
            d.line((x,y+18*SCALE,x-15*SCALE,y+58*SCALE),fill=(166,226,239),width=2*SCALE)
        for i in range(12):
            x=int(i*W/11)
            d.line((x,0,x+rng.randint(-80,80)*SCALE,H*.72),fill=(139,225,240),width=2*SCALE)
    elif theme_id == 5:
        hills(d,rng,int(H*.62),[(20,66,76),(32,91,93),(49,111,102),(86,119,99)],4)
        d.rectangle((0,H*.74,W,H),fill=(25,82,74))
        for i in range(5):
            x=rng.randint(0,W); y=rng.randint(int(H*.40),int(H*.76))
            d.line((x,y,x,y+240*SCALE),fill=(220,239,244),width=rng.randint(18,34)*SCALE)
            for k in range(12):
                yy=y+k*25*SCALE
                d.line((x,yy,x+rng.randint(-24,24)*SCALE,yy+22*SCALE),fill=(180,227,235),width=5*SCALE)
        for _ in range(75):
            x=rng.randint(0,W); y=rng.randint(int(H*.73),H)
            flower(d,x,y,rng.randint(4,10)*SCALE,rng.choice([(250,114,144),(255,198,84),(186,151,240)]),(255,232,179))
        d.arc((W*.25,H*.45,W*.75,H*.84),190,345,fill=(255,223,150),width=8*SCALE)
    elif theme_id == 6:
        d.rectangle((0,H*.68,W,H),fill=(8,33,56))
        for i in range(28):
            x=int(i*W/28); bw=rng.randint(28,78)*SCALE; bh=rng.randint(180,560)*SCALE
            d.rectangle((x,H*.68-bh,x+bw,H*.68),fill=rng.choice([(17,39,69),(27,48,75),(35,52,76)]),outline=(83,105,130),width=2*SCALE)
            for wx in range(x+8*SCALE,x+bw-5*SCALE,14*SCALE):
                for wy in range(int(H*.68-bh+15*SCALE),int(H*.68-8*SCALE),24*SCALE):
                    if rng.random()<.66:
                        d.rectangle((wx,wy,wx+5*SCALE,wy+9*SCALE),fill=rng.choice([(255,190,95),(111,207,239),(255,224,157)]))
        water(d,rng,int(H*.78),(8,42,68))
        d.arc((W*.08,H*.62,W*.92,H*.94),190,350,fill=(196,160,119),width=9*SCALE)
    elif theme_id == 7:
        hills(d,rng,int(H*.72),[(30,66,107),(39,93,133),(65,124,153),(105,151,162)],3)
        for i in range(5):
            x=int(i*W/4); y=rng.randint(int(H*.48),int(H*.74))
            d.polygon([(x-75*SCALE,y),(x,y-190*SCALE),(x+75*SCALE,y)],fill=(27,70,94))
            d.polygon([(x-42*SCALE,y-90*SCALE),(x,y-190*SCALE),(x+42*SCALE,y-90*SCALE)],fill=(220,237,244))
        d.rounded_rectangle((W*.57,H*.62,W*.85,H*.84),radius=20*SCALE,fill=(96,57,47),outline=(226,185,128),width=5*SCALE)
        for x in (W*.62,W*.76):
            d.rectangle((x,H*.68,x+25*SCALE,H*.75),fill=(255,204,110))
        for i in range(9):
            pts=[]
            for j in range(80):
                x=j*W/79; y=(H*.20+i*25*SCALE)+math.sin(j*.11+i)*25*SCALE
                pts.append((x,y))
            d.line(pts,fill=rng.choice([(65,237,196),(88,154,255),(175,104,235)]),width=12*SCALE)
            d.line(pts,fill=(177,255,220),width=3*SCALE)
    elif theme_id == 8:
        hills(d,rng,int(H*.78),[(45,73,91),(63,100,99),(79,111,91)],3)
        for _ in range(180):
            x=rng.randrange(W); y=rng.randint(int(H*.52),H)
            flower(d,x,y,rng.randint(5,15)*SCALE,rng.choice([(255,114,164),(255,204,119),(181,144,240),(255,235,215)]),(255,224,130))
        for _ in range(28):
            x=rng.randint(0,W); y=rng.randint(0,H)
            d.ellipse((x-18*SCALE,y-12*SCALE,x+18*SCALE,y+12*SCALE),fill=rng.choice([(245,117,174),(255,205,112),(120,205,223)]))
            d.line((x,y-10*SCALE,x,y+10*SCALE),fill=(68,52,70),width=2*SCALE)
        for _ in range(18):
            x=rng.randint(0,W); y=rng.randint(int(H*.25),int(H*.68))
            d.line((x,y,x+rng.randint(-80,80)*SCALE,y+120*SCALE),fill=(42,103,73),width=5*SCALE)
    elif theme_id == 9:
        cx,cy=W*.5,H*.48
        for i in range(12):
            r=(i+1)*62*SCALE
            d.arc((cx-r,cy-r,cx+r,cy+r),rng.randint(0,90),rng.randint(190,360),fill=rng.choice([(255,113,157),(106,209,246),(255,212,121),(165,134,242)]),width=8*SCALE)
        for x in range(0,W,170*SCALE):
            d.line((x,0,x,H),fill=(126,95,170),width=3*SCALE)
        for y in range(0,H,170*SCALE):
            d.line((0,y,W,y),fill=(126,95,170),width=3*SCALE)
        for _ in range(20):
            x,y=rng.randrange(W),rng.randrange(H)
            d.ellipse((x-22*SCALE,y-22*SCALE,x+22*SCALE,y+22*SCALE),fill=(255,216,156))
    elif theme_id == 10:
        for _ in range(18):
            x=rng.randint(0,W); y=rng.randint(int(H*.25),int(H*.86))
            r=rng.randint(45,125)*SCALE
            col=rng.choice([(77,212,231),(173,129,245),(255,186,103),(107,224,174)])
            d.polygon([(x,y-r),(x+r*.65,y-r*.1),(x+r*.25,y+r),(x-r*.65,y+r*.45),(x-r*.7,y-r*.2)],fill=col,outline=(222,246,255))
            d.line((x,y-r,x,y+r),fill=(245,251,255),width=3*SCALE)
            d.line((x-r*.65,y+r*.45,x+r*.65,y-r*.1),fill=(245,251,255),width=2*SCALE)
    elif theme_id == 11:
        hills(d,rng,int(H*.72),[(32,67,103),(52,102,125),(88,130,143)],3)
        for _ in range(14):
            x=rng.randint(0,W); y=rng.randint(int(H*.18),int(H*.65)); r=rng.randint(28,58)*SCALE
            d.ellipse((x-r*.7,y-r,x+r*.7,y+r),fill=rng.choice([(227,86,87),(241,159,73),(106,179,220),(190,116,194)]),outline=(255,231,189),width=3*SCALE)
            d.line((x,y+r,x,y+r+100*SCALE),fill=(235,220,188),width=2*SCALE)
        water(d,rng,int(H*.84),(27,72,102))
    elif theme_id == 12:
        water(d,rng,int(H*.62),(4,94,112))
        for i in range(4):
            x=rng.randint(0,W); y=rng.randint(int(H*.58),int(H*.86)); r=rng.randint(120,230)*SCALE
            d.ellipse((x-r,y-r*.35,x+r,y+r*.35),fill=(22,133,117),outline=(95,202,157),width=5*SCALE)
            for k in range(5):
                d.line((x-r*.7+k*30*SCALE,y,x-r*.4+k*40*SCALE,y-r*.3),fill=(49,170,130),width=5*SCALE)
        for _ in range(12):
            x=rng.randint(0,W); y=rng.randint(int(H*.2),int(H*.6))
            d.ellipse((x-14*SCALE,y-8*SCALE,x+14*SCALE,y+8*SCALE),fill=(255,222,141))
    elif theme_id == 13:
        hills(d,rng,int(H*.68),[(30,56,82),(47,75,95),(77,92,102)],3)
        x,y=int(W*.73),int(H*.52)
        d.ellipse((x-80*SCALE,y-80*SCALE,x+80*SCALE,y+80*SCALE),fill=(227,227,210),outline=(255,211,143),width=8*SCALE)
        d.rectangle((x-55*SCALE,y,x+55*SCALE,H*.85),fill=(235,225,193),outline=(77,66,70),width=5*SCALE)
        d.polygon([(x-68*SCALE,y),(x,y-85*SCALE),(x+68*SCALE,y)],fill=(188,55,68))
        for k in range(5):
            d.line((x-48*SCALE,y+30*SCALE+k*25*SCALE,x+48*SCALE,y+30*SCALE+k*25*SCALE),fill=(255,183,95),width=5*SCALE)
        water(d,rng,int(H*.84),(15,52,78))
    elif theme_id == 14:
        hills(d,rng,int(H*.75),[(47,55,95),(68,70,113),(103,80,121)],3)
        for _ in range(8):
            x=rng.randint(0,W); y=rng.randint(int(H*.35),int(H*.82))
            d.ellipse((x-80*SCALE,y-80*SCALE,x+80*SCALE,y+80*SCALE),fill=(33,91,78),outline=(111,175,123),width=4*SCALE)
            d.arc((x-65*SCALE,y-65*SCALE,x+65*SCALE,y+65*SCALE),0,320,fill=(170,225,160),width=4*SCALE)
        d.rectangle((W*.42,H*.78,W*.58,H*.93),fill=(109,67,52),outline=(232,191,132),width=5*SCALE)
        for _ in range(35):
            x=rng.randint(0,W); y=rng.randint(int(H*.60),H)
            flower(d,x,y,rng.randint(5,12)*SCALE,(255,147,177),(255,221,135))
    else:
        hills(d,rng,int(H*.70),[(31,73,108),(51,101,132),(91,133,151)],3)
        for _ in range(24):
            x=rng.randint(0,W); y=rng.randint(int(H*.20),int(H*.75)); r=rng.randint(28,75)*SCALE
            cloud(d,x,y,r,rng.choice([(235,185,165),(207,196,205),(163,195,211)]))
        water(d,rng,int(H*.84),(20,69,101))
    # Foreground grasses, sparkling highlights and soft atmospheric finish
    for _ in range(180):
        x=rng.randint(0,W); y=rng.randint(int(H*.72),H)
        c=rng.choice([(255,218,160),(126,201,178),(232,169,130),(151,185,207)])
        d.line((x,y,x+rng.randint(-12,12)*SCALE,y-rng.randint(8,35)*SCALE),fill=c,width=rng.choice([1,2,3])*SCALE)
    im = im.filter(ImageFilter.GaussianBlur(radius=1.15*SCALE))
    im = ImageEnhance.Color(im).enhance(1.18)
    im = ImageEnhance.Contrast(im).enhance(1.08)
    return im.resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS)

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("*.webp"):
        old.unlink()
    levels = []
    seen_artworks = set()
    for number in range(1, COUNT + 1):
        theme_id = (number - 1) % len(THEMES) + 1
        image = paint(0x1A2B3C + number * 7919, theme_id)
        digest = hashlib.sha256(image.tobytes()).digest()
        if digest in seen_artworks:
            raise RuntimeError(f"Duplicate generated artwork at level {number}")
        seen_artworks.add(digest)
        filename = f"{number:04d}.webp"
        image.save(OUT / filename, "WEBP", quality=80, method=4)
        levels.append({
            "id": number, "themeId": theme_id, "themeName": THEMES[theme_id - 1],
            "title": f"{THEMES[theme_id - 1]} — картина {number:04d}",
            "file": filename, "credit": {"source": "Original procedural artwork", "generator": "Pillow + NumPy"}
        })
        if number % 25 == 0:
            print(f"Rendered {number}/{COUNT}", flush=True)
    manifest = {
        "version": 4, "width": WIDTH, "height": HEIGHT, "format": "webp",
        "supersampling": SCALE, "count": COUNT,
        "themes": [{"id": i + 1, "name": name} for i, name in enumerate(THEMES)],
        "levels": levels,
    }
    (OUT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Complete: {len(levels)} original {WIDTH}x{HEIGHT} WebP paintings.", flush=True)

if __name__ == "__main__":
    main()
