"""
Cut seamless engine loops from real CC0 field recordings.

Source: muted.io "Sample Pack: Performance Cars" (CC0, 68 WAVs, 96 kHz).
  Get it free from https://ko-fi.com/s/b9f48b3cd4 and unzip into
  assets-staging/performance-cars/ (git-ignored; 356 MB, never shipped).

Each loop is a steady-RPM stretch of one recording. The tail is crossfaded into the
head so it repeats without a seam, then a short pre-roll/post-roll is added around it.
The game loops between LOOP_START and LOOP_START + length (see audio.ts), so MP3 encoder
padding at the file start cannot cause a click.

Output: public/sfx/engine_<name>.mp3 (mono, 44.1 kHz) and prints each loop's measured
fundamental (Hz), which audio.ts uses to keep all layers at the same pitch.

Run:  python scripts/build_engine_loops.py
"""
import os
import subprocess
import tempfile

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, resample_poly, sosfiltfilt

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "..", "assets-staging", "performance-cars", "performance-cars-free-sample-pack-mutedio")
OUT = os.path.join(HERE, "..", "public", "sfx")

OUT_SR = 44100
XFADE = 0.6  # seconds of tail crossfaded into the head
PAD = 0.12  # pre/post-roll around the loop (matches ENGINE_LOOP_PAD in audio.ts)

# name: (recording number, start s, end s)  — steady-RPM stretches picked from spectrograms
LOOPS = {
    "idle": ("039", 25.2, 36.2),  # calm, ~50 Hz firing tone
    "cruise": ("039", 4.2, 16.8),  # same car, a bit higher, ~62 Hz
    "load": ("029", 6.0, 20.0),  # different car, full throttle, harsh & rich, ~67 Hz
}


def load(num: str) -> np.ndarray:
    sr, x = wavfile.read(os.path.join(SRC, f"{num}-performance-cars-mutedio.wav"))
    x = x.astype(np.float64)
    if x.ndim > 1:
        x = x.mean(axis=1)
    x = resample_poly(x, OUT_SR, sr)
    # remove sub-rumble / wind thump and the hiss above the engine's useful range
    return sosfiltfilt(butter(4, [28, 9000], btype="band", fs=OUT_SR, output="sos"), x)


def flatten_level(x: np.ndarray) -> np.ndarray:
    """Even out slow loudness drift (mic distance changes) so the loop doesn't pump."""
    win = int(OUT_SR * 0.8)
    env = np.sqrt(np.convolve(x**2, np.ones(win) / win, mode="same")) + 1e-9
    target = np.median(env)
    gain = np.clip(target / env, 0.5, 2.0)
    return x * gain


def fundamental(x: np.ndarray) -> float:
    """Firing frequency by harmonic sum over the whole loop (25..200 Hz)."""
    n = 1 << 17
    seg = x[:n] if len(x) >= n else np.pad(x, (0, n - len(x)))
    spec = np.abs(np.fft.rfft(seg * np.hanning(n))) ** 2
    fr = np.fft.rfftfreq(n, 1 / OUT_SR)
    best, bf = -np.inf, 0.0
    for f0 in np.arange(25, 200, 0.1):
        idx = np.searchsorted(fr, [k * f0 for k in range(1, 7)])
        sc = np.log(spec[idx] + 1e-20).sum()
        if sc > best:
            best, bf = sc, f0
    return bf


def make_loop(x: np.ndarray, a: float, b: float) -> tuple[np.ndarray, float]:
    xf = int(XFADE * OUT_SR)
    seg = x[int(a * OUT_SR) : int(b * OUT_SR)]
    seg = flatten_level(seg)
    body_len = len(seg) - xf
    body = seg[:body_len].copy()
    t = np.linspace(0, np.pi / 2, xf)
    body[:xf] = seg[body_len:] * np.cos(t) + seg[:xf] * np.sin(t)  # equal-power
    pad = int(PAD * OUT_SR)
    full = np.concatenate([body[-pad:], body, body[:pad]])
    full /= np.sqrt(np.mean(body**2)) + 1e-9
    full *= 10 ** (-17 / 20)  # ~-17 dBFS RMS, same for every layer
    peak = np.abs(full).max()
    if peak > 0.97:
        full *= 0.97 / peak
    return full, body_len / OUT_SR


def main() -> None:
    for name, (num, a, b) in LOOPS.items():
        loop, length = make_loop(load(num), a, b)
        f0 = fundamental(loop)
        with tempfile.TemporaryDirectory() as tmp:
            wav = os.path.join(tmp, "l.wav")
            wavfile.write(wav, OUT_SR, (loop * 32767).astype(np.int16))
            out = os.path.join(OUT, f"engine_{name}.mp3")
            subprocess.run(
                ["ffmpeg", "-y", "-v", "error", "-i", wav, "-c:a", "libmp3lame", "-b:a", "96k", out],
                check=True,
            )
        print(f"engine_{name}: from #{num} {a}-{b}s, loop {length:.3f}s, f0 {f0:.1f} Hz, {os.path.getsize(out) // 1024} KB")


if __name__ == "__main__":
    main()
