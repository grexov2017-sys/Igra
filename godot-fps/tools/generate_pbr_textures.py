#!/usr/bin/env python3
"""Generate original deterministic PBR texture sets for BLACK TIDE WeaponForge."""
from __future__ import annotations
import math, random, struct, zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets/models/generated/textures"
SIZE = 512
MATERIALS = {
    "blackened_steel": ((48, 65, 73), 0.30, 0.88, 17),
    "composite_polymer": ((19, 30, 38), 0.72, 0.08, 29),
    "tide_cerakote": ((28, 91, 94), 0.34, 0.56, 41),
    "amber_markings": ((166, 102, 39), 0.39, 0.50, 53),
}

def png(path, pixels, channels=3):
    raw = b"".join(b"\x00" + bytes(pixels[y*SIZE*channels:(y+1)*SIZE*channels]) for y in range(SIZE))
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag+data) & 0xffffffff)
    header = struct.pack(">IIBBBBB", SIZE, SIZE, 8, 2 if channels == 3 else 0, 0, 0, 0)
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    manifest = {}
    for name, (base, rough, metal, seed) in MATERIALS.items():
        rng = random.Random(seed)
        albedo, roughness, metallic, normal, metallic_roughness = [], [], [], [], []
        phases = [rng.random()*math.tau for _ in range(8)]
        for y in range(SIZE):
            for x in range(SIZE):
                u, v = x/SIZE, y/SIZE
                grain = rng.uniform(-8, 8) + 3*math.sin(y*.19+phases[0]) + 2*math.sin(x*.07+phases[1])
                # Fine anisotropic machining lines and subtle stamped panel seams.
                seam = -18 if (x % 128 in (0,1) or y % 128 in (0,1)) else 0
                micro = 2.5*math.sin(x*.91+phases[2])*math.sin(y*.67+phases[3])
                panel = 1.0 if ((x//64 + y//64) % 2) else -1.0
                value = grain + seam + micro + panel*1.8
                for c in base: albedo.append(max(0,min(255,int(c+value))))
                r = max(0,min(255,int((rough + .035*math.sin(x*.035)*math.cos(y*.041))*255)))
                m = max(0,min(255,int((metal + .025*math.sin(x*.021+y*.013))*255)))
                roughness.extend((r,r,r)); metallic.extend((m,m,m))
                # glTF packs roughness into G and metallic into B; R remains full-strength AO.
                metallic_roughness.extend((255, r, m))
                nx = int(128 + 12*math.sin(x*.11+phases[4]) + 4*math.sin(y*.27))
                ny = int(128 + 10*math.cos(y*.09+phases[5]) + 3*math.sin(x*.23))
                normal.extend((max(0,min(255,nx)),max(0,min(255,ny)),252))
        files = {
            "albedo": f"{name}_albedo.png",
            "roughness": f"{name}_roughness.png",
            "metallic": f"{name}_metallic.png",
            "normal": f"{name}_normal.png",
            "metallic_roughness": f"{name}_metallic_roughness.png",
        }
        png(OUT/files["albedo"], albedo)
        png(OUT/files["roughness"], roughness)
        png(OUT/files["metallic"], metallic)
        png(OUT/files["normal"], normal)
        png(OUT/files["metallic_roughness"], metallic_roughness)
        manifest[name] = files
    import json
    (OUT/"manifest.json").write_text(json.dumps({"generator":"BLACK TIDE Procedural PBR Forge","resolution":SIZE,"materials":manifest},indent=2),encoding="utf-8")
    print("BLACK TIDE PBR TEXTURES GENERATED: %d materials, %d maps, %dx%d" % (len(MATERIALS),len(MATERIALS)*5,SIZE,SIZE))

if __name__ == "__main__":
    main()
