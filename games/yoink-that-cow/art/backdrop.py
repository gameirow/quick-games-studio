"""Turns a painted landscape (Nano Banana, flat magenta or green above the land) into a strip that repeats without a seam.

  python art/backdrop.py farm --bottom 0.84 --vivid --mirror     reads art/src/bg-farm.*, writes public/art/bg-farm.webp and bg-farm-low.webp

--bottom: where to cut the land off, as a share of the picture's height (the 3D field covers what is below).
Same method as games/yeet-and-upgrade/scripts/bg-strips.py. Needs Pillow and NumPy."""
import argparse
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OVERLAP, SEARCH = 0.12, 0.18  # how much the ends overlap; how far in from each end the join may move


def key_out(rgb: np.ndarray) -> np.ndarray:
    R, G, B = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    top = np.median(rgb[:4].reshape(-1, 3), axis=0)
    green = top[1] > top[0] and top[1] > top[2]
    k = G - np.maximum(R, B) if green else np.minimum(R, B) - G
    bg = np.array([0, 255, 0] if green else [255, 0, 255], np.float32)
    a = np.clip(1 - (k - 60) / 130, 0, 1)
    col = np.clip((rgb - (1 - a)[..., None] * bg) / np.maximum(a, 1e-3)[..., None], 0, 255)
    band = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(7))) < 250
    if green:
        col[..., 1] -= np.where(band, np.maximum(0, col[..., 1] - np.maximum(col[..., 0], col[..., 2])), 0)
    else:
        spill = np.where(band, np.maximum(0, np.minimum(col[..., 0], col[..., 2]) - col[..., 1]), 0)
        col[..., 0] -= spill; col[..., 2] -= spill
    return np.dstack([col, a * 255])


def seamless(img: np.ndarray) -> np.ndarray:
    """Find two columns that look alike near the ends, overlap them and cut where they differ least."""
    h, w, _ = img.shape
    pm = img.copy(); pm[..., :3] *= pm[..., 3:4] / 255
    step = max(1, w // 600); small = pm[::step, ::step]; sw = small.shape[1]; n = max(4, int(sw * 0.03)); best = (np.inf, 0, sw - n)
    for a in range(int(sw * SEARCH)):
        for b in range(int(sw * (1 - SEARCH)), sw - n + 1):
            d = np.abs(small[:, a:a + n] - small[:, b:b + n]).mean() + (a + sw - n - b) * 0.02
            if d < best[0]: best = (d, a, b)
    a, b = best[1] * step, best[2] * step
    n = int(min(w * OVERLAP, w - b + n * step, b - a)); b = min(b, w - n)
    left, right = pm[:, a:a + n], pm[:, b:b + n]; cost = np.abs(left - right).sum(axis=2) + 1; edge = max(4, n // 12); cost[:, :edge] += 1e4; cost[:, -edge:] += 1e4
    acc = cost.copy()
    for y in range(1, h):
        p = np.pad(acc[y - 1], 1, constant_values=np.inf); acc[y] += np.minimum(np.minimum(p[:-2], p[1:-1]), p[2:])
    cut = np.zeros(h, np.int32); cut[-1] = int(acc[-1].argmin())
    for y in range(h - 2, -1, -1): lo = max(0, cut[y + 1] - 1); cut[y] = lo + int(acc[y, lo:cut[y + 1] + 2].argmin())
    t = np.clip((np.arange(n)[None] - cut[:, None]) / 9 + 0.5, 0, 1)[..., None].astype(np.float32)
    out = pm[:, a:b].copy(); out[:, :n] = left * t + right * (1 - t); al = np.maximum(out[..., 3:4], 1e-3)
    out[..., :3] = np.where(out[..., 3:4] > 0.5, out[..., :3] * 255 / al, 0)
    return out


def vivid(rgb: np.ndarray) -> np.ndarray:
    """Olive and yellow greens become the fresh green of the 3D field. Wheat, roads, roofs and blue hills stay as painted."""
    c = rgb / 255; mx, mn = c.max(2), c.min(2); d = np.maximum(mx - mn, 1e-6); R, G, B = c[..., 0], c[..., 1], c[..., 2]
    h = np.where(mx == R, (G - B) / d % 6, np.where(mx == G, (B - R) / d + 2, (R - G) / d + 4)) * 60; s = d / np.maximum(mx, 1e-6)
    k = np.clip((h - 46) / 12, 0, 1) * np.clip((150 - h) / 40, 0, 1) * np.clip(s / 0.15, 0, 1)
    h2, s2, v2 = np.clip(76 + (h - 66) * 0.65, 67, 108), np.clip(s * 1.22 + 0.06, 0, 0.82), np.minimum(1, mx * 1.01)
    f = lambda n: (lambda q: v2 - v2 * s2 * np.clip(np.minimum(q, 4 - q), 0, 1))((n + h2 / 60) % 6)
    out = np.stack([f(5), f(3), f(1)], 2); return (c + (out - c) * k[..., None]) * 255


ap = argparse.ArgumentParser(); ap.add_argument('name'); ap.add_argument('--bottom', type=float, default=1.0); ap.add_argument('--vivid', action='store_true', help='fresh greens, for the sunny farm'); ap.add_argument('--mirror', action='store_true', help='keep the whole painting; the game flips every other copy, so the ends always fit'); args = ap.parse_args()
src = next(p for e in ('png', 'jpg', 'jpeg', 'webp') if (p := ROOT / 'art/src' / f'bg-{args.name}.{e}').exists())
rgba = key_out(np.asarray(Image.open(src).convert('RGB')).astype(np.float32))
top = max(0, np.where((rgba[..., 3] > 20).mean(axis=1) > 0.002)[0][0] - 6)
land = rgba[top:int(len(rgba) * args.bottom)]
tile = land[:, 8:-8].copy() if args.mirror else seamless(land)
tile[-3:, :, 3] = 255
if args.vivid: tile[..., :3] = vivid(tile[..., :3])
img = Image.fromarray(np.clip(tile, 0, 255).astype(np.uint8), 'RGBA')
for suffix, k in (('', 1), ('-low', 0.5)):
    k *= min(1, 2800 / img.width); w, h = round(img.width * k / 2) * 2, round(img.height * k)
    wide = Image.new('RGBA', (img.width + 80, img.height))
    side = img.transpose(Image.FLIP_LEFT_RIGHT) if args.mirror else img
    for x, im in ((40 - img.width, side), (40, img), (40 + img.width, side)): wide.paste(im, (x, 0))
    out = ROOT / 'public/art' / f'bg-{args.name}{suffix}.webp'
    wide.resize((w, h), Image.LANCZOS, box=(40, 0, 40 + img.width, img.height)).save(out, 'WEBP', quality=82, method=6, alpha_quality=85)
    print(out.name, f'{w}x{h}', f'{out.stat().st_size // 1024} KB')
