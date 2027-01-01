import math
import struct
import zlib
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "assets" / "models" / "generated" / "characters" / "textures"
OUT.mkdir(parents=True, exist_ok=True)
SIZE = 2048

def png(path, rows):
    raw = b"".join(b"\x00" + row for row in rows)
    compressed = zlib.compress(raw, 6)
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xffffffff)
    data = b"\x89PNG\r\n\x1a\n"
    data += chunk(b"IHDR", struct.pack(">2I5B", SIZE, SIZE, 8, 2, 0, 0, 0))
    data += chunk(b"IDAT", compressed) + chunk(b"IEND", b"")
    path.write_bytes(data)

albedo_rows=[]
normal_rows=[]
rough_rows=[]
for y in range(SIZE):
    albedo=bytearray(SIZE*3)
    normal=bytearray(SIZE*3)
    rough=bytearray(SIZE*3)
    for x in range(SIZE):
        # Fine, non-repeating micro-pore modulation at a 2K texel scale.
        n = math.sin(x*0.173 + math.sin(y*0.071)*2.1) * math.cos(y*0.151 + math.sin(x*0.047))
        pore = 2 if n > 0.88 else (-2 if n < -0.88 else 0)
        i=x*3
        v=244+pore
        albedo[i:i+3]=bytes((v, v, v))
        nx=int(128 + n*7.0)
        ny=int(128 + math.sin(x*0.093-y*0.117)*5.0)
        normal[i:i+3]=bytes((max(0,min(255,nx)),max(0,min(255,ny)),253))
        rv=int(max(0,min(255, 116 + n*13 + math.sin(x*0.021)*5)))
        rough[i:i+3]=bytes((rv,rv,rv))
    albedo_rows.append(albedo)
    normal_rows.append(normal)
    rough_rows.append(rough)
png(OUT/"skin_pore_albedo_2k.png", albedo_rows)
png(OUT/"skin_pore_normal_2k.png", normal_rows)
png(OUT/"skin_roughness_2k.png", rough_rows)
print("BLACK TIDE 2K SKIN PBR TEXTURES GENERATED")
