#!/usr/bin/env python3
"""Generate a resumable, category-diverse collection of 3D puzzle art with Pollinations Flux."""
from concurrent.futures import ThreadPoolExecutor, as_completed, TimeoutError as FuturesTimeout
from pathlib import Path
from urllib.parse import quote
from urllib.request import Request, urlopen
from PIL import Image, ImageEnhance, ImageOps
import argparse
import hashlib
import io
import json
import os
import time
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "clean" / "Umny-Mozg" / "puzzles"
INDEX = ROOT / "clean" / "Umny-Mozg" / "index.html"
MANIFEST = OUT / "manifest.json"
SIZE = (768, 1024)
QUALITY = 90
WORKERS = 4
REQUEST_TIMEOUT = 40
BATCH_BUDGET_SECONDS = 660
MAX_DHASH_DISTANCE = 16
MIN_BRIGHTNESS = 60.0
MIN_SATURATION = 12.0
MIN_SHARPNESS = 30.0

SCENES = [
    ("Animals", "majestic Bengal tiger walking through a lush tropical jungle, shafts of sunlight"),
    ("Animals", "adorable red panda sitting on a mossy branch in an enchanted bamboo forest"),
    ("Animals", "African elephant family at a sparkling watering hole at golden hour"),
    ("Animals", "playful fox cub in a vivid autumn forest with glowing leaves"),
    ("Animals", "colorful macaw parrots perched among tropical flowers"),
    ("Animals", "snow leopard resting on a dramatic snowy Himalayan ridge"),
    ("Animals", "giraffe mother and calf in the golden African savanna"),
    ("Animals", "curious meerkats standing among desert stones"),
    ("Animals", "majestic white wolf in a luminous snowy pine forest"),
    ("Animals", "tiny hedgehog among oversized dew-covered garden flowers"),
    ("Animals", "brilliant hummingbird hovering beside exotic blossoms, macro detail"),
    ("Animals", "family of penguins on a pristine blue Antarctic ice field"),
    ("Animals", "sea turtle swimming above a vibrant coral reef"),
    ("Animals", "owl perched on an ancient tree in a magical moonlit forest"),
    ("Nature", "towering turquoise waterfall cascading into a crystal-clear jungle pool"),
    ("Nature", "emerald mountain lake surrounded by dramatic snow-capped peaks"),
    ("Nature", "fantastic field of vivid tulips beneath a brilliant spring sky"),
    ("Nature", "sunbeams illuminating a deep green ancient rainforest"),
    ("Nature", "glowing autumn woodland with a winding reflective stream"),
    ("Nature", "majestic desert dunes with rich orange and violet sunset colors"),
    ("Nature", "dramatic ocean cliffs with turquoise waves and sea spray"),
    ("Nature", "fantasy giant mushrooms glowing softly in a lush enchanted grove"),
    ("Nature", "crystal cave filled with luminous amethyst and aquamarine formations"),
    ("Nature", "beautiful alpine meadow filled with colorful wildflowers and butterflies"),
    ("Fantasy", "magnificent fairytale castle with golden towers above a flower garden"),
    ("Fantasy", "whimsical miniature village built inside enormous glowing tree roots"),
    ("Fantasy", "magical floating islands with waterfalls and lush gardens in the clouds"),
    ("Fantasy", "elegant glass greenhouse palace filled with exotic plants and flowers"),
    ("Fantasy", "charming tiny robot gardener in a colorful futuristic greenhouse"),
    ("Fantasy", "fantastical glowing crystal bridge over a peaceful turquoise river"),
    ("Space", "spectacular ringed alien planet rising above a colorful nebula"),
    ("Space", "astronaut exploring a luminous alien garden beneath two moons"),
    ("Space", "beautiful blue and purple spiral galaxy with sparkling stars"),
    ("Space", "surreal planetary landscape with giant crystal formations and glowing sky"),
    ("Architecture", "luxurious Mediterranean coastal villa with infinity pool and flowers"),
    ("Architecture", "ornate Japanese pagoda surrounded by cherry blossoms in spring"),
    ("Architecture", "beautiful European old town square after rain, warm glowing windows"),
    ("Architecture", "modern glass skyscraper garden atrium with lush indoor trees"),
    ("Architecture", "storybook mountain chalet beside a clear alpine lake"),
    ("Transport", "sleek electric supercar on a dramatic coastal road at sunset"),
    ("Transport", "beautiful vintage red sports car in a stylish modern showroom"),
    ("Transport", "luxury yacht sailing across vivid turquoise tropical water"),
    ("Transport", "futuristic high-speed train crossing a green mountain valley"),
    ("Transport", "elegant passenger airplane above brilliant white clouds at sunrise"),
    ("Food", "luxurious arrangement of colorful tropical fruits with sparkling water droplets"),
    ("Food", "beautiful layered berry cake with glossy fruit and delicate cream"),
    ("Food", "colorful macarons and pastries in an elegant patisserie display"),
    ("Food", "fresh citrus fruits, mint leaves and ice in a bright summer still life"),
    ("Underwater", "vibrant coral reef with clownfish, sea fans and crystal water"),
    ("Underwater", "graceful manta ray gliding through luminous deep blue water"),
    ("Underwater", "magical underwater garden with glowing jellyfish and colorful corals"),
    ("Sports", "dynamic basketball court in a spectacular modern arena, no visible text"),
    ("Sports", "professional racing bicycle on a scenic mountain road"),
    ("Sports", "colorful tennis court surrounded by lush green trees in summer"),
    ("Seasonal", "cozy winter village with glowing windows and sparkling fresh snow"),
    ("Seasonal", "bright spring garden with blossoms, butterflies and a tiny fountain"),
    ("Seasonal", "sunny summer beach with turquoise water and colorful umbrellas"),
    ("Seasonal", "golden autumn park with a winding path and falling leaves"),
    ("Art", "surreal 3D still life of luminous glass butterflies and crystal flowers"),
    ("Art", "beautiful geometric sculpture made of iridescent translucent glass"),
    ("Art", "colorful abstract 3D ribbons and polished spheres in a bright gallery"),
]

STYLE = (
    "premium high-end 3D CGI artwork, clearly dimensional objects, realistic 3D materials, "
    "Octane Render, Unreal Engine 5, ray-traced global illumination, physically based rendering, "
    "beautiful studio-quality lighting, crisp fine details, rich but natural vivid colors, "
    "balanced bright exposure, sharp focus, polished composition, portrait 3:4 framing, "
    "no words, no letters, no typography, no logo, no watermark"
)
ANGLES = [
    "cinematic wide composition with layered depth",
    "slightly low camera angle with strong foreground detail",
    "beautiful three-quarter view with a softly detailed background",
    "close yet spacious composition with clear subject separation",
    "elegant centered composition with atmospheric depth",
    "dynamic diagonal composition with balanced negative space",
]

HEADERS = {
    "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
    "Accept": "image/avif,image/webp,image/png,image/*,*/*;q=0.8",
}


def fetch_image(url):
    key = os.environ.get("POLLINATIONS_API_KEY", "").strip()
    if not key:
        raise RuntimeError("Missing repository Actions secret POLLINATIONS_API_KEY.")
    headers = dict(HEADERS)
    headers["Authorization"] = "Bearer " + key
    with urlopen(Request(url, headers=headers), timeout=REQUEST_TIMEOUT) as response:
        return response.read()


def sharpness(image):
    gray = np.asarray(image.convert("L"), dtype=np.float32)
    lap = (
        -4 * gray[1:-1, 1:-1]
        + gray[:-2, 1:-1]
        + gray[2:, 1:-1]
        + gray[1:-1, :-2]
        + gray[1:-1, 2:]
    )
    return float(lap.var())


def metrics(image):
    rgb = np.asarray(image.convert("RGB"), dtype=np.float32)
    hsv = np.asarray(image.convert("HSV"), dtype=np.float32)
    return (
        float(rgb.mean()),
        float(hsv[:, :, 1].mean() * 100 / 255),
        sharpness(image),
    )


def dhash16(image):
    pixels = np.asarray(
        image.convert("L").resize((17, 16), Image.Resampling.LANCZOS),
        dtype=np.int16,
    )
    return (pixels[:, 1:] > pixels[:, :-1]).reshape(-1)


def hamming(first, second):
    return int(np.count_nonzero(first != second))


def existing_hashes(manifest):
    hashes = []
    for item in manifest.get("levels", []):
        path = OUT / str(item.get("file", ""))
        if not path.is_file():
            raise RuntimeError(f"Manifest image is missing: {path.name}")
        with Image.open(path) as source:
            source.load()
            if source.format != "WEBP" or source.size != SIZE:
                raise RuntimeError(f"Existing image has invalid format/size: {path.name}")
            hashes.append(dhash16(source))
    return hashes


def generate_one(request_number):
    category, subject = SCENES[request_number % len(SCENES)]
    angle = ANGLES[(request_number // len(SCENES)) % len(ANGLES)]
    prompt = f"{subject}, {angle}, {STYLE}"
    seed = 1 + ((20261229 + request_number * 7919) % 2_000_000_000)
    url = (
        "https://gen.pollinations.ai/image/"
        + quote(prompt, safe="")
        + f"?model=flux&width=768&height=1024&seed={seed}&enhance=true&nologo=true"
    )
    data = fetch_image(url)
    with Image.open(io.BytesIO(data)) as source:
        source.load()
        if source.width < 512 or source.height < 512:
            raise ValueError(f"source dimensions too small: {source.size}")
        image = ImageOps.fit(
            source.convert("RGB"),
            SIZE,
            method=Image.Resampling.LANCZOS,
        )
        image = ImageEnhance.Color(image).enhance(1.12)
        image = ImageEnhance.Contrast(image).enhance(1.06)
        image = ImageEnhance.Sharpness(image).enhance(1.12)
        brightness, saturation, detail = metrics(image)
        if brightness < MIN_BRIGHTNESS:
            raise ValueError(f"brightness {brightness:.1f} < {MIN_BRIGHTNESS}")
        if saturation < MIN_SATURATION:
            raise ValueError(f"saturation {saturation:.1f} < {MIN_SATURATION}")
        if detail < MIN_SHARPNESS:
            raise ValueError(f"sharpness {detail:.1f} < {MIN_SHARPNESS}")
        output = io.BytesIO()
        image.save(output, format="WEBP", quality=QUALITY, method=6)
        encoded = output.getvalue()
    if len(encoded) < 20 * 1024:
        raise ValueError("rendered WebP is unexpectedly small")
    return {
        "data": encoded,
        "hash": dhash16(image),
        "category": category,
        "title": subject,
        "quality": {
            "brightness": round(brightness, 2),
            "saturation": round(saturation, 2),
            "sharpness": round(detail, 2),
        },
        "seed": seed,
    }


def sync_index(count):
    html = INDEX.read_text(encoding="utf-8")
    patterns = [
        (r'(id="pz-gallery">🗂 Галерея \()\d+(\)</button>)', rf'\g<1>{count}\g<2>'),
        (r'(<h2>Галерея )\d+( пазлов</h2>)', rf'\g<1>{count}\g<2>'),
        (r'(id="pz-jump" type="number" min="1" max=")\d+(")', rf'\g<1>{count}\g<2>'),
        (r'(Array\.from\(\{length:)\d+(\},\s*\(_,i\)=>)', rf'\g<1>{count}\g<2>'),
    ]
    for pattern, replacement in patterns:
        html, replacements = __import__("re").subn(pattern, replacement, html, count=1)
        if replacements != 1:
            raise RuntimeError(f"Could not safely update the puzzle gallery counter: {pattern}")
    return html


def save_batch(manifest, accepted):
    levels = manifest["levels"]
    start_count = len(levels)
    new_count = start_count + len(accepted)
    index_content = sync_index(new_count)
    for offset, generated in enumerate(accepted, 1):
        number = start_count + offset
        filename = f"{number:04d}.webp"
        path = OUT / filename
        if path.exists():
            raise RuntimeError(f"Refusing to overwrite an existing puzzle image: {filename}")
        path.write_bytes(generated["data"])
        levels.append({
            "id": number,
            "file": filename,
            "title": generated["title"],
            "author": "Pollinations AI (Flux)",
            "source": "Pollinations AI",
            "topic": generated["category"],
            "category": generated["category"],
            "description": f"Original high-quality 3D CGI render: {generated['title']}",
            "width": SIZE[0],
            "height": SIZE[1],
            "sha256": hashlib.sha256(generated["data"]).hexdigest(),
            "file_size_bytes": len(generated["data"]),
            "quality": generated["quality"],
            "generation_model": "flux",
            "generation_parameters": {
                "model": "flux",
                "width": SIZE[0],
                "height": SIZE[1],
                "quality": QUALITY,
                "enhance": True,
                "nologo": True,
                "seed": generated["seed"],
            },
        })
    manifest["version"] = int(manifest.get("version", 1)) + 1
    manifest["count"] = new_count
    manifest["new_flux_count"] = sum(
        1 for item in levels if item.get("source") == "Pollinations AI"
    )
    manifest["target_count"] = 1000
    manifest["generation"] = "Existing committed images preserved + unique Pollinations Flux 3D category artwork"
    manifest["topic_ranges"] = dict(manifest.get("topic_ranges", {}))
    manifest["topic_ranges"]["Pollinations Flux 3D"] = (
        f"{start_count + 1:04d}-{new_count:04d}"
    )
    OUT.mkdir(parents=True, exist_ok=True)
    MANIFEST.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    INDEX.write_text(index_content, encoding="utf-8")
    print(
        f"CHECKPOINT SAVED: {new_count} total images; "
        f"{manifest['new_flux_count']} new Flux 3D renders.",
        flush=True,
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--batch-size", type=int, default=50)
    parser.add_argument("--target-total", type=int, default=1000)
    args = parser.parse_args()
    if not 1 <= args.batch_size <= 50:
        raise ValueError("--batch-size must be between 1 and 50")
    if not 188 <= args.target_total <= 1000:
        raise ValueError("--target-total must be between 188 and 1000")
    if not os.environ.get("POLLINATIONS_API_KEY", "").strip():
        raise RuntimeError("Add the POLLINATIONS_API_KEY repository Actions secret first.")

    OUT.mkdir(parents=True, exist_ok=True)
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    levels = manifest.get("levels")
    if not isinstance(levels, list) or len(levels) != int(manifest.get("count", -1)):
        raise RuntimeError("Puzzle manifest is inconsistent; no files were changed.")
    if len(levels) >= args.target_total:
        print(f"Target already reached: {len(levels)}/{args.target_total}", flush=True)
        return

    requested = min(args.batch_size, args.target_total - len(levels))
    hashes = existing_hashes(manifest)
    accepted = []
    attempts = max(100, requested * 3)
    start = time.monotonic()
    futures = {}
    print(
        f"Starting batch: {len(levels)}/{args.target_total}; "
        f"need {requested}; at most {attempts} Flux requests.",
        flush=True,
    )
    with ThreadPoolExecutor(max_workers=WORKERS) as pool:
        for attempt in range(attempts):
            request_number = len(levels) * 1009 + attempt
            futures[pool.submit(generate_one, request_number)] = request_number
        try:
            for future in as_completed(futures, timeout=BATCH_BUDGET_SECONDS):
                if time.monotonic() - start >= BATCH_BUDGET_SECONDS:
                    break
                request_number = futures[future]
                try:
                    generated = future.result()
                    if any(
                        hamming(generated["hash"], old) <= MAX_DHASH_DISTANCE
                        for old in hashes
                    ):
                        print(f"Skip request {request_number}: perceptual duplicate", flush=True)
                        continue
                    hashes.append(generated["hash"])
                    accepted.append(generated)
                    print(
                        f"Accepted {len(accepted)}/{requested}: "
                        f"{generated['category']} — {generated['title']}",
                        flush=True,
                    )
                    if len(accepted) >= requested:
                        break
                except Exception as error:
                    print(f"Skip request {request_number}: {error}", flush=True)
        except FuturesTimeout:
            print("Batch time budget reached; saving accepted images.", flush=True)
        for future in futures:
            if not future.done():
                future.cancel()

    elapsed = time.monotonic() - start
    print(f"Batch collected {len(accepted)} images in {elapsed:.1f}s.", flush=True)
    if not accepted:
        raise RuntimeError(
            "No valid new images in this batch. Earlier committed checkpoints remain safe."
        )
    save_batch(manifest, accepted)


if __name__ == "__main__":
    main()
