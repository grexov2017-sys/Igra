#!/usr/bin/env python3
"""Generate 2,000 deterministic, richly layered procedural puzzle illustrations."""
from pathlib import Path
import math, random, json
import numpy as np
from PIL import Image, ImageDraw

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/"clean"/"Umny-Mozg"/"puzzles"
S=768
THEMES=["Природа и водопады","Космос и галактики","Дикие животные","Замки и дворцы","Подводный мир","Горы и закаты","Спорткары и техника","Фэнтези и драконы","Цветы и сады","Ночные мегаполисы","Зима и северное сияние","Корабли и море","Яркие витражи и мозаика","Фрукты и натюрморты","Птицы и бабочки"]
PAL=[
[(7,34,48),(18,112,112),(75,190,154),(242,204,117)],[(8,8,35),(36,25,91),(92,58,158),(255,145,111)],
[(27,45,38),(77,105,57),(190,143,77),(238,205,151)],[(31,35,66),(91,65,112),(196,139,112),(250,211,154)],
[(2,40,65),(0,116,143),(33,187,180),(245,190,110)],[(37,35,72),(111,64,100),(236,121,83),(255,211,139)],
[(18,25,39),(48,81,104),(218,75,56),(255,195,91)],[(22,17,53),(79,42,110),(177,73,91),(255,191,113)],
[(37,65,47),(81,133,77),(220,119,145),(255,216,137)],[(8,18,47),(27,58,104),(96,91,157),(255,169,106)],
[(9,28,58),(37,87,126),(67,179,174),(220,234,244)],[(8,43,61),(19,105,125),(80,178,171),(246,184,113)],
[(22,38,77),(51,101,145),(239,174,91),(255,225,164)],[(57,31,37),(145,69,49),(222,139,59),(250,218,139)],
[(23,48,70),(55,112,128),(121,183,148),(244,194,128)]]
def poly(d,p,c,o=None,w=2):
 d.polygon(p,fill=c)
 if o:d.line(p+[p[0]],fill=o,width=w,joint="curve")
def star(d,x,y,r,c):
 p=[(x+math.cos(-math.pi/2+k*math.pi/5)*(r if k%2==0 else r*.38),y+math.sin(-math.pi/2+k*math.pi/5)*(r if k%2==0 else r*.38)) for k in range(10)]
 poly(d,p,c)
def background(seed,p):
 rng=np.random.default_rng(seed); y=np.linspace(0,1,S,dtype=np.float32)[:,None,None]
 x=np.linspace(0,1,S,dtype=np.float32)[None,:,None]
 a=np.array(p[0],np.float32)[None,None,:]; b=np.array(p[1],np.float32)[None,None,:]; c=np.array(p[2],np.float32)[None,None,:]; z=np.array(p[3],np.float32)[None,None,:]
 g=np.where(y<.48,a+(b-a)*y/.48,b+(c-b)*(y-.48)/.52)
 light=np.exp(-(((x-.72)**2+(y-.28)**2)/.075))
 g=g*(1-light*.32)+z*light*.32
 noise=rng.normal(0,5.0,(S,S,1))
 coarse=Image.fromarray(np.uint8(rng.integers(0,256,(48,48)))).resize((S,S),Image.Resampling.BICUBIC)
 cloud=(np.asarray(coarse,dtype=np.float32)-127.5)[:,:,None]*.10
 return Image.fromarray(np.uint8(np.clip(g+noise+cloud,0,255)),"RGB")
def draw_scene(im,t,seed):
 r=random.Random(seed); d=ImageDraw.Draw(im,"RGBA"); p=PAL[t]
 for k in range(11):
  x=r.randint(-100,850); y=r.randint(30,700); rad=r.randint(35,150)
  d.ellipse((x-rad,y-rad,x+rad,y+rad),fill=(*p[k%4],r.randint(8,24)))
 if t in (0,4,5,10,11):
  h=r.randint(370,490)
  for layer in range(5):
   pts=[(-20,h+layer*26)]+[(x,h+layer*26+r.randint(-65,75)) for x in range(-20,810,40)]+[(790,790),(-20,790)]
   poly(d,pts,(*p[min(layer//2+1,3)],130+layer*18))
  for k in range(34):
   x=r.randrange(S); y=r.randint(h+15,750)
   d.line((x,y,x+r.randint(12,85),y+r.randint(-4,4)),fill=(220,247,239,r.randint(35,130)),width=r.randint(1,3))
  if t==0:
   for x in (245,520):
    poly(d,[(x-65,110),(x-25,345),(x+18,345),(x+60,110)],(226,250,245,65))
    for j in range(15):d.line((x-25,300+j*23,x+28,304+j*23),fill=(235,255,252,120),width=3)
  if t==5:
   for x in (100,360,625):
    poly(d,[(x-200,h+70),(x,h-r.randint(130,250)),(x+200,h+70)],(*p[3],185),(255,238,218,210),4)
  if t==10:
   for j in range(9):
    x=r.randrange(40,720); y=r.randrange(40,280)
    d.arc((x-180,y-70,x+180,y+100),180,350,fill=(*p[3],150),width=r.randint(8,18))
  if t==11:
   poly(d,[(70,480),(180,390),(570,390),(690,480),(610,545),(140,545)],(91,56,48,245),(255,215,155,255),5)
   d.line((380,140,380,395),fill=(245,230,200,255),width=8)
   poly(d,[(370,155),(180,370),(370,370)],(248,225,176,230),(255,245,218,255),3)
   poly(d,[(392,205),(555,370),(392,370)],(229,115,75,230),(255,220,170,255),3)
 elif t in (1,9):
  for j in range(210):
   x=r.randrange(S); y=r.randrange(520); star(d,x,y,r.choice([1,2,3,5]),r.choice([(255,255,230,220),(155,208,255,190),(255,170,130,180)]))
  if t==1:
   cx,cy=385,330
   for rad in range(205,55,-12):d.arc((cx-rad,cy-rad*.62,cx+rad,cy+rad*.62),0,360,fill=(*p[3],50),width=9)
   d.ellipse((cx-48,cy-48,cx+48,cy+48),fill=(255,218,155,235),outline=(255,255,225,255),width=4)
  else:
   for x in range(-10,790,56):
    h=r.randint(180,450); y=590-h; w=r.randint(32,62)
    d.rectangle((x,y,x+w,650),fill=(*p[r.randrange(4)],230),outline=(130,190,225,190),width=2)
    for yy in range(y+16,620,27):
     for xx in range(x+8,x+w-5,16):
      if r.random()<.72:d.rectangle((xx,yy,xx+6,yy+10),fill=(255,205,119,r.randint(100,245)))
 elif t in (3,7):
  base=570; d.rectangle((70,base,700,700),fill=(54,48,77,240),outline=(255,211,155,220),width=5)
  for x in (120,255,455,590):
   h=r.randint(180,320); w=r.randint(75,115)
   d.rectangle((x,base-h,x+w,base+5),fill=(104,78,100,245),outline=(247,198,144,230),width=4)
   poly(d,[(x-12,base-h),(x+w/2,base-h-85),(x+w+12,base-h)],(48,42,78,250),(255,210,151,230),3)
   for yy in range(base-h+35,base-20,55):d.rounded_rectangle((x+18,yy,x+w-18,yy+34),radius=15,fill=(16,25,51,230),outline=(250,202,135,210),width=3)
  d.rectangle((300,390,470,570),fill=(35,35,69,230),outline=(255,211,155,230),width=5)
  poly(d,[(285,395),(385,285),(485,395)],(65,49,94,245),(255,211,155,230),4)
  if t==7:
   d.ellipse((450,170,650,290),fill=(37,30,51,245),outline=(255,168,104,220),width=5)
   poly(d,[(490,210),(390,95),(425,235),(340,275),(470,270)],(48,35,68,245),(255,183,112,230),4)
   poly(d,[(600,230),(700,160),(660,270)],(48,35,68,245),(255,183,112,230),4)
   for j in range(50):
    x=r.randint(430,740); y=r.randint(260,510); rr=r.randint(2,5)
    d.ellipse((x-rr*2,y-rr*2,x+rr*2,y+rr*2),fill=(255,125,55,35))
    d.ellipse((x-rr,y-rr,x+rr,y+rr),fill=(255,173,85,200))
 elif t in (2,14):
  cx=r.randint(260,510); cy=r.randint(270,430)
  d.ellipse((cx-125,cy-95,cx+125,cy+95),fill=(*p[2],240),outline=(255,222,174,235),width=4)
  d.ellipse((cx+45,cy-125,cx+145,cy-25),fill=(*p[3],245),outline=(255,240,210,230),width=4)
  poly(d,[(cx+120,cy-75),(cx+205,cy-50),(cx+122,cy-35)],(247,164,85,245))
  d.ellipse((cx+105,cy-90,cx+118,cy-77),fill=(15,20,28,255))
  for j in range(60):
   x=cx+r.randint(-100,100); y=cy+r.randint(-70,70)
   d.arc((x-18,y-12,x+20,y+18),180,340,fill=(*p[3],r.randint(90,220)),width=2)
  if t==14:
   for j in range(13):
    x=r.randint(55,710); y=r.randint(55,680); rr=r.randint(13,28); col=p[j%4]
    d.ellipse((x-rr*2,y-rr,x,y+rr),fill=(*col,210),outline=(255,239,210,230),width=2)
    d.ellipse((x,y-rr,x+rr*2,y+rr),fill=(*p[(j+2)%4],210),outline=(255,239,210,230),width=2)
    d.line((x,y-rr,x,y+rr),fill=(34,35,48,240),width=4)
    d.arc((x-8,y-rr-18,x,y-rr+2),180,280,fill=(245,235,204,230),width=2)
    d.arc((x,y-rr-18,x+8,y-rr+2),260,360,fill=(245,235,204,230),width=2)
 elif t==6:
  for x in (210,555):
   d.ellipse((x-72,490,x+72,635),fill=(12,18,28,255),outline=(218,222,230,240),width=8)
   d.ellipse((x-39,523,x+39,601),fill=(102,129,145,255),outline=(245,220,168,255),width=5)
  poly(d,[(90,500),(175,410),(285,365),(470,370),(580,435),(675,465),(705,525),(660,555),(120,555)],(211,55,53,255),(255,217,162,255),6)
  poly(d,[(235,414),(305,377),(455,382),(535,438)],(48,90,120,240),(255,231,184,230),4)
  d.line((130,490,650,490),fill=(255,240,199,230),width=7)
 elif t in (8,12,13):
  cx=384; cy=390
  if t==12:
   d.ellipse((130,130,638,638),fill=(42,29,44,220),outline=(255,214,132,255),width=12)
   for j in range(24):
    a=j*math.pi/12; b=(j+1)*math.pi/12
    poly(d,[(cx,cy),(cx+225*math.cos(a),cy+225*math.sin(a)),(cx+225*math.cos(b),cy+225*math.sin(b))],(*p[j%4],215),(255,220,155,230),3)
  else:
   for j in range(18):
    a=j*math.pi/9; x=cx+155*math.cos(a); y=cy+155*math.sin(a)
    d.ellipse((x-58,y-85,x+58,y+85),fill=(*p[j%4],210),outline=(255,235,200,230),width=3)
   d.ellipse((cx-78,cy-78,cx+78,cy+78),fill=(255,194,83,245),outline=(255,245,203,255),width=5)
   if t==13:
    for j in range(12):
     x=r.randint(90,670); y=r.randint(100,670); rr=r.randint(20,48)
     d.ellipse((x-rr,y-rr,x+rr,y+rr),fill=(*p[j%4],200),outline=(255,235,180,220),width=3)
  if t==8:
   for j in range(50):
    x=r.randint(20,740); y=r.randint(40,730)
    d.line((x,y,x+r.randint(-35,35),y-r.randint(20,90)),fill=(105,185,111,200),width=4)
 else:
  for j in range(28):
   x=r.randint(25,740); y=r.randint(80,620); rr=r.randint(12,42)
   d.ellipse((x-rr*1.6,y-rr,x+rr*1.6,y+rr),fill=(*p[j%4],155),outline=(205,248,241,220),width=3)
 for j in range(150):
  x=r.randrange(S); y=r.randrange(S); c=r.choice([(255,245,210,115),(180,224,255,95),(*p[3],110)])
  if j%3==0:star(d,x,y,r.choice([2,3,4]),c)
  else:d.line((x,y,x+r.randint(3,18),y-r.randint(2,12)),fill=c,width=1)
 d.rounded_rectangle((10,10,757,757),radius=24,outline=(255,239,196,160),width=3)
 d.rounded_rectangle((18,18,749,749),radius=19,outline=(8,15,32,160),width=2)
def main():
 OUT.mkdir(parents=True,exist_ok=True); levels=[]
 for n in range(1,2001):
  t=((n-1)*15)//2000; seed=0x1A2B3C+n*7919
  im=background(seed,PAL[t]); draw_scene(im,t,seed)
  a=np.asarray(im,dtype=np.int16).copy(); a=np.clip(a+np.random.default_rng(seed+991).normal(0,1.8,(S,S,1)),0,255).astype(np.uint8)
  Image.fromarray(a,"RGB").save(OUT/f"{n:04d}.webp","WEBP",quality=84,method=6)
  levels.append({"id":n,"themeId":t+1,"themeName":THEMES[t],"title":f"{THEMES[t]} — композиция {n}","file":f"{n:04d}.webp"})
  if n%100==0:print(f"Generated {n}/2000",flush=True)
 data={"version":1,"width":S,"height":S,"format":"webp","count":2000,"themes":[{"id":i+1,"name":v} for i,v in enumerate(THEMES)],"levels":levels}
 (OUT/"manifest.json").write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
 print("Puzzle artwork generation complete.")
if __name__=="__main__":main()
