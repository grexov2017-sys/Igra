import math
import struct
import zlib
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "assets" / "models" / "generated" / "characters" / "textures"
OUT.mkdir(parents=True, exist_ok=True)
SIZE = 2048
SKIN_TINTS = {
    "vector": (0.42, 0.26, 0.19),
    "ghost": (0.72, 0.58, 0.48),
    "falcon": (0.56, 0.39, 0.27),
    "bastion": (0.32, 0.21, 0.15),
}

def png(path, rows):
    raw = b"".join(b"\x00" + row for row in rows)
    compressed = zlib.compress(raw, 6)
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xffffffff)
    data = b"\x89PNG\r\n\x1a\n"
    data += chunk(b"IHDR", struct.pack(">2I5B", SIZE, SIZE, 8, 2, 0, 0, 0))
    data += chunk(b"IDAT", compressed) + chunk(b"IEND", b"")
    path.write_bytes(data)

albedo_rows = {name: [] for name in SKIN_TINTS}
normal_rows = []
rough_rows = []
for y in range(SIZE):
    albedo = {name: bytearray(SIZE * 3) for name in SKIN_TINTS}
    normal = bytearray(SIZE * 3)
    rough = bytearray(SIZE * 3)
    for x in range(SIZE):
        n = math.sin(x*0.173 + math.sin(y*0.071)*2.1) * math.cos(y*0.151 + math.sin(x*0.047))
        pore = 1.0 + (0.012 if n > 0.88 else (-0.012 if n < -0.88 else 0.0))
        i = x * 3
        for name, tint in SKIN_TINTS.items():
            albedo[name][i:i+3] = bytes(max(0, min(255, int(channel * 255 * pore))) for channel in tint)
        nx = int(128 + n * 7.0)
        ny = int(128 + math.sin(x*0.093-y*0.117)*5.0)
        normal[i:i+3] = bytes((max(0,min(255,nx)), max(0,min(255,ny)), 253))
        rv = int(max(0,min(255, 116 + n*13 + math.sin(x*0.021)*5)))
        rough[i:i+3] = bytes((rv,rv,rv))
    for name in SKIN_TINTS:
        albedo_rows[name].append(albedo[name])
    normal_rows.append(normal)
    rough_rows.append(rough)

for name, rows in albedo_rows.items():
    png(OUT / f"skin_{name}_albedo_2k.png", rows)
png(OUT / "skin_pore_normal_2k.png", normal_rows)
png(OUT / "skin_roughness_2k.png", rough_rows)
print("BLACK TIDE FOUR 2K SKIN ALBEDOS, PORE NORMAL AND ROUGHNESS GENERATED")
