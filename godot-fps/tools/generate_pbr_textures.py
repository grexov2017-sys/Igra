#!/usr/bin/env python3
"""Generate original high-resolution BLACK TIDE PBR material sets.

The generator is deterministic and fully procedural. It uses NumPy for layered
surface synthesis and a small PNG writer so CI does not depend on Pillow.
"""
from __future__ import annotations

import json
import math
import struct
import zlib
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets/models/generated/textures"
SIZE = 2048
MATERIALS = {
    "blackened_steel": ((48, 65, 73), 0.30, 0.88, 17, "machined"),
    "composite_polymer": ((19, 30, 38), 0.72, 0.08, 29, "polymer"),
    "tide_cerakote": ((28, 91, 94), 0.34, 0.56, 41, "ceramic"),
    "amber_markings": ((166, 102, 39), 0.39, 0.50, 53, "paint"),
    "operator_fabric": ((48, 59, 48), 0.91, 0.04, 67, "polymer"),
    "operator_armor": ((24, 34, 36), 0.58, 0.48, 71, "ceramic"),
    "operator_polymer": ((13, 19, 22), 0.78, 0.08, 79, "polymer"),
    "operator_webbing": ((38, 43, 31), 0.94, 0.02, 83, "fabric"),
}


def png(path: Path, pixels: np.ndarray) -> None:
    pixels = np.ascontiguousarray(pixels, dtype=np.uint8)
    if pixels.ndim == 2:
        pixels = pixels[:, :, None]
    height, width, channels = pixels.shape
    if channels not in (1, 3):
        raise ValueError(f"Unsupported PNG channel count: {channels}")
    raw = b"".join(b"\x00" + pixels[y].tobytes() for y in range(height))

    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xffffffff)

    header = struct.pack(">IIBBBBB", width, height, 8, 0 if channels == 1 else 2, 0, 0, 0)
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(raw, 6)) + chunk(b"IEND", b""))


def make_maps(name: str, base: tuple[int, int, int], rough: float, metal: float, seed: int, kind: str) -> dict[str, np.ndarray]:
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32)
    phase = rng.uniform(0.0, math.tau, size=12).astype(np.float32)
    fine = rng.normal(0.0, 1.0, (SIZE, SIZE)).astype(np.float32)
    broad = (np.sin(x * 0.008 + phase[0]) * np.sin(y * 0.011 + phase[1])).astype(np.float32)
    grain = (np.sin(y * 0.31 + phase[2]) * 2.8 + np.sin(y * 0.91 + phase[3]) * 1.1 + np.sin(x * 0.047 + phase[4]) * 1.5)
    machining = np.sin(x * 0.72 + phase[5]) * np.sin(y * 0.075 + phase[6]) * 1.7
    tile_x = np.minimum(x % 512, 511 - (x % 512))
    tile_y = np.minimum(y % 512, 511 - (y % 512))
    edge_distance = np.minimum(tile_x, tile_y)
    edge_wear = np.clip(1.0 - edge_distance / 12.0, 0.0, 1.0)
    seams = np.where(((x.astype(np.int32) % 512) < 2) | ((y.astype(np.int32) % 512) < 2), 1.0, 0.0)
    pits = np.clip(-fine * 0.5 - 1.0, 0.0, 3.0)
    if kind == "fabric":
        weave = np.sin(x * 1.15 + phase[7]) * np.sin(y * 1.15 + phase[8]) * 2.2
        detail = weave - edge_wear * 1.8
        rough_detail = 0.055 * np.sin(x * 0.13) * np.cos(y * 0.11)
        metal_detail = np.zeros_like(detail)
        height = weave * 0.7 + fine * 0.12
    elif kind == "polymer":
        micro = np.sin(x * 0.83 + phase[7]) * np.sin(y * 0.79 + phase[8]) * 2.7
        detail = micro - edge_wear * 2.4
        rough_detail = 0.11 * np.sin(x * 0.19) * np.cos(y * 0.17)
        metal_detail = np.zeros_like(detail)
        height = micro * 0.55 + fine * 0.18
    elif kind == "ceramic":
        flake = np.sin(x * 0.37 + phase[7]) * np.sin(y * 0.41 + phase[8]) * 1.9
        detail = flake - edge_wear * 7.0
        rough_detail = 0.045 * np.sin(x * 0.08 + y * 0.06)
        metal_detail = edge_wear * 0.035
        height = flake * 0.6 + fine * 0.15
    elif kind == "paint":
        detail = -edge_wear * 11.0 + np.sin(x * 0.48 + phase[7]) * 1.5
        rough_detail = edge_wear * 0.08
        metal_detail = -edge_wear * 0.08
        height = edge_wear * 0.8 + fine * 0.2
    else:
        detail = grain + machining + pits - edge_wear * 5.0
        rough_detail = 0.055 * np.sin(x * 0.035 + phase[9]) * np.cos(y * 0.041 + phase[10])
        metal_detail = edge_wear * 0.035
        height = grain * 0.32 + machining * 0.5 + fine * 0.38

    variation = detail + broad * 4.0 + fine * 0.8 - seams * 17.0
    albedo = np.stack([np.clip(channel + variation, 0, 255) for channel in base], axis=-1).astype(np.uint8)
    roughness = np.clip((rough + rough_detail + rng.normal(0, 0.012, (SIZE, SIZE))) * 255, 0, 255).astype(np.uint8)
    metallic = np.clip((metal + metal_detail + rng.normal(0, 0.008, (SIZE, SIZE))) * 255, 0, 255).astype(np.uint8)

    dx = np.gradient(height, axis=1)
    dy = np.gradient(height, axis=0)
    nx = np.clip(128.0 - dx * 5.5, 0, 255).astype(np.uint8)
    ny = np.clip(128.0 - dy * 5.5, 0, 255).astype(np.uint8)
    normal = np.stack((nx, ny, np.full((SIZE, SIZE), 250, dtype=np.uint8)), axis=-1)

    occlusion = np.clip(255.0 - seams * 74.0 - pits * 8.0 - edge_wear * 15.0, 0, 255).astype(np.uint8)
    metallic_roughness = np.stack((occlusion, roughness, metallic), axis=-1)
    return {
        "albedo": albedo,
        "roughness": roughness,
        "metallic": metallic,
        "normal": normal,
        "ao": occlusion,
        "metallic_roughness": metallic_roughness,
    }


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    manifest: dict[str, dict[str, str]] = {}
    for name, (base, rough, metal, seed, kind) in MATERIALS.items():
        maps = make_maps(name, base, rough, metal, seed, kind)
        files: dict[str, str] = {}
        for map_name, pixels in maps.items():
            filename = f"{name}_{map_name}.png"
            png(OUT / filename, pixels)
            files[map_name] = filename
        manifest[name] = files
    (OUT / "manifest.json").write_text(
        json.dumps({
            "generator": "BLACK TIDE SurfaceLab — deterministic layered PBR forge",
            "resolution": [SIZE, SIZE],
            "maps": ["BaseColor", "Normal", "Roughness", "Metallic", "AO", "MetallicRoughness"],
            "materials": manifest,
        }, indent=2),
        encoding="utf-8",
    )
    print(f"BLACK TIDE PBR TEXTURES GENERATED: {len(MATERIALS)} materials, {len(MATERIALS) * 6} maps, {SIZE}x{SIZE}")


if __name__ == "__main__":
    main()
