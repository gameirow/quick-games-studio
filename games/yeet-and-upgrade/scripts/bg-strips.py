"""Turn Gemini (Nano Banana) skyline images into game-ready parallax strips.

  python scripts/bg-strips.py            # every art-src/<zone>.* that exists
  python scripts/bg-strips.py monday     # just one

For each art-src/<name>.(png|jpg|jpeg|webp):
  1. keys out the flat sky (magenta #FF00FF or green #00FF00, picked from the top row) and removes its tint
     (green: only around edges; magenta: everywhere, so use the green sky for zones with neon pink/purple);
  2. crops to the skyline (top of the tallest thing to the bottom edge) and trims `--trim-right` % off the
     right edge (Gemini's corner watermark, if any);
  3. blends the right edge into the left so the strip repeats seamlessly;
  4. writes public/art/bg-<name>.webp (512 px tall) and bg-<name>-low.webp (256 px tall, for low-detail mode).
Needs Pillow + numpy.
"""
import argparse
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'art-src'
OUT = ROOT / 'public' / 'art'
NAMES = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'weekend', 'airport', 'island', 'space']
HEIGHTS = {'': 512, '-low': 256}
MAX_W = 2600  # wide, low scenes get fewer pixels instead of a huge width
BAND = 0.03  # width of the columns compared when looking for a place to join (share of the width)
OVERLAP = 0.12  # how much the two ends overlap where the cut is made (share of the width)
FEATHER = 5  # softness of the cut, px
SEARCH = 0.18  # how far in from each edge the seam may be moved


def key_out(rgb: np.ndarray) -> np.ndarray:
    """Return RGBA float array (0..255), sky keyed out."""
    R, G, B = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    top = np.median(rgb[:4].reshape(-1, 3), axis=0)
    if top[1] > top[0] and top[1] > top[2]:
        k = G - np.maximum(R, B)  # how "green" a pixel is
        bg = np.array([0, 255, 0], np.float32)
    else:
        k = np.minimum(R, B) - G  # how "magenta"
        bg = np.array([255, 0, 255], np.float32)
    a = np.clip(1 - (k - 60) / (190 - 60), 0, 1)
    safe = np.maximum(a, 1e-3)[..., None]
    col = np.clip((rgb - (1 - a)[..., None] * bg) / safe, 0, 255)
    # Despill a band around the edges: pull the key colour's tint out of antialiased pixels.
    band = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(7))) < 250
    if bg[1] > 0:
        spill = np.maximum(0, col[..., 1] - np.maximum(col[..., 0], col[..., 2]))
        col[..., 1] -= np.where(band, spill, 0)
    else:
        # Magenta: despill everywhere, since Gemini also tints its distant haze toward the sky colour.
        # (Safe for the palettes used with it: real pinks and purples keep G above min(R, B) only if
        # they are warm; zones with neon pink/purple use the green key instead.)
        spill = np.maximum(0, np.minimum(col[..., 0], col[..., 2]) - col[..., 1])
        col[..., 0] -= spill
        col[..., 2] -= spill
    col[a < 0.02] = 0
    return np.dstack([col, a * 255])


def seamless(img: np.ndarray) -> np.ndarray:
    """Make the strip tile: pick a start column a (left edge) and an end column b (right edge) whose
    neighbourhoods look alike, keep img[:, a:b], and cross-fade a narrow band so b runs into a."""
    h, w, _ = img.shape
    pm = img.copy()
    pm[..., :3] *= pm[..., 3:4] / 255
    # Search on a small copy: columns as feature vectors.
    step = max(1, w // 600)
    small = pm[::step, ::step]
    sw = small.shape[1]
    n = max(4, int(sw * BAND))
    best = (np.inf, 0, sw - n)
    for a in range(0, int(sw * SEARCH)):
        wa = small[:, a : a + n]
        for b in range(int(sw * (1 - SEARCH)), sw - n + 1):
            d = np.abs(wa - small[:, b : b + n]).mean() + (a + sw - n - b) * 0.02  # slight bias to keep width
            if d < best[0]:
                best = (d, a, b)
    _, a, b = best
    # Overlap the two ends widely and cut along the path where they differ least (around houses and rocks, not
    # through them), softened by a few pixels: no see-through ghosts.
    a, b = a * step, b * step
    n = int(min(w * OVERLAP, w - b + n * step, b - a))
    b = min(b, w - n)
    left, right = pm[:, a : a + n], pm[:, b : b + n]
    cost = np.abs(left - right).sum(axis=2) + 1
    # Keep the cut away from the very ends of the overlap.
    edge = max(4, n // 12)
    cost[:, :edge] += 1e4
    cost[:, -edge:] += 1e4
    acc = cost.copy()
    for y in range(1, h):
        p = np.pad(acc[y - 1], 1, constant_values=np.inf)
        acc[y] += np.minimum(np.minimum(p[:-2], p[1:-1]), p[2:])
    cut = np.zeros(h, np.int32)
    cut[-1] = int(acc[-1].argmin())
    for y in range(h - 2, -1, -1):
        lo = max(0, cut[y + 1] - 1)
        cut[y] = lo + int(acc[y, lo : cut[y + 1] + 2].argmin())
    t = np.clip((np.arange(n)[None, :] - cut[:, None]) / FEATHER + 0.5, 0, 1)[..., None].astype(np.float32)
    out = pm[:, a:b].copy()
    out[:, :n] = left * t + right * (1 - t)
    print(f'  seam: keep columns {a}..{b} of {w}, cut inside {n} px')
    al = np.maximum(out[..., 3:4], 1e-3)
    out[..., :3] = np.where(out[..., 3:4] > 0.5, out[..., :3] * 255 / al, 0)
    return out


def process(src: Path, name: str, trim_right: float) -> None:
    rgb = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
    if trim_right > 0:
        rgb = rgb[:, : int(rgb.shape[1] * (1 - trim_right / 100))]
    rgba = key_out(rgb)
    rows = np.where((rgba[..., 3] > 20).mean(axis=1) > 0.002)[0]
    if len(rows) == 0:
        sys.exit(f'{src.name}: nothing left after keying; is the sky flat magenta or green?')
    top = max(0, rows[0] - 4)
    rgba = rgba[top:]
    # The bottom rows must be solid (the game fills below the strip with their colour): fill gaps there.
    foot = rgba[-3:]
    solid = foot[..., 3] > 200
    base = foot[solid][:, :3].mean(axis=0) if solid.any() else np.array([128, 128, 128], np.float32)
    foot[~solid, :3] = base
    foot[..., 3] = 255
    tile = seamless(rgba)
    img = Image.fromarray(np.clip(tile, 0, 255).astype(np.uint8), 'RGBA')
    OUT.mkdir(parents=True, exist_ok=True)
    for suffix, h in HEIGHTS.items():
        h = min(h, round(MAX_W * h / 512 * img.height / img.width))
        w = round(img.width * h / img.height / 2) * 2  # even, or WebP smears the last column
        out = OUT / f'bg-{name}{suffix}.webp'
        # Resize with the neighbouring copies attached, so both edges are sampled as if the strip never ended.
        wide = Image.new('RGBA', (img.width + 80, img.height))
        for x in (40 - img.width, 40, 40 + img.width):
            wide.paste(img, (x, 0))
        small = wide.resize((w, h), Image.LANCZOS, box=(40, 0, 40 + img.width, img.height))
        small.save(out, 'WEBP', quality=78, method=6, alpha_quality=80)
        print(f'{out.relative_to(ROOT)}  {w}x{h}  {out.stat().st_size / 1024:.0f} KB')


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('names', nargs='*', default=NAMES)
    ap.add_argument('--trim-right', type=float, default=0, help='percent of width to cut off the right edge')
    args = ap.parse_args()
    done = 0
    for name in args.names:
        for ext in ('png', 'jpg', 'jpeg', 'webp'):
            src = SRC / f'{name}.{ext}'
            if src.exists():
                process(src, name, args.trim_right)
                done += 1
                break
    if not done:
        print('No source images found in art-src/.')


if __name__ == '__main__':
    main()
