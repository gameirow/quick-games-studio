"""
Cut the turbo / blow-off / nitro sounds from real recordings on Pixabay.

Sources (Pixabay Content License: free for commercial use inside a game, no credit needed;
not to be resold or redistributed on their own). They are downloaded into
assets-staging/turbo-sounds/ (git-ignored) the first time this runs.

Each clip was picked from spectrograms (scripts are blind to sound, so the cut points are
where the events are visible: the sharp onset of a "pssh", the evenly spaced pulses of a
flutter after a rev, the steady harmonics of a turbo whine).

Output: public/sfx/<name>.mp3 (mono, 44.1 kHz).

Run:  python scripts/build_turbo_sfx.py
"""
import os
import subprocess
import tempfile
import urllib.request

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfiltfilt

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "..", "assets-staging", "turbo-sounds")
OUT = os.path.join(HERE, "..", "public", "sfx")
SR = 44100
PAD = 0.12  # matches ENGINE_LOOP_PAD in audio.ts

PIXABAY = "https://cdn.pixabay.com/download/audio/"
SOURCES = {
    # name: (Pixabay page, download path)
    "air_release": ("sound-effects/film-special-effects-air-release-47977/", "2022/03/10/audio_83a80bbad8.mp3"),
    "steam_release": ("sound-effects/technology-air-or-steam-pressure-release-29600/", "2022/03/10/audio_d6e42fe1b4.mp3"),
    "offroad_turbo": ("sound-effects/city-off-road-4cyl-hybrid-turbo-249824/", "2024/10/11/audio_c58ac0ecac.mp3"),
    "nitro_activation": ("sound-effects/film-special-effects-nitro-activation-48077/", "2022/03/10/audio_56d8d071d1.mp3"),
    "turbo_loop": ("sound-effects/film-special-effects-car-turbo-loop-288859/", "2025/01/17/audio_d66326cace.mp3"),
    "boost": ("sound-effects/film-special-effects-boost-100537/", "2022/03/24/audio_f57273b4d6.mp3"),
}

# out name: (source, start s, end s, high-pass Hz, fade-out s, peak dBFS)
CLIPS = {
    # Blow-off valve "pssshh": sharp onset, bright hiss, quick tail.
    "turbo_pssh_1": ("air_release", 0.045, 0.80, 500, 0.45, -4),
    "turbo_pssh_2": ("steam_release", 0.15, 0.95, 500, 0.5, -4),
    # Flutter ("stu-tu-tu") right after a turbo car lifts off the throttle.
    "turbo_flutter_1": ("offroad_turbo", 4.45, 5.45, 150, 0.35, -3),
    "turbo_flutter_2": ("offroad_turbo", 12.72, 13.35, 150, 0.25, -3),
    # Nitro: the hit when you press it, then a whine that loops while you hold it.
    "nitro_start": ("nitro_activation", 0.0, 1.0, 80, 0.35, -3),
    # Drift mini-turbo release.
    "boost_kick": ("boost", 0.03, 1.05, 80, 0.35, -3),
}
LOOP = ("nitro_loop", "turbo_loop", 0.02, 1.12, 0.15)  # out, source, start, end, crossfade s


def fetch(name: str) -> str:
    path = os.path.join(SRC, f"{name}.mp3")
    if not os.path.exists(path):
        os.makedirs(SRC, exist_ok=True)
        req = urllib.request.Request(PIXABAY + SOURCES[name][1], headers={"User-Agent": "Mozilla/5.0", "Referer": "https://pixabay.com/"})
        with urllib.request.urlopen(req) as r, open(path, "wb") as f:
            f.write(r.read())
    return path


def load(name: str) -> np.ndarray:
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", fetch(name), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
        capture_output=True,
        check=True,
    ).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)


def write_mp3(x: np.ndarray, name: str) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        wav = os.path.join(tmp, "c.wav")
        wavfile.write(wav, SR, (np.clip(x, -1, 1) * 32767).astype(np.int16))
        out = os.path.join(OUT, f"{name}.mp3")
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", wav, "-c:a", "libmp3lame", "-b:a", "112k", out], check=True)
    print(f"{name}: {len(x) / SR:.2f}s, {os.path.getsize(out) // 1024} KB")


def cut(src: str, a: float, b: float, hp: float, fade: float, peak_db: float) -> np.ndarray:
    x = load(src)[int(a * SR) : int(b * SR)]
    x = sosfiltfilt(butter(2, hp, btype="high", fs=SR, output="sos"), x)
    n_in = int(0.004 * SR)
    x[:n_in] *= np.linspace(0, 1, n_in)
    n_out = int(fade * SR)
    x[-n_out:] *= np.linspace(1, 0, n_out) ** 2
    return x * (10 ** (peak_db / 20) / (np.abs(x).max() + 1e-9))


def make_loop(src: str, a: float, b: float, xfade: float) -> np.ndarray:
    seg = load(src)[int(a * SR) : int(b * SR)]
    seg = sosfiltfilt(butter(2, 120, btype="high", fs=SR, output="sos"), seg)
    xf = int(xfade * SR)
    body = seg[: len(seg) - xf].copy()
    t = np.linspace(0, np.pi / 2, xf)
    body[:xf] = seg[len(seg) - xf :] * np.cos(t) + seg[:xf] * np.sin(t)  # equal-power, seamless
    # Pre/post-roll so the game can loop between PAD and end - PAD (MP3 padding never clicks).
    pad = int(PAD * SR)
    full = np.concatenate([body[-pad:], body, body[:pad]])
    return full * (10 ** (-6 / 20) / (np.abs(full).max() + 1e-9))


def main() -> None:
    for name, (src, a, b, hp, fade, peak) in CLIPS.items():
        write_mp3(cut(src, a, b, hp, fade, peak), name)
    out, src, a, b, xf = LOOP
    write_mp3(make_loop(src, a, b, xf), out)


if __name__ == "__main__":
    main()
