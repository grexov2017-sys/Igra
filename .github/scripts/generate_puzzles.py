#!/usr/bin/env python3
"""Generate original, deterministic, locally-rendered puzzle artwork."""
from pathlib import Path
import hashlib
import json
import math
import random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "clean" / "Umny-Mozg" / "puzzles"
SIZE = (768, 1024)
SCALE = 2
W, H = SIZE[0] * SCALE, SIZE[1] * SCALE
BATCH = 100
THEMES = [
    "Замки и дворцы на закате", "Парусники и маяки на море",
    "Космос и галактики", "Подводный мир", "Горные водопады и озёра",
    "Ночной мегаполис", "Зимняя сказка и северное сияние",
    "Цветущие сады и бабочки", "Воздушные шары над каньоном и долиной",
    "Готические цветные витражи и мозаика"
]
PALETTES = [
    ((35, 38, 91), (255, 139, 67), (250, 208, 122)),
    ((8, 39, 78), (20, 145, 180), (255, 224, 167)),
    ((8, 8, 42), (105, 46, 159), (255, 167, 102)),
    ((0, 53, 91), (0, 160, 174), (255, 212, 119)),
    ((25, 63, 94), (73, 158, 177), (240, 240, 222)),
    ((8, 15, 47), (33, 72, 126), (255, 183, 91)),
    ((10, 32, 74), (31, 114, 139), (180, 236, 255)),
    ((41, 75, 74), (226, 105, 113), (255, 224, 153)),
    ((43, 76, 115), (244, 157, 89), (255, 224, 161)),
    ((30, 15, 64), (125, 53, 148), (255, 207, 112))
]

def gradient(seed, top, bottom):
    rng = np.random.default_rng(seed)
    y = np.linspace(0, 1, H, dtype=np.float32)[:, None, None]
    a, b = np.array(top, dtype=np.float32), np.array(bottom, dtype=np.float32)
    arr = a[None, None, :] * (1-y) + b[None, None, :] * y
    arr = np.broadcast_to(arr, (H, W, 3)).copy()
    coarse = rng.normal(0, 1.8, (64, 48, 1)).astype(np.float32)
    noise = np.asarray(Image.fromarray(np.uint8(np.clip(coarse[:,:,0]*24+128,0,255))).resize((W,H), Image.Resampling.BICUBIC), dtype=np.float32)
    arr += ((noise-128)*0.12)[:,:,None]
    return Image.fromarray(np.uint8(np.clip(arr, 0, 255)), "RGB")

def glow(draw, x, y, r, color):
    for k in range(7, 0, -1):
        rr = r * k / 4
        alpha = int(10 + 5*(7-k))
        draw.ellipse((x-rr,y-rr,x+rr,y+rr), fill=(*color, alpha))

def tree(draw, x, y, scale, color):
    draw.rectangle((x-5*scale,y-10*scale,x+5*scale,y+24*scale), fill=(65,43,35))
    for j in range(4):
        yy=y-j*19*scale
        draw.polygon([(x,yy-48*scale),(x-28*scale,yy+8*scale),(x+28*scale,yy+8*scale)], fill=color)

def scene(seed, theme):
    rng = random.Random(seed)
    top, bottom, light = PALETTES[theme]
    im = gradient(seed, top, bottom).convert("RGBA")
    d = ImageDraw.Draw(im, "RGBA")
    # atmospheric light, stars and finely layered clouds
    cx = rng.randint(int(W*.25), int(W*.78)); cy = rng.randint(int(H*.18), int(H*.48))
    glow(d, cx, cy, rng.randint(55,105), light)
    d.ellipse((cx-38,cy-38,cx+38,cy+38), fill=(*light,235))
    for _ in range(170):
        x,y=rng.randrange(W),rng.randrange(int(H*.72))
        r=rng.choice([1,1,2,3])*SCALE
        d.ellipse((x-r,y-r,x+r,y+r),fill=(255,255,235,rng.randint(80,220)))
    for layer in range(5):
        y=int(H*(.12+layer*.085))
        pts=[(0,y+rng.randint(-22,22))]
        for x in range(0,W+1,90*SCALE): pts.append((x,y+rng.randint(-30,30)))
        pts += [(W,H*.68),(0,H*.68)]
        d.polygon(pts, fill=(255,255,255,rng.randint(5,17)))
    # theme-specific silhouettes, highlights and dense scene details
    if theme == 0:
        d.polygon([(0,H*.67),(W*.18,H*.43),(W*.34,H*.65),(W*.54,H*.37),(W*.76,H*.66),(W,H*.48),(W,H),(0,H)],fill=(23,34,58,255))
        for bx,by,bw,bh in [(W*.12,H*.48,180,210),(W*.39,H*.39,230,290),(W*.72,H*.5,190,220)]:
            x,y=int(bx),int(by); d.rectangle((x,y,x+bw,y+bh),fill=(73,53,70,255),outline=(240,187,115,255),width=5)
            d.polygon([(x-20,y),(x+bw//2,y-bh*.34),(x+bw+20,y)],fill=(46,35,62,255),outline=(245,190,124,255))
            for wx in range(x+18,x+bw-10,32):
                for wy in range(y+30,y+bh-12,42): d.rectangle((wx,wy,wx+12,wy+20),fill=(255,205,105,230))
            d.line((x+bw*.5,y-bh*.34,x+bw*.5,y-bh*.5),fill=(255,220,170,255),width=5)
        d.polygon([(0,H*.83),(W*.3,H*.76),(W*.6,H*.85),(W,H*.77),(W,H),(0,H)],fill=(20,57,79,235))
        for i in range(45):
            x=rng.randrange(W); y=rng.randint(int(H*.84),H)
            d.line((x,y,x+rng.randint(-35,35),y+rng.randint(2,9)),fill=(255,190,115,90),width=3)
    elif theme == 1:
        d.polygon([(0,H*.72),(W,H*.68),(W,H),(0,H)],fill=(5,58,98,240))
        for i in range(28):
            y=rng.randint(int(H*.72),H); x=rng.randrange(W)
            d.arc((x,y,x+130*SCALE,y+24*SCALE),180,350,fill=(180,236,255,100),width=3*SCALE)
        for sx,sy,sz in [(W*.33,H*.48,1),(W*.68,H*.57,.72)]:
            x,y=int(sx),int(sy); d.line((x,y,x,y-240*SCALE),fill=(45,35,35,255),width=5*SCALE)
            d.polygon([(x,y-220*SCALE),(x-115*SCALE,y-55*SCALE),(x-8*SCALE,y-35*SCALE)],fill=(255,235,207,245),outline=(75,64,69,255))
            d.polygon([(x+7*SCALE,y-200*SCALE),(x+105*SCALE,y-50*SCALE),(x+8*SCALE,y-38*SCALE)],fill=(238,213,181,245),outline=(75,64,69,255))
        d.rectangle((W*.82,H*.36,W*.88,H*.71),fill=(230,225,199,255)); d.polygon([(W*.8,H*.36),(W*.91,H*.36),(W*.855,H*.29)],fill=(70,58,65,255))
        glow(d,int(W*.855),int(H*.36),75*SCALE,(255,239,173)); d.polygon([(W*.85,H*.39),(W*.5,H*.77),(W,H*.78)],fill=(255,226,151,35))
        for i in range(8):
            x=rng.randint(0,W); y=rng.randint(0,int(H*.5)); d.polygon([(x,y),(x+28*SCALE,y+8*SCALE),(x+48*SCALE,y),(x+28*SCALE,y+12*SCALE)],fill=(245,247,255,190))
    elif theme == 2:
        for i in range(3):
            px=rng.randint(90*SCALE,W-90*SCALE); py=rng.randint(100*SCALE,int(H*.65)); rad=rng.randint(45,105)*SCALE
            d.ellipse((px-rad,py-rad,px+rad,py+rad),fill=(rng.randint(65,145),rng.randint(45,120),rng.randint(130,210),255),outline=(255,218,170,200),width=4*SCALE)
            for _ in range(28):
                xx=rng.randint(px-rad,px+rad); yy=rng.randint(py-rad,py+rad)
                if (xx-px)**2+(yy-py)**2<rad**2: d.ellipse((xx,yy,xx+9*SCALE,yy+6*SCALE),fill=(25,20,65,90))
            if i==0: d.ellipse((px-rad*1.7,py-rad*.35,px+rad*1.7,py+rad*.35),outline=(239,201,133,230),width=7*SCALE)
        for i in range(4):
            x=rng.randrange(W); y=rng.randrange(int(H*.15),int(H*.7))
            d.line((x,y,x-100*SCALE,y+90*SCALE),fill=(255,225,180,160),width=5*SCALE)
    elif theme == 3:
        d.rectangle((0,H*.64,W,H),fill=(0,65,100,170))
        for i in range(32):
            x=rng.randrange(W); y=rng.randint(int(H*.6),H); col=rng.choice([(255,103,91,210),(255,190,75,220),(73,225,197,210),(174,102,255,220)])
            d.ellipse((x,y,x+rng.randint(15,48)*SCALE,y+rng.randint(25,75)*SCALE),fill=col,outline=(255,255,255,120),width=2*SCALE)
            for k in range(3): d.line((x+k*9*SCALE,y+55*SCALE,x+(k-1)*15*SCALE,y+115*SCALE),fill=(*col[:3],140),width=2*SCALE)
        for i in range(14):
            x=rng.randrange(W); y=rng.randint(int(H*.55),H); d.ellipse((x,y,x+70*SCALE,y+24*SCALE),fill=(255,210,90,230)); d.polygon([(x+12*SCALE,y+12*SCALE),(x-25*SCALE,y-12*SCALE),(x+5*SCALE,y+22*SCALE)],fill=(255,255,255,100))
    elif theme in (4,5,6,8):
        if theme==4:
            d.polygon([(0,H*.68),(W*.25,H*.2),(W*.47,H*.61),(W*.7,H*.12),(W,H*.68),(W,H),(0,H)],fill=(94,119,135,255))
            d.polygon([(W*.42,H*.45),(W*.53,H*.62),(W*.58,H*.46),(W*.63,H*.64),(W*.72,H*.37),(W*.69,H*.69)],fill=(205,235,245,230))
            d.polygon([(W*.44,H*.58),(W*.5,H*.83),(W*.57,H*.62),(W*.62,H*.88),(W*.7,H*.58)],fill=(160,230,245,220))
            for i in range(30):
                x=rng.randint(0,W); y=rng.randint(int(H*.68),H); d.line((x,y,x+rng.randint(-15,15)*SCALE,y+70*SCALE),fill=(235,255,255,180),width=4*SCALE)
        elif theme==5:
            d.rectangle((0,H*.72,W,H),fill=(5,28,54,255))
            for i in range(11):
                x=i*W//10; bw=rng.randint(65,115)*SCALE; bh=rng.randint(250,620)*SCALE; y=int(H*.72)-bh
                d.rectangle((x,y,x+bw,y+bh),fill=(18,38,70,255),outline=(102,145,185,170),width=3*SCALE)
                for wx in range(x+12*SCALE,x+bw-8*SCALE,23*SCALE):
                    for wy in range(y+18*SCALE,int(H*.7),31*SCALE):
                        if rng.random()<.66: d.rectangle((wx,wy,wx+9*SCALE,wy+13*SCALE),fill=(255,203,100,rng.randint(120,255)))
            d.line((0,H*.83,W,H*.83),fill=(255,189,102,180),width=4*SCALE)
        elif theme==6:
            for i in range(7):
                x=i*W//6; tree(d,x,int(H*.72),rng.uniform(.8,1.8), (17,69+rng.randrange(35),91,255))
            d.rectangle((W*.55,H*.59,W*.87,H*.83),fill=(72,42,49,255),outline=(234,194,140,255),width=6*SCALE)
            d.polygon([(W*.51,H*.6),(W*.71,H*.43),(W*.91,H*.6)],fill=(37,35,58,255),outline=(240,200,147,255))
            for x in (W*.62,W*.76):
                d.rectangle((x,H*.65,x+24*SCALE,H*.75),fill=(255,215,132,255))
            for i in range(7):
                x=rng.randint(0,W); y=rng.randint(40*SCALE,int(H*.35))
                d.arc((x,y,x+250*SCALE,y+120*SCALE),190,345,fill=(75,255,209,120),width=15*SCALE)
        else:
            d.polygon([(0,H*.72),(W*.2,H*.34),(W*.39,H*.7),(W*.58,H*.22),(W*.78,H*.65),(W,H*.28),(W,H),(0,H)],fill=(82,64,68,255))
            d.polygon([(0,H*.8),(W*.4,H*.68),(W*.58,H*.85),(W,H*.7),(W,H),(0,H)],fill=(25,77,104,235))
            for i in range(9):
                x=rng.randint(70*SCALE,W-70*SCALE); y=rng.randint(50*SCALE,int(H*.44))
                d.ellipse((x,y,x+75*SCALE,y+105*SCALE),fill=(*rng.choice([(240,85,95),(255,181,63),(104,203,236),(177,115,226)]),220),outline=(255,245,210,255),width=3*SCALE)
                d.line((x+38*SCALE,y+105*SCALE,x+38*SCALE,y+155*SCALE),fill=(90,55,43,255),width=3*SCALE)
    elif theme == 7:
        for i in range(35):
            x=rng.randrange(W); y=rng.randint(int(H*.25),H); r=rng.randint(24,62)*SCALE
            col=rng.choice([(224,72,105,220),(255,157,174,220),(255,213,115,220),(172,104,199,210)])
            d.ellipse((x-r,y-r,x+r,y+r),fill=col,outline=(255,238,218,170),width=3*SCALE)
            d.ellipse((x-r*.35,y-r*.35,x+r*.35,y+r*.35),fill=(255,231,156,240))
        for i in range(8):
            x=rng.randint(50*SCALE,W-50*SCALE); y=rng.randint(100*SCALE,int(H*.8))
            d.ellipse((x,y,x+70*SCALE,y+42*SCALE),fill=(255,185,88,210)); d.ellipse((x-55*SCALE,y-20*SCALE,x+10*SCALE,y+30*SCALE),fill=(120,205,255,130)); d.ellipse((x+40*SCALE,y-20*SCALE,x+105*SCALE,y+30*SCALE),fill=(255,120,160,140))
    else:
        # Gothic stained glass: symmetrical lancet windows and jewel-like tesserae.
        for col in range(5):
            for row in range(7):
                x=col*W//5; y=row*H//7
                palette=rng.choice([(34,125,190,235),(179,54,111,235),(238,171,62,235),(61,155,119,235),(112,75,181,235)])
                d.polygon([(x,y),(x+W//5,y),(x+W//10,y+H//14)],fill=palette,outline=(255,226,155,255))
        d.ellipse((W*.22,H*.18,W*.78,H*.58),outline=(255,220,142,255),width=12*SCALE)
        for i in range(24):
            angle=math.tau*i/24; x=W/2+math.cos(angle)*W*.25; y=H*.38+math.sin(angle)*H*.19
            d.ellipse((x-14*SCALE,y-14*SCALE,x+14*SCALE,y+14*SCALE),fill=(255,237,176,230),outline=(62,35,92,255),width=3*SCALE)
    # Foreground decorative micro-detail and polished frame
    for i in range(120):
        x=rng.randrange(W); y=rng.randrange(H)
        d.ellipse((x,y,x+2*SCALE,y+2*SCALE),fill=(255,245,210,rng.randint(45,145)))
    d.rectangle((8*SCALE,8*SCALE,W-8*SCALE,H-8*SCALE),outline=(255,220,150,190),width=5*SCALE)
    return im.convert("RGB")

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    manifest_path=OUT/"manifest.json"
    existing=[]
    if manifest_path.exists():
        try: existing=json.loads(manifest_path.read_text(encoding="utf-8")).get("levels",[])
        except (ValueError, OSError): existing=[]
    start_id=len(existing)+1
    if start_id>1:
        for level in existing:
            p=OUT/level["file"]
            if not p.exists(): raise RuntimeError(f"Existing level is missing: {p.name}")
    generated=[]
    for offset in range(BATCH):
        level_id=start_id+offset
        theme=(level_id-1)%10
        seed=0x1A6A2026+level_id*7919
        im=scene(seed,theme)
        im=im.resize(SIZE,Image.Resampling.LANCZOS)
        im=im.filter(ImageFilter.UnsharpMask(radius=1.15,percent=145,threshold=2))
        im=ImageEnhance.Color(im).enhance(1.12)
        im=ImageEnhance.Contrast(im).enhance(1.06)
        path=OUT/f"{level_id:04d}.webp"
        if path.exists(): raise RuntimeError(f"Refusing to overwrite existing artwork: {path.name}")
        im.save(path,"WEBP",quality=88,method=4)
        generated.append({"id":level_id,"themeId":theme+1,"themeName":THEMES[theme],
          "title":f"{THEMES[theme]} — картина {level_id:04d}","file":path.name,
          "credit":{"source":"Original procedural artwork","generator":"Pillow + NumPy"}})
        if (offset+1)%10==0: print(f"Rendered {offset+1}/{BATCH}",flush=True)
    all_levels=existing+generated
    hashes={}
    for level in all_levels:
        p=OUT/level["file"]; digest=hashlib.sha256(p.read_bytes()).hexdigest()
        if digest in hashes: raise RuntimeError(f"Duplicate SHA-256: {p.name} and {hashes[digest]}")
        hashes[digest]=p.name
        with Image.open(p) as im:
            if im.format!="WEBP" or im.size!=SIZE: raise RuntimeError(f"Invalid image: {p.name}")
    manifest={"version":6,"width":SIZE[0],"height":SIZE[1],"format":"webp",
      "count":len(all_levels),"themes":[{"id":i+1,"name":name} for i,name in enumerate(THEMES)],
      "levels":all_levels}
    manifest_path.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(f"Complete: appended {BATCH}; total {len(all_levels)}. Unique SHA-256: {len(hashes)}",flush=True)

if __name__=="__main__": main()
