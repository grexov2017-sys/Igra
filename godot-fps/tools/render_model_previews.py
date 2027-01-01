#!/usr/bin/env python3
"""Render original BLACK TIDE GLB assets into self-contained isometric SVG previews."""
from __future__ import annotations
import json, math, struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT / "assets/models/generated"
OUT = MODELS / "previews"
FEATURED = {
    "BT-SR12": ("ЛЕДНИК", "Криоимпульс · охлаждающий контур · фокусирующее кольцо"),
    "BT-SMG10": ("МОЛНИЯ", "Дуговой разряд · индукционные катушки · накопитель"),
    "BT-SG18": ("ВСПЫШКА", "Термозаряд · радиатор · излучатель"),
    "BT-MG04": ("ВУЛКАН", "Коррозионный модуль · герметичный резервуар"),
    "BT-AR09": ("ИМПУЛЬС", "Резонатор · импульсный излучатель"),
}
COMPONENTS = {"SCALAR":1,"VEC2":2,"VEC3":3,"VEC4":4}

def read_glb(path: Path):
    raw=path.read_bytes()
    if raw[:4] != b"glTF": raise ValueError(f"Not GLB: {path}")
    offset=12; length,kind=struct.unpack_from("<I4s",raw,offset); offset+=8
    if kind != b"JSON": raise ValueError("GLB JSON chunk missing")
    doc=json.loads(raw[offset:offset+length]); offset+=length
    length,kind=struct.unpack_from("<I4s",raw,offset); offset+=8
    if kind != b"BIN\x00": raise ValueError("GLB binary chunk missing")
    return doc, memoryview(raw)[offset:offset+length]

def accessor(doc, binary, index):
    a=doc["accessors"][index]; view=doc["bufferViews"][a["bufferView"]]
    comps=COMPONENTS[a["type"]]; typ=a["componentType"]
    fmt={5126:"f",5123:"H",5125:"I"}[typ]; size=struct.calcsize("<"+fmt)
    stride=view.get("byteStride",size*comps); start=view.get("byteOffset",0)+a.get("byteOffset",0)
    return [struct.unpack_from("<"+fmt*comps,binary,start+i*stride) for i in range(a["count"])]

def render(wid, title, subtitle, path=None, slug=None):
    path = path or (MODELS/(wid+".glb"))
    slug = slug or wid
    doc,binary=read_glb(path)
    triangles=[]; all_points=[]
    mats=doc.get("materials",[])
    for node in doc.get("nodes",[]):
        if "mesh" not in node: continue
        mesh=doc["meshes"][node["mesh"]]; trans=node.get("translation",[0,0,0])
        for prim in mesh.get("primitives",[]):
            pos=accessor(doc,binary,prim["attributes"]["POSITION"])
            norms=accessor(doc,binary,prim["attributes"]["NORMAL"]) if "NORMAL" in prim["attributes"] else [(0,1,0)]*len(pos)
            inds=accessor(doc,binary,prim["indices"]) if "indices" in prim else [(i,) for i in range(len(pos))]
            mi=prim.get("material",0); pbr=mats[mi].get("pbrMetallicRoughness",{}) if mi<len(mats) else {}
            base=pbr.get("baseColorFactor",[.3,.4,.45,1])
            verts=[(v[0]+trans[0],v[1]+trans[1],v[2]+trans[2]) for v in pos]
            for i in range(0,len(inds)-2,3):
                ids=[inds[i][0],inds[i+1][0],inds[i+2][0]]
                pts=[verts[k] for k in ids]; ns=[norms[k] for k in ids]
                normal=tuple(sum(n[j] for n in ns)/3 for j in range(3))
                light=max(.20, .34 + .66*max(0.0, sum(normal[j]*v for j,v in enumerate((-.35,.82,.44)))))
                color=[max(0,min(255,int(c*light*255))) for c in base[:3]]
                depth=sum(p[0]+p[1]*.8+p[2] for p in pts)/3
                triangles.append((depth,pts,"#%02x%02x%02x"%tuple(color)))
                all_points.extend(pts)
    if not triangles: raise ValueError(f"No mesh geometry in {path}")
    project=lambda p: ((p[0]-p[2])*.7071,(p[0]+p[2])*.4082-p[1]*.8165)
    projected=[project(p) for p in all_points]
    minx=min(p[0] for p in projected); maxx=max(p[0] for p in projected)
    miny=min(p[1] for p in projected); maxy=max(p[1] for p in projected)
    scale=min(690/max(maxx-minx,.01),360/max(maxy-miny,.01))
    cx=450-(minx+maxx)*.5*scale; cy=340-(miny+maxy)*.5*scale
    body=[]
    for depth,pts,color in sorted(triangles,key=lambda x:x[0]):
        q=[project(p) for p in pts]
        xy=" ".join(f"{cx+x*scale:.1f},{cy+y*scale:.1f}" for x,y in q)
        body.append(f'<polygon points="{xy}" fill="{color}" stroke="#111c27" stroke-width="0.7" stroke-linejoin="round"/>')
    svg='''<svg xmlns="http://www.w3.org/2000/svg" width="900" height="560" viewBox="0 0 900 560">
<defs><linearGradient id="bg" x2="0" y2="1"><stop stop-color="#1a2c3b"/><stop offset="1" stop-color="#09121c"/></linearGradient><radialGradient id="halo"><stop stop-color="#2c91a0" stop-opacity=".30"/><stop offset="1" stop-color="#2c91a0" stop-opacity="0"/></radialGradient></defs>
<rect width="900" height="560" rx="24" fill="url(#bg)"/><ellipse cx="450" cy="285" rx="390" ry="250" fill="url(#halo)"/>
<g stroke="#6c8a9a" stroke-opacity=".13" stroke-width="1">'''+''.join(f'<path d="M {x} 70 V 490"/>' for x in range(60,900,60))+''.join(f'<path d="M 40 {y} H 860"/>' for y in range(70,500,40))+'''</g>
<ellipse cx="450" cy="440" rx="320" ry="24" fill="#02070c" opacity=".55"/>
'''+''.join(body)+f'''<text x="52" y="70" fill="#d5a45a" font-family="Arial,sans-serif" font-size="17" letter-spacing="4">BLACK TIDE / WEAPON FORGE</text>
<text x="52" y="510" fill="#f2f6f7" font-family="Arial,sans-serif" font-size="28" font-weight="700">{title}</text>
<text x="52" y="536" fill="#9bb1bd" font-family="Arial,sans-serif" font-size="14">{subtitle}</text>
<text x="846" y="520" text-anchor="end" fill="#d5a45a" font-family="Arial,sans-serif" font-size="14">{wid}</text></svg>'''
    OUT.mkdir(parents=True,exist_ok=True); (OUT/(slug+".svg")).write_text(svg,encoding="utf-8")

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    models = []
    for wid, (title, subtitle) in FEATURED.items():
        path = MODELS / (wid + ".glb")
        if path.is_file():
            render(wid, title, subtitle, path)
            models.append((wid, title, subtitle, wid))
    for path in sorted(MODELS.glob("BT-*.glb")):
        wid = path.stem
        if wid in FEATURED:
            continue
        title = wid
        subtitle = "BLACK TIDE · оригинальная геометрия WeaponForge"
        render(wid, title, subtitle, path)
        models.append((wid, title, subtitle, wid))
    for path in sorted((MODELS / "attachments").glob("*.glb")):
        slug = "ATT-" + path.stem
        title = path.stem.replace("_", " ").upper()
        subtitle = "Оригинальный оружейный обвес BLACK TIDE"
        render(title, title, subtitle, path, slug)
        models.append((slug, title, subtitle, slug))
    cards = []
    for wid, title, subtitle, slug in models:
        glb = ("attachments/" + slug[4:] + ".glb") if slug.startswith("ATT-") else (wid + ".glb")
        cards.append(f'<article><a href="viewer.html?model=../{glb}"><img loading="lazy" src="{slug}.svg" alt="BLACK TIDE {title} model preview"></a><h2>{title}</h2><p>{subtitle}</p><a class="open" href="viewer.html?model=../{glb}">Открыть интерактивную 3D-модель</a> <a class="open" href="../{glb}" download>GLB-модель</a></article>')
    viewer = """<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>BLACK TIDE — Interactive Weapon Viewer</title>
<script type="module" src="https://ajax.googleapis.com/ajax/libs/model-viewer/4.0.0/model-viewer.min.js"></script>
<style>
*{box-sizing:border-box}html,body{margin:0;min-height:100%;background:#07111a;color:#eaf2f4;font:16px/1.5 system-ui,sans-serif}
main{max-width:1180px;margin:auto;padding:18px}header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 0 16px}
h1{font-size:clamp(18px,3vw,26px);letter-spacing:.08em;color:#e6b96f;margin:0}
a{color:#69d7d0;text-decoration:none;border:1px solid #347a7c;border-radius:8px;padding:8px 12px}
.viewer{height:min(72vh,760px);min-height:420px;border:1px solid #294454;border-radius:18px;overflow:hidden;background:radial-gradient(ellipse at 50% 40%,#234b5b 0%,#102633 42%,#07111a 100%)}
model-viewer{width:100%;height:100%;--poster-color:transparent;--progress-bar-color:#e4b66b;--progress-mask:#0b1822}
footer{color:#9cb1bc;font-size:13px;padding:14px 2px}
@media(max-width:600px){main{padding:10px}.viewer{height:70vh;min-height:360px}header{align-items:flex-start;flex-direction:column}}
</style></head><body><main><header><h1>BLACK TIDE / WEAPON FORGE</h1><a href="index.html">← Каталог моделей</a></header>
<div class="viewer"><model-viewer id="model" camera-controls touch-action="pan-y" auto-rotate auto-rotate-delay="1200"
rotation-per-second="18deg" shadow-intensity="1.15" shadow-softness="0.85" exposure="1.15"
environment-image="neutral" tone-mapping="commerce" camera-orbit="35deg 68deg auto"
min-camera-orbit="auto 12deg auto" max-camera-orbit="auto 168deg auto"
interaction-prompt="auto" loading="eager" reveal="auto"></model-viewer></div>
<footer>Реальная геометрия GLB · PBR-материалы · Управление вращением и масштабом касанием или мышью.</footer>
</main><script>
const params=new URLSearchParams(location.search),src=params.get("model");
if(src&&/^(\.\.\/)+(BT-[A-Z0-9]+\.glb|attachments\/[a-z0-9_]+\.glb)$/.test(src)){document.querySelector("#model").src=src;}
else{document.querySelector("footer").textContent="Модель не указана или путь некорректен. Вернитесь в каталог и выберите оружие.";}
</script></body></html>"""
    (OUT / "viewer.html").write_text(viewer, encoding="utf-8")
    texture_manifest = json.loads((MODELS / "textures" / "manifest.json").read_text(encoding="utf-8"))
    texture_cards = []
    for material, maps in texture_manifest["materials"].items():
        title = material.replace("_", " ").upper()
        links = " ".join('<a class="open" href="../textures/' + filename + '">' + kind.upper() + '</a>' for kind, filename in maps.items())
        texture_cards.append('<article><img loading="lazy" src="../textures/' + maps["albedo"] + '" alt="' + title + ' albedo texture"><h2>' + title + '</h2><p>512×512 · PBR material maps</p>' + links + '</article>')
    texture_section = '<section class="textures"><h2>ОРИГИНАЛЬНЫЕ PBR-МАТЕРИАЛЫ · 512×512</h2><div class="grid">' + "".join(texture_cards) + '</div></section>'
    page = '''<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>BLACK TIDE — 3D Model Preview</title><style>
*{box-sizing:border-box}body{margin:0;background:#09121c;color:#edf3f5;font:16px/1.5 system-ui,sans-serif}header{padding:42px max(24px,calc((100vw - 1200px)/2));background:linear-gradient(115deg,#142838,#0a121b);border-bottom:1px solid #284353}h1{margin:0;color:#e3b66b;letter-spacing:.08em}header p{max-width:760px;color:#a9bdc7}.grid{max-width:1200px;margin:30px auto;padding:0 20px;display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:22px}article{background:#101f2b;border:1px solid #284353;border-radius:16px;overflow:hidden;padding-bottom:18px}img{display:block;width:100%;height:auto;background:#102331}h2,p,.open{margin-left:18px;margin-right:18px}h2{margin-bottom:4px;color:#e6b96f}article p{margin-top:0;color:#9eb2bc;font-size:14px}.open{display:inline-block;color:#65d5d0;text-decoration:none;border:1px solid #327a7d;border-radius:7px;padding:7px 12px}section.textures>h2{max-width:1200px;margin:48px auto 0;padding:0 20px;color:#e3b66b;letter-spacing:.04em}.textures .grid{margin-top:16px}footer{max-width:1200px;margin:20px auto;padding:20px;color:#8298a4;font-size:13px}</style></head><body><header><h1>BLACK TIDE / ОРУЖЕЙНАЯ ЛАБОРАТОРИЯ</h1><p>Оригинальные модели WeaponForge. Изометрические 3D-превью построены по геометрии GLB без сторонних моделей и внешних библиотек.</p></header><main class="grid">'''+''.join(cards)+'''</main>'''+texture_section+'''<footer>BLACK TIDE · Original Geometry · GLB / glTF 2.0 · %d моделей</footer></body></html>''' % len(models)
    (OUT / "index.html").write_text(page, encoding="utf-8")
    print("BLACK TIDE MODEL PREVIEWS GENERATED: %d" % len(models))
if __name__=="__main__": main()