#!/usr/bin/env python3
"""Create 1000 original, colourful puzzle paintings."""
from pathlib import Path
import hashlib, io, json, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/"clean"/"Umny-Mozg"/"puzzles"
SIZE=(768,1024)
S=2
W,H=SIZE[0]*S,SIZE[1]*S
COUNT=1000
THEMES=[
"Солнечные водопады и бирюзовые лагуны","Сказочные замки и дворцы",
"Яркие подводные коралловые рифы","Цветущие сады сакуры и розарии",
"Космические туманности и планеты","Парусники в лазурном море",
"Воздушные шары над долиной","Альпийские луга и снежные вершины",
"Драгоценные витражи и калейдоскоп","Тропические острова и пальмы",
"Райские птицы и бабочки в джунглях","Зимняя сказка и северное сияние",
"Фруктовый натюрморт и сочные ягоды","Вечерняя набережная и фейерверки",
"Волшебный лес и солнечные лучи"]
P=[
((93,210,249),(13,132,185),(37,158,105),(255,229,117)),
((128,211,255),(255,218,139),(231,163,91),(87,174,124)),
((48,183,233),(8,91,157),(255,130,102),(255,226,122)),
((255,187,211),(255,107,148),(255,219,128),(89,177,116)),
((49,66,167),(123,89,220),(255,113,184),(255,211,112)),
((103,216,248),(12,144,191),(255,255,239),(239,81,84)),
((111,198,255),(255,174,92),(238,89,127),(255,228,127)),
((139,216,255),(55,148,181),(255,224,137),(77,165,106)),
((255,99,98),(58,205,157),(83,142,255),(255,213,91)),
((255,174,91),(30,170,190),(11,112,148),(255,226,125)),
((85,200,125),(255,190,92),(51,167,211),(239,98,154)),
((132,206,255),(126,112,219),(68,208,164),(255,232,177)),
((255,180,107),(222,65,101),(111,176,88),(255,225,125)),
((255,172,82),(255,101,83),(91,157,231),(255,224,120)),
((91,193,128),(38,133,119),(255,220,130),(118,195,255))]
def q(v): return int(round(v*S))
def ell(d,x,y,r,c): d.ellipse((q(x-r),q(y-r),q(x+r),q(y+r)),fill=c)
def poly(d,pts,c): d.polygon([(q(x),q(y)) for x,y in pts],fill=c)
def ln(d,pts,c,w=2): d.line([(q(x),q(y)) for x,y in pts],fill=c,width=q(w),joint="curve")
def blossom(d,x,y,r,c,white):
    for k in range(7):
        a=k*math.tau/7
        ell(d,x+math.cos(a)*r*.65,y+math.sin(a)*r*.65,r*.38,c)
    ell(d,x,y,r*.2,white)
def background(seed,a,b):
    rng=np.random.default_rng(seed)
    y=np.linspace(0,1,H,dtype=np.float32)[:,None,None]
    arr=np.array(a,dtype=np.float32)[None,None,:]*(1-y)+np.array(b,dtype=np.float32)[None,None,:]*y
    arr=np.repeat(arr,W,axis=1)
    arr=np.clip(arr+rng.normal(0,2.1,(H,W,1)),0,255).astype(np.uint8)
    return Image.fromarray(arr,"RGB")
def draw_scene(d,t,r,p):
    a,b,c,g=p; white=(255,251,229)
    if t in (0,7,14):
        for i in range(7):
            x=r.randint(-100,850); peak=r.randint(260,630)
            poly(d,[(x-240,790),(x,peak),(x+270,790)],c)
            poly(d,[(x-85,peak+120),(x,peak),(x+90,peak+120),(x+28,peak+88),(x,peak+130)],white)
        if t==0:
            for x in (160,380,600):
                ln(d,[(x,390),(x-25,570),(x+25,760)],(240,255,255,240),16)
                for k in range(9): ell(d,x-50+k*13,580+k*13,10,white)
        if t==7:
            for i in range(42):
                x=r.randrange(768); y=r.randrange(720,1010)
                blossom(d,x,y,r.randrange(8,19),r.choice([g,(255,105,140),white]),white)
        if t==14:
            for x in (100,280,520,680):
                ln(d,[(x,700),(x+r.randrange(-35,35),r.randrange(440,600))],b,7)
                for k in range(8): ell(d,x+r.randrange(-70,70),r.randrange(430,690),r.randrange(12,27),c)
        poly(d,[(0,810),(768,770),(768,1024),(0,1024)],a)
        for y in range(840,1000,26): ln(d,[(0,y),(768,y+r.randrange(-12,13))],g,2)
    elif t==1:
        for x in (100,280,470,650):
            h=r.randrange(280,510); w=r.randrange(75,125); z=770
            poly(d,[(x-w,z),(x-w,z-h*.68),(x-w*.5,z-h*.68),(x-w*.5,z-h),(x+w*.1,z-h),(x+w*.1,z-h*.68),(x+w,z-h*.68),(x+w,z)],c)
            poly(d,[(x-w*.22,z-h),(x,z-h-85),(x+w*.22,z-h)],g)
            for yy in range(int(z-h*.58),z-30,55):
                for xx in range(x-w+15,x+w-10,32): ell(d,xx+5,yy+10,7,g)
        ln(d,[(0,790),(768,790)],white,8)
    elif t==2:
        for i in range(48):
            x=r.randrange(768); y=r.randrange(500,1024); rr=r.randrange(13,54)
            col=r.choice([c,(255,105,122),(255,193,83),(126,106,223)])
            ell(d,x,y,rr,col)
            for k in range(5): ell(d,x+r.randrange(-rr,rr),y+r.randrange(-rr,rr),5,g)
        for i in range(18):
            x=r.randrange(30,730); y=r.randrange(380,940)
            poly(d,[(x,y),(x+55,y-15),(x+95,y),(x+55,y+15)],g)
            ell(d,x+47,y,9,white)
    elif t in (3,10):
        for i in range(75):
            x=r.randrange(768); y=r.randrange(300,1024); rr=r.randrange(9,34)
            col=r.choice([c,g,(255,105,142),white])
            if t==3: blossom(d,x,y,rr,col,white)
            else:
                ell(d,x,y,rr,col); ell(d,x,y,rr*.2,white)
                ln(d,[(x,y),(x+rr*2,y-rr*2)],g,2)
    elif t==4:
        for i in range(13):
            x=r.randrange(-50,820); y=r.randrange(160,780); rr=r.randrange(55,145)
            ell(d,x,y,rr,c); ell(d,x,y,rr*.72,a)
            d.ellipse((q(x-rr),q(y-rr),q(x+rr),q(y+rr)),outline=white,width=q(4))
        for i in range(24):
            x=r.randrange(768); y=r.randrange(1024)
            ln(d,[(x,y),(x+r.randrange(-35,35),y-r.randrange(45,130))],g,3)
    elif t==5:
        for x in (180,390,610):
            poly(d,[(x,730),(x,280),(x+145,700)],white)
            poly(d,[(x,730),(x,340),(x-90,710)],c)
            ln(d,[(x,730),(x,260)],b,5)
        for y in range(770,1000,42): ln(d,[(0,y),(768,y+r.randrange(-18,18))],white,3)
    elif t==6:
        for i in range(34):
            x=r.randrange(25,740); y=r.randrange(70,650); rr=r.randrange(24,52)
            col=r.choice([c,g,(255,93,123),(130,117,231)])
            d.ellipse((q(x-rr),q(y-rr*1.35),q(x+rr),q(y+rr*1.35)),fill=col,outline=white,width=q(3))
            ln(d,[(x,y-rr),(x,y+rr)],b,2)
            for k in range(4): ln(d,[(x-rr+8,y-rr+20+k*24),(x+rr-8,y-rr+20+k*24)],g,2)
    elif t==8:
        for ring in range(7):
            pts=[]
            for j in range(12):
                z=j*math.pi/6; rr=(90+ring*43)*(1 if j%2==0 else .78)
                pts.append((384+math.cos(z)*rr,510+math.sin(z)*rr))
            poly(d,pts,r.choice([a,b,c,g]))
            ln(d,pts+[pts[0]],white,3)
    elif t==9:
        for x in (125,370,625):
            ln(d,[(x,500),(x,900)],b,9); ell(d,x,480,55,g)
            for k in range(10): ln(d,[(x,520),(x+r.randrange(-100,100),r.randrange(650,920))],c,3)
        ell(d,380,770,125,a)
    elif t==11:
        for j in range(5):
            pts=[(x*27,210+j*95+math.sin(x*.45+j)*42) for x in range(29)]
            ln(d,pts,[a,b,c,g,(255,125,190)][j],24)
        poly(d,[(0,790),(768,750),(768,1024),(0,1024)],white)
        for i in range(110): ell(d,r.randrange(768),r.randrange(780,1024),3,g)
    elif t==12:
        for x,y,col,rr in [(210,650,(255,168,75),115),(410,730,(196,42,90),90),(540,570,(255,204,75),75),(350,870,(112,53,151),70),(610,850,(232,56,94),60)]:
            ell(d,x,y,rr,col); ell(d,x-rr*.4,y-rr*.55,rr*.12,white)
        for i in range(45): ell(d,r.randrange(768),r.randrange(450,1000),r.randrange(7,22),r.choice([c,g,(255,75,120)]))
    elif t==13:
        for x in (140,380,630):
            ln(d,[(x,790),(x,600)],b,9); ell(d,x,470,75,g)
            for k in range(12):
                z=math.tau*k/12
                ell(d,x+math.cos(z)*115,390+math.sin(z)*65,18,r.choice([a,c,g]))
        for i in range(9):
            x=r.randrange(30,740); y=r.randrange(80,380); rr=r.randrange(20,55)
            for k in range(12):
                z=math.tau*k/12; ln(d,[(x,y),(x+math.cos(z)*rr,y+math.sin(z)*rr)],r.choice([g,c,white]),3)
    for i in range(130):
        x=r.randrange(768); y=r.randrange(1024); rr=r.choice([1,2,3,4])
        ell(d,x,y,rr,r.choice([white,g,(255,255,255)]))
def render(n):
    t=(n-1)%15; seed=n*7919+6857; r=random.Random(seed); p=P[t]
    image=background(seed,p[0],p[1])
    haze=Image.new("RGBA",(W,H),(0,0,0,0)); h=ImageDraw.Draw(haze)
    sx,sy=r.randrange(100,670),r.randrange(100,320)
    for rr in range(250,5,-12):
        h.ellipse((q(sx-rr),q(sy-rr),q(sx+rr),q(sy+rr)),fill=(255,231,155,max(2,int((250-rr)*.55))))
    image=Image.alpha_composite(image.convert("RGBA"),haze)
    d=ImageDraw.Draw(image,"RGBA")
    for j in range(15):
        x=r.randrange(-100,850); y=r.randrange(35,420); z=r.randrange(55,150)
        for k in range(4):
            d.ellipse((q(x+k*z*.22),q(y),q(x+k*z*.22+z*.65),q(y+55)),fill=(255,255,255,r.randrange(55,135)))
    draw_scene(d,t,r,p)
    for j in range(55):
        x=r.randrange(768); y=r.randrange(1024)
        ln(d,[(x,y),(x+r.randrange(-30,31),y+r.randrange(-40,41))],(*r.choice(p),170),r.randrange(1,4))
    image=image.convert("RGB").resize(SIZE,Image.Resampling.LANCZOS)
    image=ImageEnhance.Color(image).enhance(1.3)
    image=ImageEnhance.Contrast(image).enhance(1.07)
    mean=float(np.asarray(image,dtype=np.float32).mean())
    if mean<125: image=ImageEnhance.Brightness(image).enhance(min(1.4,132/max(mean,1)))
    return image.filter(ImageFilter.UnsharpMask(radius=1.2,percent=150,threshold=2))
def main():
    OUT.mkdir(parents=True,exist_ok=True)
    for old in OUT.iterdir():
        if old.is_file() and (old.suffix.lower()==".webp" or old.name=="manifest.json"): old.unlink()
    levels=[]; hashes=set()
    for i in range(1,COUNT+1):
        im=render(i); buf=io.BytesIO(); im.save(buf,format="WEBP",quality=94,method=6)
        data=buf.getvalue(); digest=hashlib.sha256(data).hexdigest()
        if digest in hashes: raise RuntimeError(f"Duplicate SHA-256 at level {i}")
        hashes.add(digest); name=f"{i:04d}.webp"; (OUT/name).write_bytes(data)
        theme=(i-1)%15+1
        levels.append({"id":i,"themeId":theme,"themeName":THEMES[theme-1],"title":f"{THEMES[theme-1]} — картина {i:04d}","file":name,"sha256":digest})
        if i%25==0: print(f"Rendered {i}/{COUNT}",flush=True)
    manifest={"version":8,"width":768,"height":1024,"format":"webp","quality":94,"count":COUNT,"themes":[{"id":i+1,"name":v} for i,v in enumerate(THEMES)],"levels":levels}
    (OUT/"manifest.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(f"Complete: {COUNT} original illustrations, {len(hashes)} unique SHA-256 hashes.",flush=True)
if __name__=="__main__": main()
