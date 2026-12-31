#!/usr/bin/env python3
"""Fetch the pinned Godot Google Play Billing 3.3.0 Android AARs."""

from __future__ import annotations

import hashlib
import io
import urllib.request
import zipfile
from pathlib import Path, PurePosixPath

URL = "https://github.com/godot-sdk-integrations/godot-google-play-billing/releases/download/3.3.0/godot-google-play-billing.zip"
SHA256 = "20d75623d6f337f08d8283c83098b73678d5f575e39247af5a8eb80588b18568"
ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "addons" / "GodotGooglePlayBilling" / "bin"


def main() -> None:
    request = urllib.request.Request(
        URL,
        headers={"User-Agent": "BLACK-TIDE-Android-Build/1.0"},
    )
    with urllib.request.urlopen(request, timeout=60) as response:
        archive_bytes = response.read()

    actual = hashlib.sha256(archive_bytes).hexdigest()
    if actual != SHA256:
        raise SystemExit(f"Google Play Billing archive checksum mismatch: {actual}")

    required = {
        "GodotGooglePlayBilling-debug.aar": DEST / "debug" / "GodotGooglePlayBilling-debug.aar",
        "GodotGooglePlayBilling-release.aar": DEST / "release" / "GodotGooglePlayBilling-release.aar",
    }
    found: set[str] = set()
    with zipfile.ZipFile(io.BytesIO(archive_bytes)) as archive:
        for member in archive.infolist():
            if member.is_dir():
                continue
            name = PurePosixPath(member.filename).name
            if name not in required:
                continue
            data = archive.read(member)
            if not data:
                raise SystemExit(f"Google Play Billing archive contains an empty {name}")
            target = required[name]
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)
            found.add(name)

    missing = set(required) - found
    if missing:
        raise SystemExit(f"Google Play Billing archive is missing: {', '.join(sorted(missing))}")
    print("BLACK TIDE Google Play Billing 3.3.0 AARs verified and installed")


if __name__ == "__main__":
    main()
