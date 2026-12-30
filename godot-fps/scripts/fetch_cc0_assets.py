#!/usr/bin/env python3
"""Fetch CC0 assets from Poly Haven; cache downloads and keep the game runnable offline."""
from __future__ import annotations
import json
import os
import re
import shutil
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".asset-cache"
MODELS = ROOT / "assets" / "models"
TEXTURES = ROOT / "assets" / "textures"
API = "https://api.polyhaven.com"
UA = "BLACK-TIDE-CC0-AssetFetcher/1.0 (GitHub Actions)"
TIMEOUT = 35

def request(url: str):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=TIMEOUT) as response:
        return response.read()

def safe_name(value: str) -> str:
    return re.sub(r"[^a-zA-Z0-9_.-]+", "-", value).strip("-")[:100] or "asset"

def cached_download(url: str, target: Path) -> bool:
    target.parent.mkdir(parents=True, exist_ok=True)
    cache_file = CACHE / (safe_name(target.name) + ".download")
    try:
        if not cache_file.exists() or cache_file.stat().st_size == 0:
            data = request(url)
            if not data:
                return False
            cache_file.parent.mkdir(parents=True, exist_ok=True)
            cache_file.write_bytes(data)
        if cache_file.stat().st_size:
            shutil.copyfile(cache_file, target)
            return True
    except Exception as exc:
        print(f"[asset fallback] {url}: {exc}", file=sys.stderr)
    return False

def asset_ids(kind: str) -> list[str]:
    try:
        payload = json.loads(request(f"{API}/assets?type={kind}"))
        return sorted(payload.keys()) if isinstance(payload, dict) else []
    except Exception as exc:
        print(f"[asset fallback] Poly Haven {kind} catalog unavailable: {exc}")
        return []

def flatten_files(node, prefix=""):
    if isinstance(node, dict):
        if isinstance(node.get("url"), str) and isinstance(node.get("name"), str):
            yield node
        for key, value in node.items():
            yield from flatten_files(value, f"{prefix}/{key}")
    elif isinstance(node, list):
        for value in node:
            yield from flatten_files(value, prefix)

def fetch_models():
    ids = asset_ids("models")
    # Prefer binary glTF when a CC0 Poly Haven model exposes one; keep a strict allow-list.
    for asset_id in ids[:80]:
        try:
            files = json.loads(request(f"{API}/files/{asset_id}"))
            candidates = [x for x in flatten_files(files) if x.get("url", "").lower().split("?")[0].endswith(".glb")]
            if not candidates:
                continue
            chosen = sorted(candidates, key=lambda x: ("2k" not in str(x).lower(), len(x.get("url", ""))))[0]
            filename = safe_name(asset_id) + ".glb"
            if cached_download(chosen["url"], MODELS / filename):
                print(f"[CC0 model] {asset_id} -> {filename}")
                return
        except Exception as exc:
            print(f"[asset fallback] model {asset_id}: {exc}", file=sys.stderr)
    print("[asset fallback] no binary GLB found in Poly Haven catalog; procedural scene assets remain enabled")

def fetch_textures():
    ids = asset_ids("textures")
    # A small balanced set of CC0 2K PBR surfaces; Poly Haven assets are CC0.
    preferred = [x for x in ids if any(k in x.lower() for k in ("concrete", "asphalt", "metal", "road", "plaster", "gravel"))]
    for asset_id in preferred[:8]:
        try:
            files = json.loads(request(f"{API}/files/{asset_id}"))
            flattened = list(flatten_files(files))
            for role in ("Diffuse", "Color", "nor_gl", "Rough", "Metal"):
                options = [x for x in flattened if role.lower() in (str(x.get("name", "")) + str(x.get("url", ""))).lower() and "2k" in (str(x.get("name", "")) + str(x.get("url", ""))).lower()]
                if not options:
                    options = [x for x in flattened if role.lower() in (str(x.get("name", "")) + str(x.get("url", ""))).lower()]
                if options:
                    item = sorted(options, key=lambda x: len(x.get("url", "")))[0]
                    ext = Path(item["url"].split("?")[0]).suffix or ".png"
                    cached_download(item["url"], TEXTURES / f"{safe_name(asset_id)}_{role.lower()}{ext}")
            print(f"[CC0 PBR] {asset_id} (2K where offered)")
        except Exception as exc:
            print(f"[asset fallback] texture {asset_id}: {exc}", file=sys.stderr)

def main():
    MODELS.mkdir(parents=True, exist_ok=True)
    TEXTURES.mkdir(parents=True, exist_ok=True)
    fetch_models()
    fetch_textures()
    print(f"Asset scan: {len(list(MODELS.glob('*.glb')))} GLB, {len(list(TEXTURES.iterdir()))} texture files")
    # Asset availability is optional; the procedural fallback is part of the game.
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
