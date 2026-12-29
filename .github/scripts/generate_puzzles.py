#!/usr/bin/env python3
"""Audit existing puzzle art and add genuine Pollinations Flux 3D renders."""
from concurrent.futures import ThreadPoolExecutor, as_completed, TimeoutError as FuturesTimeout
from pathlib import Path
from urllib.parse import quote
from urllib.request import Request, urlopen
import hashlib, io, json, os, re, time, unicodedata
import numpy as np
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "clean" / "Umny-Mozg" / "puzzles"
INDEX = ROOT / "clean" / "Umny-Mozg" / "index.html"
MANIFEST = OUT / "manifest.json"
SIZE = (768, 1024)
QUALITY, WORKERS, REQUEST_TIMEOUT = 90, 4, 25
GENERATION_BUDGET, MIN_NEW, MAX_NEW, MAX_DHASH_DISTANCE = 180, 60, 80, 22
SCENES = [
 "luminous stained-glass crystal butterflies above mirror water, golden sparks and bokeh",
 "adorable stylized original 3D fantasy characters in a sunny wildflower meadow",
 "snowy alpine mountains reflected in a lake at a fiery golden sunset",
 "fairytale white-stone castle with ornate golden towers and lush gardens",
 "brilliant colorful alien planets and glowing nebulae with volumetric cosmic clouds",
 "tropical coral reef with vivid exotic fish in crystal-clear turquoise water",
 "luxury bright sports car on a dramatic tropical coastline, cinematic reflections",
 "succulent exotic fruits covered in sparkling dew drops, luxurious macro still life"
]
STYLE = ("masterpiece, true dimensional 3D CGI render, 3D Octane Render, Unreal Engine 5, "
 "ray-traced global illumination, physically based materials, intricate microdetail, cinematic composition, "
 "vibrant saturated colors, crisp focus, premium 3D wallpaper, portrait composition, 8k detail, no text, no logo, no watermark")
OBJECT_WORDS = {
 "giraffe":("giraffe","giraffes"),"elephant":("elephant","elephants"),"lion":("lion","lions"),
 "tiger":("tiger","tigers"),"zebra":("zebra","zebras"),"bear":("bear","bears"),
 "fox":("fox","foxes"),"wolf":("wolf","wolves"),"deer":("deer","stag","doe"),
 "horse":("horse","horses"),"butterfly":("butterfly","butterflies"),
 "bird":("bird","birds","eagle","owl","parrot"),"flower":("flower","flowers","blossom","orchid","tulip"),
 "car":("sports car","race car","automobile")
}
HEADERS = {"User-Agent":"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36",
 "Accept":"image/avif,image/webp,image/png,image/*,*/*;q=0.8"}

def fetch_image(url):
 headers=dict(HEADERS)
 api_key=os.environ.get("POLLINATIONS_API_KEY","").strip()
 if not api_key:
  raise RuntimeError("Missing GitHub Actions secret POLLINATIONS_API_KEY; create a server-side key at https://enter.pollinations.ai and add it to repository Actions secrets.")
 headers["Authorization"]="Bearer "+api_key
 with urlopen(Request(url,headers=headers),timeout=REQUEST_TIMEOUT) as response:
  return response.read()

def sharpness(image):
 gray=np.asarray(image.convert("L"),dtype=np.float32)
 lap=-4*gray[1:-1,1:-1]+gray[:-2,1:-1]+gray[2:,1:-1]+gray[1:-1,:-2]+gray[1:-1,2:]
 return float(lap.var())

def metrics(image):
 rgb=np.asarray(image.convert("RGB"),dtype=np.float32)
 hsv=np.asarray(image.convert("HSV"),dtype=np.float32)
 return float(rgb.mean()),float(hsv[:,:,1].mean()*100/255),sharpness(image)

def dhash16(image):
 pixels=np.asarray(image.convert("L").resize((17,16),Image.Resampling.LANCZOS),dtype=np.int16)
 return (pixels[:,1:]>pixels[:,:-1]).reshape(-1)

def hamming(a,b):
 return int(np.count_nonzero(a!=b))

def norm(value):
 value=unicodedata.normalize("NFKD",str(value or "")).lower()
 value=re.sub(r"\b\d{2,}\b"," ",value)
 return re.sub(r"\s+"," ",re.sub(r"[^a-zа-яё]+"," ",value)).strip()

def tags(value):
 text=norm(value)
 return {tag for tag,words in OBJECT_WORDS.items() if any(re.search(r"\b"+re.escape(word)+r"\b",text) for word in words)}

def series(title):
 text=norm(Path(str(title or "")).stem)
 text=re.sub(r"\b(?:img|dsc|dscf|p|imgp|copy)\s*\d+\b"," ",text)
 return " ".join(word for word in re.sub(r"\b\d+\b"," ",text).split() if len(word)>2)[:120]

def audit(manifest):
 candidates=[]
 for item in manifest.get("levels",[]):
  path=OUT/str(item.get("file",""))
  if not path.is_file():
   print("Missing manifest image:",path.name,flush=True)
   continue
  try:
   with Image.open(path) as src:
    src.load()
    if src.format!="WEBP" or src.size!=SIZE:
     print("Reject invalid image:",path.name,flush=True)
     continue
    image=src.convert("RGB")
    candidates.append((item,path.read_bytes(),dhash16(image),sharpness(image)))
  except Exception as error:
   print(f"Reject unreadable {path.name}: {error}",flush=True)
 parent=list(range(len(candidates)))
 def find(x):
  while parent[x]!=x:
   parent[x]=parent[parent[x]]
   x=parent[x]
  return x
 def union(a,b):
  a,b=find(a),find(b)
  if a!=b: parent[b]=a
 metadata=[x[0] for x in candidates]
 labels=[tags(" ".join(str(item.get(k,"")) for k in ("title","description","topic","source_page"))) for item in metadata]
 authors=[norm(item.get("author","")) for item in metadata]
 titles=[series(item.get("title","")) for item in metadata]
 giraffe=[bool(re.search(r"\bgiraffes?\b"," ".join(str(v) for v in item.values()),re.I)) for item in metadata]
 for i in range(len(candidates)):
  for j in range(i+1,len(candidates)):
   same_series=bool(authors[i] and authors[i]==authors[j] and titles[i] and titles[i]==titles[j])
   same_object_series=bool(labels[i]&labels[j] and authors[i] and authors[i]==authors[j] and titles[i]==titles[j])
   if (giraffe[i] and giraffe[j]) or same_series or same_object_series or hamming(candidates[i][2],candidates[j][2])<=MAX_DHASH_DISTANCE:
    union(i,j)
 groups={}
 for i in range(len(candidates)): groups.setdefault(find(i),[]).append(i)
 kept=[]
 for group in groups.values():
  winner=max(group,key=lambda i:candidates[i][3])
  kept.append(candidates[winner])
  for i in group:
   if i!=winner: print(f"Remove visual/series duplicate {candidates[i][0].get('file')}; keep sharper {candidates[winner][0].get('file')}",flush=True)
 kept.sort(key=lambda x:int(x[0].get("id",0)))
 print(f"Audit finished: {len(kept)} retained from {len(candidates)} readable files",flush=True)
 return kept

def generate_one(index):
 prompt=SCENES[index%len(SCENES)]+", "+STYLE
 seed=20261229+index*7919
 url="https://gen.pollinations.ai/image/"+quote(prompt,safe="")+f"?model=flux&width=768&height=1024&seed={seed}&enhance=true&nologo=true"
 data=fetch_image(url)
 with Image.open(io.BytesIO(data)) as src:
  src.load()
  if src.width<512 or src.height<512: raise ValueError(f"source dimensions too small: {src.size}")
  image=ImageOps.fit(src.convert("RGB"),SIZE,method=Image.Resampling.LANCZOS)
  bright,sat,sharp=metrics(image)
  if bright<110: raise ValueError(f"brightness {bright:.1f} < 110")
  if sat<45: raise ValueError(f"saturation {sat:.1f} < 45")
  if sharp<180: raise ValueError(f"sharpness {sharp:.1f} < 180")
  output=io.BytesIO()
  image.save(output,format="WEBP",quality=QUALITY,method=6)
  encoded=output.getvalue()
 if len(encoded)<30*1024: raise ValueError("rendered WebP is unexpectedly small")
 return {"data":encoded,"hash":dhash16(image),"title":SCENES[index%len(SCENES)],
  "author":"Pollinations AI (Flux)","source":"Pollinations AI","topic":"AI 3D render",
  "quality":{"brightness":round(bright,2),"saturation":round(sat,2),"sharpness":round(sharp,2)},
  "generation_model":"flux","generation_parameters":{"model":"flux","enhance":True,"nologo":True,
  "width":768,"height":1024,"quality":90}}

def generate(existing_hashes):
 if not os.environ.get("POLLINATIONS_API_KEY","").strip():
  raise RuntimeError("Pollinations now requires an API key: add repository secret POLLINATIONS_API_KEY (https://enter.pollinations.ai) before running this workflow.")
 start=time.monotonic()
 accepted=[]
 hashes=list(existing_hashes)
 futures={}
 with ThreadPoolExecutor(max_workers=WORKERS) as pool:
  for i in range(MAX_NEW): futures[pool.submit(generate_one,i)]=i
  try:
   for future in as_completed(futures,timeout=GENERATION_BUDGET):
    if time.monotonic()-start>=GENERATION_BUDGET: break
    index=futures[future]
    try:
     item=future.result()
     if any(hamming(item["hash"],old)<=MAX_DHASH_DISTANCE for old in hashes):
      print(f"Skip render {index+1}: perceptual duplicate",flush=True)
      continue
     hashes.append(item["hash"])
     item["sha256"]=hashlib.sha256(item["data"]).hexdigest()
     item["file_size_bytes"]=len(item["data"])
     accepted.append(item)
     print(f"Accepted Flux render {len(accepted)} (request {index+1}/80)",flush=True)
    except Exception as error: print(f"Skip Flux request {index+1}: {error}",flush=True)
  except FuturesTimeout: print("Three-minute generation budget reached",flush=True)
  for future in futures:
   if not future.done(): future.cancel()
 elapsed=time.monotonic()-start
 print(f"Accepted {len(accepted)} unique renders in {elapsed:.1f}s",flush=True)
 if not 60<=len(accepted)<=80:
  raise RuntimeError(f"Expected 60-80 validated Flux images; received {len(accepted)}. Existing files were not changed.")
 return accepted

def sync_index(count):
 html=INDEX.read_text(encoding="utf-8")
 html=html.replace("🗂 Галерея (188)",f"🗂 Галерея ({count})")
 html=html.replace("<h2>Галерея 188 пазлов</h2>",f"<h2>Галерея {count} пазлов</h2>")
 html=html.replace('id="pz-jump" type="number" min="1" max="188"',f'id="pz-jump" type="number" min="1" max="{count}"')
 html=html.replace("Array.from({length:188},",f"Array.from({{length:{count}}},")
 INDEX.write_text(html,encoding="utf-8")

def main():
 OUT.mkdir(parents=True,exist_ok=True)
 manifest=json.loads(MANIFEST.read_text(encoding="utf-8"))
 retained=audit(manifest)
 new=generate([entry[2] for entry in retained])
 combined=[(data,dict(item)) for item,data,_,_ in retained]
 combined.extend((item["data"],{k:v for k,v in item.items() if k not in ("data","hash")}) for item in new)
 records=[]
 for number,(data,item) in enumerate(combined,1):
  filename=f"{number:04d}.webp"
  (OUT/filename).write_bytes(data)
  item.update({"id":number,"file":filename,"width":768,"height":1024,
   "sha256":hashlib.sha256(data).hexdigest(),"file_size_bytes":len(data)})
  records.append(item)
 manifest.update({"version":int(manifest.get("version",1))+1,"width":768,"height":1024,
  "format":"webp","quality":90,"count":len(records),"retained_count":len(retained),
  "new_flux_count":len(new),"generation":"Perceptually deduplicated legacy collection + Pollinations Flux 3D renders",
  "topic_ranges":{"Audited existing images":f"0001-{len(retained):04d}" if retained else "none",
   "Pollinations Flux 3D":f"{len(retained)+1:04d}-{len(records):04d}"},"levels":records})
 MANIFEST.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
 sync_index(len(records))
 actual=sorted(p.name for p in OUT.glob("*.webp"))
 expected=[f"{i:04d}.webp" for i in range(1,len(records)+1)]
 if actual!=expected: raise RuntimeError("Puzzle image sequence contains gaps or unexpected files")
 print(f"SUCCESS: {len(retained)} retained + {len(new)} Flux renders = {len(records)} levels",flush=True)

if __name__=="__main__": main()
