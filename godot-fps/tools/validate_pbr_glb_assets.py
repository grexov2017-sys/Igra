#!/usr/bin/env python3
"""Validate every generated BLACK TIDE GLB PBR reference and external texture."""
from __future__ import annotations

import json
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT / "assets/models/generated"
TEXTURES = MODELS / "textures"


def read_glb(path: Path) -> dict:
    raw = path.read_bytes()
    if len(raw) < 20 or raw[:4] != b"glTF":
        raise ValueError(f"{path}: invalid GLB header")
    version, total = struct.unpack_from("<II", raw, 4)
    if version != 2 or total != len(raw):
        raise ValueError(f"{path}: invalid GLB version or declared length")
    json_length, chunk_type = struct.unpack_from("<I4s", raw, 12)
    if chunk_type != b"JSON":
        raise ValueError(f"{path}: JSON chunk missing")
    return json.loads(raw[20:20 + json_length])


def texture_source(doc: dict, texture_index: int, path: Path, label: str) -> None:
    textures = doc.get("textures", [])
    images = doc.get("images", [])
    if not 0 <= texture_index < len(textures):
        raise ValueError(f"{path}: {label} texture index {texture_index} is invalid")
    source = textures[texture_index].get("source")
    if not isinstance(source, int) or not 0 <= source < len(images):
        raise ValueError(f"{path}: {label} image source is invalid")
    uri = images[source].get("uri", "")
    if not uri:
        raise ValueError(f"{path}: {label} image URI missing")
    image_path = (path.parent / uri).resolve()
    if not image_path.is_file():
        raise ValueError(f"{path}: missing {label} image {uri}")
    raw = image_path.read_bytes()
    if raw[:8] != bytes((137, 80, 78, 71, 13, 10, 26, 10)) or len(raw) < 24:
        raise ValueError(f"{path}: invalid PNG {uri}")
    width, height = struct.unpack_from(">II", raw, 16)
    if (width, height) != (2048, 2048):
        raise ValueError(f"{path}: {uri} is {width}x{height}, expected 2048x2048")


def validate(path: Path) -> None:
    doc = read_glb(path)
    materials = doc.get("materials", [])
    if len(materials) != 4:
        raise ValueError(f"{path}: expected four original PBR materials, got {len(materials)}")
    for material in materials:
        name = material.get("name", "<unnamed>")
        pbr = material.get("pbrMetallicRoughness", {})
        slots = (
            ("albedo", pbr.get("baseColorTexture")),
            ("normal", material.get("normalTexture")),
            ("metallic-roughness", pbr.get("metallicRoughnessTexture")),
            ("occlusion", material.get("occlusionTexture")),
        )
        for label, slot in slots:
            if not isinstance(slot, dict) or "index" not in slot:
                raise ValueError(f"{path}: {name} has no {label} texture")
            texture_source(doc, int(slot["index"]), path, f"{name}/{label}")
    if path.parent == MODELS and path.name.startswith("BT-") and path.name not in {"BT-XR01.glb", "BT-XR02.glb", "BT-XR03.glb"}:
        node_names = {str(node.get("name", "")) for node in doc.get("nodes", [])}
        if path.name.startswith("BT-BL"):
            required_parts = {"Blade_TaperedCore", "Blade_Grip_Wrap_00", "Blade_Guard_Collar"}
        else:
            required_parts = {"Receiver_SidePlate_L", "Receiver_SidePlate_R", "Receiver_T25_L_00", "EjectionPort_Recess", "FireSelector_Lever"}
            # Sniper rifles intentionally use a different grip/stock treatment.
            # Other weapon families expose left/right checkering as separate ribs.
            if not path.name.startswith("BT-SR"):
                required_parts.update({"Grip_Checkering_L", "Grip_Checkering_R"})
        missing = sorted(required_parts - node_names)
        # Tactile grip detail may be authored as checkering or as the
        # separate reinforced rib family used by the current WeaponForge pass.
        # Validate real left/right geometry without requiring one naming variant.
        for side in ("L", "R"):
            checkering = f"Grip_Checkering_{side}"
            reinforced_ribs = f"Grip_Rib_{side}_"
            has_checkering = any(name == checkering or name.startswith(checkering + "_") for name in node_names)
            has_reinforced_ribs = sum(1 for name in node_names if name.startswith(reinforced_ribs)) >= 3
            if checkering in missing and (has_checkering or has_reinforced_ribs):
                missing.remove(checkering)
        if missing:
            raise ValueError(f"{path}: missing authored weapon construction details: {missing}")


def main() -> None:
    manifest = json.loads((MODELS / "manifest.json").read_text(encoding="utf-8"))
    paths = sorted(MODELS.glob("BT-*.glb")) + sorted((MODELS / "attachments").glob("*.glb"))
    expected = int(manifest.get("total", 0))
    if expected != 148 or len(paths) != expected:
        raise ValueError(f"Expected {expected}/148 generated GLBs, found {len(paths)}")
    for path in paths:
        validate(path)
    print(f"BLACK TIDE PBR GLB VALIDATION PASSED: {len(paths)} models, 4 PBR materials each, all texture files resolved")
    

if __name__ == "__main__":
    main()
