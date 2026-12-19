"""
Cut the game's tire, impact, pickup, ambience and UI sounds from real recordings on Pixabay.

Sources (Pixabay Content License: free for commercial use inside a game, no credit needed;
not to be resold or redistributed on their own). They are downloaded into
assets-staging/foley-sounds/ (git-ignored) the first time this runs.

Cut points were picked from spectrograms and loudness envelopes (scripts are blind to sound):
the steady part of a squeal for the drift loops, the first hit of a multi-hit take, the
quietest even stretch of a street recording for the ambience bed.

Every one-shot is levelled to the same loudness (RMS of its audible part), so the volumes in
audio.ts compare like for like. Loops get a seamless equal-power crossfade plus the pre/post
roll that audio.ts skips (ENGINE_LOOP_PAD), so MP3 padding never clicks.

Output: public/sfx/<name>.mp3 (44.1 kHz; mono, except the city ambience).

Run:  python scripts/build_foley_sfx.py
"""
import os
import subprocess
import tempfile
import urllib.request

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfiltfilt

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "..", "assets-staging", "foley-sounds")
OUT = os.path.join(HERE, "..", "public", "sfx")
SR = 44100
PAD = 0.12  # matches ENGINE_LOOP_PAD in audio.ts

PIXABAY = "https://cdn.pixabay.com/download/audio/"
# local name: (Pixabay title, download path)
SOURCES = {
    "tire_maxima_burnout": ("Nissan Maxima burnout (04-25-2009)", "2021/08/04/audio_9733bf513a.mp3"),
    "tire_volvo_handbrake": ("AE0092 Volvo 740 GLE handbrake turn 03", "2021/08/04/audio_3d12525bf1.mp3"),
    "tire_screech12": ("Rubber Tire Screech 12 (floraphonic)", "2024/04/16/audio_714204a01c.mp3"),
    "tire_screech7": ("Rubber Tire Screech 7 (floraphonic)", "2024/04/16/audio_189479c872.mp3"),
    "tire_screech4": ("Rubber Tire Screech 4 (floraphonic)", "2024/04/15/audio_fff331d67a.mp3"),
    "tire_rolling": ("Tires car without an engine", "2022/03/10/audio_aa87438349.mp3"),
    "crash_dragon": ("Car Crash Sound (DRAGON-STUDIO)", "2025/07/18/audio_de8c5df5dd.mp3"),
    "crash_dragon_fx": ("Car Crash Sound Effect (DRAGON-STUDIO)", "2025/07/18/audio_3c549ff337.mp3"),
    "crash_clank": ("Clank Car Crash Collision", "2021/08/04/audio_64ff9cd7ea.mp3"),
    "crash_hood": ("Hood Impact", "2022/03/15/audio_f90dea0bc1.mp3"),
    "crash_pwlpl": ("Car_crash (PWLPL)", "2025/07/19/audio_72822e6360.mp3"),
    "scrape_concrete": ("Metal scrape on concrete", "2022/03/20/audio_531a3f55eb.mp3"),
    "scrape_dragon": ("Metal Scraping (DRAGON-STUDIO)", "2026/12/16/audio_bbf95fc302.mp3"),
    "wood_smash1": ("Wood Smash 1 (floraphonic)", "2023/10/07/audio_ec81e1eec5.mp3"),
    "wood_smash2": ("Wood Smash 2 (floraphonic)", "2023/10/07/audio_5697938038.mp3"),
    "wood_smash4": ("Wood Smash 4 (floraphonic)", "2023/10/07/audio_4ea3981a8d.mp3"),
    "wood_smash5": ("Wood Smash 5 (floraphonic)", "2023/10/07/audio_07bc34d085.mp3"),
    "box_oxid": ("Dropping cardboard box (OxidVideos)", "2025/12/17/audio_40605deeeb.mp3"),
    "box_spin_fall": ("Falling cardboard box (spinopel)", "2026/12/01/audio_524cb7a597.mp3"),
    "box_falling": ("Box Falling Down", "2022/03/20/audio_90f5aba7a5.mp3"),
    "plastic_thud": ("Plastic Thud 1", "2022/03/24/audio_f96acf8813.mp3"),
    "plastic_hit2": ("Plastic Hit 2", "2022/03/15/audio_8b99be5fb4.mp3"),
    "splat_cartoon": ("Cartoon Splat (Universfield)", "2025/03/07/audio_73fa3b14af.mp3"),
    "duck_squeak": ("Rubber duck toy squeaking", "2022/03/15/audio_8b9cc2a32d.mp3"),
    "piano_crash": ("Piano crash sound", "2022/03/10/audio_00a12a8dc1.mp3"),
    "land1": ("land", "2022/03/15/audio_d0a81ef011.mp3"),
    "coin_digital": ("UI Digital Coin Collect (SoundShelfStudio)", "2026/05/05/audio_079c241521.mp3"),
    "power_bonus": ("Video Game - Bonus (Universfield)", "2025/04/06/audio_b260d21034.mp3"),
    "power_levelup05": ("Level Up 05 (Universfield)", "2025/04/11/audio_3933ad0008.mp3"),
    "whoosh_fast": ("Fast Whoosh (StudioKolomna)", "2022/08/24/audio_4b5d7c0bb9.mp3"),
    "taiko_reality": ("Taiko Drum (SoundReality)", "2025/06/29/audio_04d558f79e.mp3"),
    "woodblock": ("wood block", "2022/03/24/audio_194021bc19.mp3"),
    "backfire": ("BACKFIRE", "2022/03/15/audio_7f2a128abd.mp3"),
    "horn_univ02": ("Car Horn 02 (Universfield)", "2023/06/11/audio_1777c08c36.mp3"),
    "horn_auto02": ("Automobile Horn 02 (Universfield)", "2025/05/30/audio_a6644de032.mp3"),
    "horn_double": ("Double Car Honk (Universfield)", "2025/05/31/audio_1704fa63e4.mp3"),
    "horn_dragon": ("Car Honk (DRAGON-STUDIO)", "2025/08/07/audio_bbccbeb8a8.mp3"),
    "pass_dragon": ("Car Drive By Whoosh (DRAGON-STUDIO)", "2025/12/12/audio_e25fd47162.mp3"),
    "pass_univ": ("Car Pass By (Universfield)", "2024/02/19/audio_ce6102e28c.mp3"),
    "win_passed": ("Level Passed (Universfield)", "2023/03/18/audio_322532dcbb.mp3"),
    "win_complete": ("Level Complete (Universfield)", "2023/03/18/audio_9b98a3c314.mp3"),
    "cash_kaching": ("Cash Register Kaching (DRAGON-STUDIO)", "2025/07/18/audio_f1c1d0ad73.mp3"),
    "fail_marimba": ("Marimba Game Over (Universfield)", "2024/10/14/audio_4e433da9f7.mp3"),
    "fail_trombone": ("Fail Trombone (Universfield)", "2024/08/02/audio_783fe31424.mp3"),
    "amb_city_km": ("City ambience (KM007_)", "2021/10/10/audio_0ef883603a.mp3"),
    "wind_powerful": ("Powerful Wind Ambience (Alex_Jauk)", "2024/11/04/audio_714b25530a.mp3"),
}

# out name: (source, start s, end s, high-pass Hz, low-pass Hz or 0, fade-out s)
ONE_SHOTS = {
    # Tire chirps: drift hop and grip breaking.
    "tire_chirp_1": ("tire_screech7", 0.03, 0.42, 300, 0, 0.22),
    "tire_chirp_2": ("tire_screech4", 0.03, 0.48, 300, 0, 0.25),
    "tire_chirp_3": ("tire_volvo_handbrake", 7.33, 7.78, 900, 0, 0.22),
    # Walls and guardrails.
    "wall_hit_1": ("crash_dragon", 0.03, 0.45, 60, 0, 0.2),
    "wall_hit_2": ("crash_clank", 0.02, 0.52, 60, 0, 0.25),
    "wall_hit_3": ("crash_hood", 0.18, 0.80, 60, 0, 0.3),
    "scrape_1": ("scrape_concrete", 0.08, 1.10, 250, 0, 0.35),
    "scrape_2": ("scrape_dragon", 1.38, 1.86, 250, 0, 0.2),
    # Big crashes: traffic, wreck.
    "crash_big_1": ("crash_dragon_fx", 0.03, 1.35, 40, 0, 0.6),
    "crash_big_2": ("crash_pwlpl", 0.36, 1.95, 40, 0, 0.7),
    # Props.
    "wood_smash_1": ("wood_smash1", 0.03, 0.48, 80, 0, 0.18),
    "wood_smash_2": ("wood_smash2", 0.02, 0.60, 80, 0, 0.22),
    "wood_smash_3": ("wood_smash4", 0.02, 0.80, 80, 0, 0.3),
    "wood_smash_4": ("wood_smash5", 0.02, 0.85, 80, 0, 0.3),
    "cone_hit_1": ("plastic_thud", 0.30, 0.78, 90, 0, 0.25),
    "cone_hit_2": ("plastic_hit2", 1.16, 1.36, 90, 0, 0.12),
    "splat": ("splat_cartoon", 0.08, 0.55, 80, 0, 0.2),
    # Cargo falling off the truck.
    "box_drop_1": ("box_oxid", 0.46, 0.76, 70, 0, 0.12),
    "box_drop_2": ("box_spin_fall", 0.28, 0.80, 70, 0, 0.2),
    "box_drop_3": ("box_falling", 0.00, 0.32, 70, 0, 0.15),
    "duck_squeak": ("duck_squeak", 1.80, 2.22, 200, 0, 0.12),
    "piano_crash": ("piano_crash", 0.46, 2.30, 50, 0, 1.0),
    # Car body.
    "land_thump": ("land1", 0.00, 0.18, 30, 1800, 0.1),
    "exhaust_pop": ("backfire", 0.03, 0.36, 120, 0, 0.2),
    # Traffic.
    "horn_1": ("horn_univ02", 0.08, 0.72, 150, 0, 0.18),
    "horn_2": ("horn_auto02", 0.10, 0.86, 150, 0, 0.2),
    "horn_3": ("horn_double", 0.04, 0.52, 150, 0, 0.12),
    "horn_4": ("horn_dragon", 0.04, 0.58, 150, 0, 0.12),
    "pass_by_1": ("pass_dragon", 0.10, 1.40, 70, 0, 0.5),
    "pass_by_2": ("pass_univ", 0.55, 2.10, 70, 0, 0.55),
    # Pickups, boosts, rewards.
    "coin": ("coin_digital", 0.00, 0.46, 200, 0, 0.18),
    "nitro_pickup": ("power_bonus", 0.12, 0.66, 150, 0, 0.18),
    "tier_up": ("power_levelup05", 0.16, 0.76, 150, 0, 0.25),
    "whoosh": ("whoosh_fast", 0.28, 0.86, 120, 0, 0.25),
    "taiko": ("taiko_reality", 0.00, 1.60, 30, 0, 1.0),
    "wood_clack": ("woodblock", 0.03, 0.20, 200, 0, 0.08),
    "finish": ("win_passed", 0.04, 1.82, 80, 0, 0.3),
    "contract_done": ("win_complete", 0.03, 1.08, 80, 0, 0.3),
    "upgrade": ("cash_kaching", 0.08, 0.95, 120, 0, 0.3),
    "fail_1": ("fail_marimba", 0.08, 1.55, 80, 0, 0.45),
    "fail_2": ("fail_trombone", 0.10, 1.00, 80, 0, 0.3),
}

# out name: (source, start s, end s, high-pass Hz, low-pass Hz or 0, crossfade s, stereo)
LOOPS = {
    # Steady squeal of a sliding tire (the drift itself), engine hum filtered out.
    "skid_squeal": ("tire_maxima_burnout", 3.30, 5.60, 900, 0, 0.3, False),
    # Broad rubber scrub under it (light slides, the start of a drift).
    "skid_scrub": ("tire_screech12", 0.30, 1.62, 400, 0, 0.25, False),
    # Tires rolling on asphalt.
    "road_roll": ("tire_rolling", 17.0, 23.0, 40, 2500, 0.6, False),
    # Wind past the cab at speed.
    "wind_loop": ("wind_powerful", 16.5, 24.5, 60, 0, 0.8, False),
    # Distant city traffic bed.
    "city_amb": ("amb_city_km", 16.0, 28.0, 60, 0, 1.2, True),
}

ONE_SHOT_RMS_DB = -16.0
LOOP_RMS_DB = -20.0
PEAK_CEILING_DB = -1.0


def fetch(name: str) -> str:
    path = os.path.join(SRC, f"{name}.mp3")
    if not os.path.exists(path):
        os.makedirs(SRC, exist_ok=True)
        req = urllib.request.Request(PIXABAY + SOURCES[name][1], headers={"User-Agent": "Mozilla/5.0", "Referer": "https://pixabay.com/"})
        with urllib.request.urlopen(req) as r, open(path, "wb") as f:
            f.write(r.read())
    return path


def load(name: str, channels: int = 1) -> np.ndarray:
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", fetch(name), "-ac", str(channels), "-ar", str(SR), "-f", "f32le", "-"],
        capture_output=True,
        check=True,
    ).stdout
    x = np.frombuffer(raw, np.float32).astype(np.float64)
    return x.reshape(-1, channels) if channels > 1 else x


def write_mp3(x: np.ndarray, name: str, kbps: int) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        wav = os.path.join(tmp, "c.wav")
        wavfile.write(wav, SR, (np.clip(x, -1, 1) * 32767).astype(np.int16))
        out = os.path.join(OUT, f"{name}.mp3")
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", wav, "-c:a", "libmp3lame", "-b:a", f"{kbps}k", out], check=True)
    print(f"{name}: {len(x) / SR:.2f}s, {os.path.getsize(out) // 1024} KB")


def filt(x: np.ndarray, hp: float, lp: float) -> np.ndarray:
    x = sosfiltfilt(butter(2, hp, btype="high", fs=SR, output="sos"), x, axis=0)
    if lp:
        x = sosfiltfilt(butter(2, lp, btype="low", fs=SR, output="sos"), x, axis=0)
    return x


def level(x: np.ndarray, rms_db: float) -> np.ndarray:
    """Set loudness from the audible part (above -30 dB of the peak), then keep under the ceiling."""
    mono = x if x.ndim == 1 else x.mean(axis=1)
    peak = np.abs(mono).max() + 1e-9
    audible = mono[np.abs(mono) > peak * 0.03]
    rms = np.sqrt(np.mean(audible**2)) + 1e-9
    g = 10 ** (rms_db / 20) / rms
    g = min(g, 10 ** (PEAK_CEILING_DB / 20) / (np.abs(x).max() + 1e-9))
    return x * g


def cut(src: str, a: float, b: float, hp: float, lp: float, fade: float) -> np.ndarray:
    x = filt(load(src)[int(a * SR) : int(b * SR)], hp, lp)
    n_in = int(0.004 * SR)
    x[:n_in] *= np.linspace(0, 1, n_in)
    n_out = int(fade * SR)
    x[-n_out:] *= np.linspace(1, 0, n_out) ** 2
    return level(x, ONE_SHOT_RMS_DB)


def make_loop(src: str, a: float, b: float, hp: float, lp: float, xfade: float, stereo: bool) -> np.ndarray:
    seg = filt(load(src, 2 if stereo else 1)[int(a * SR) : int(b * SR)], hp, lp)
    xf = int(xfade * SR)
    body = seg[: len(seg) - xf].copy()
    t = np.linspace(0, np.pi / 2, xf)
    if stereo:
        t = t[:, None]
    body[:xf] = seg[len(seg) - xf :] * np.cos(t) + seg[:xf] * np.sin(t)  # equal-power, seamless
    pad = int(PAD * SR)
    full = np.concatenate([body[-pad:], body, body[:pad]])
    return level(full, LOOP_RMS_DB)


def main() -> None:
    for name, (src, a, b, hp, lp, fade) in ONE_SHOTS.items():
        write_mp3(cut(src, a, b, hp, lp, fade), name, 96)
    for name, (src, a, b, hp, lp, xf, stereo) in LOOPS.items():
        write_mp3(make_loop(src, a, b, hp, lp, xf, stereo), name, 112 if stereo else 96)


if __name__ == "__main__":
    main()
