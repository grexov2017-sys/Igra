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
                # Layered microstructure: directional machining, fine pitting, panel seams,
                # coating wear and material-specific grain. All maps are authored locally.
                directional = math.sin(y * .31 + phases[0]) * 3.2 + math.sin(y * .87 + phases[1]) * 1.4
                cross_grain = math.sin(x * .045 + phases[2]) * 1.7
                machining = math.sin(x * .72 + phases[3]) * math.sin(y * .09 + phases[4]) * 1.8
                seam = -20 if (x % 128 in (0, 1) or y % 128 in (0, 1)) else 0
                edge_distance = min(x % 128, 127 - (x % 128), y % 128, 127 - (y % 128))
                edge_wear = max(0.0, 1.0 - edge_distance / 5.0)
                pits = rng.uniform(-3.5, 3.5)
                if name == "composite_polymer":
                    stipple = 2.8 * math.sin(x * .83 + phases[5]) * math.sin(y * .79 + phases[6])
                    material_detail = stipple - 2.0 * edge_wear
                    rough_detail = .10 * (0.5 + 0.5 * math.sin(x * .19) * math.cos(y * .17))
                    metal_detail = 0.0
                elif name == "tide_cerakote":
                    ceramic_flake = 1.8 * math.sin(x * .37 + phases[5]) * math.sin(y * .41 + phases[6])
                    material_detail = ceramic_flake - 8.0 * edge_wear
                    rough_detail = .045 * math.sin(x * .08 + y * .06)
                    metal_detail = .035 * edge_wear
                elif name == "amber_markings":
                    material_detail = -10.0 * edge_wear + 1.5 * math.sin(x * .48 + phases[5])
                    rough_detail = .08 * edge_wear
                    metal_detail = -.08 * edge_wear
                else:
                    material_detail = directional + cross_grain + machining + pits - 5.0 * edge_wear
                    rough_detail = .055 * math.sin(x * .035 + phases[6]) * math.cos(y * .041 + phases[7])
                    metal_detail = .035 * edge_wear
                value = directional + cross_grain + machining + material_detail + seam + pits
                for c in base:
                    albedo.append(max(0, min(255, int(c + value))))
                r = max(0, min(255, int((rough + rough_detail + rng.uniform(-.012, .012)) * 255)))
                m = max(0, min(255, int((metal + metal_detail + rng.uniform(-.008, .008)) * 255)))
                roughness.extend((r, r, r)); metallic.extend((m, m, m))
                # glTF metallic-roughness convention: AO in R, roughness in G, metalness in B.
                metallic_roughness.extend((255, r, m))
                nx = int(128 + 15 * math.sin(x * .11 + phases[4]) + 5 * math.sin(y * .27 + phases[5]))
                ny = int(128 + 12 * math.cos(y * .09 + phases[6]) + 4 * math.sin(x * .23 + phases[7]))
                normal.extend((max(0, min(255, nx)), max(0, min(255, ny)), 250))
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
    (OUT/"manifest.json").write_text(json.dumps({"generator":"BLACK TIDE SurfaceLab — layered material microstructure forge","resolution":SIZE,"materials":manifest},indent=2),encoding="utf-8")
    print("BLACK TIDE PBR TEXTURES GENERATED: %d materials, %d maps, %dx%d" % (len(MATERIALS),len(MATERIALS)*5,SIZE,SIZE))

if __name__ == "__main__":
    main()
