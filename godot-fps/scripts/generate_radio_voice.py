#!/usr/bin/env python3
"""Generate original RU/EN BLACK TIDE radio callouts with eSpeak NG and a radio filter."""
from __future__ import annotations
import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "audio" / "radio"
LINES = {
    "match_start": ("Вперёд, зачищаем сектор!", "Move in. Clear the sector!"),
    "reload": ("Меняю магазин, прикрой!", "Reloading, cover me!"),
    "grenade": ("Граната пошла!", "Frag out!"),
    "flash": ("Светошумовая!", "Flash out!"),
    "enemy_down": ("Противник ликвидирован.", "Enemy down."),
    "bomb_a": ("Бомба установлена на точке А.", "Bomb planted at site A."),
    "bomb_b": ("Бомба установлена на точке Б.", "Bomb planted at site B."),
    "defuse": ("Начинаю обезвреживание.", "Starting defuse."),
    "defused": ("Бомба обезврежена.", "Bomb defused."),
    "victory": ("Раунд за нами!", "Round is ours."),
}
def run(command: list[str]) -> None:
    subprocess.run(command, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)

def main() -> None:
    espeak = shutil.which("espeak-ng")
    if not espeak:
        raise SystemExit("espeak-ng is required to generate the radio WAV assets")
    sox = shutil.which("sox")
    for language_index, language in enumerate(("ru", "en")):
        voice = "ru" if language == "ru" else "en-us"
        folder = OUT / language
        folder.mkdir(parents=True, exist_ok=True)
        for event, pair in LINES.items():
            target = folder / (event + ".wav")
            with tempfile.TemporaryDirectory() as temp_dir:
                raw = Path(temp_dir) / "voice.wav"
                run([espeak, "-v", voice, "-s", "154", "-a", "165", "-w", str(raw), pair[language_index]])
                if sox:
                    run([sox, str(raw), str(target), "highpass", "260", "lowpass", "3600",
                         "compand", "0.02,0.20", "-60,-60,-20,-12,0,-6", "gain", "-2"])
                else:
                    shutil.copyfile(raw, target)
            if not target.is_file() or target.stat().st_size < 1024:
                raise SystemExit("Invalid generated voice file: " + str(target))
            print("[radio voice] %s/%s.wav (%s bytes)" % (language, event, target.stat().st_size))
    print("Generated %s localized radio WAV files" % (len(LINES) * 2))

if __name__ == "__main__":
    main()
