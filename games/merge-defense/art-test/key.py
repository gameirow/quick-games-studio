# Throwaway: cut the flat magenta background out of the Gemini test sprites.
import sys, json, numpy as np
from PIL import Image
out = {}
for name in ['mage-fire-1', 'mage-fire-3', 'enemy-hollow']:
    im = np.asarray(Image.open(f'src/{name}.jpeg').convert('RGB')).astype(np.float32)
    R, G, B = im[..., 0], im[..., 1], im[..., 2]
    k = np.minimum(R, B) - G            # how "magenta" a pixel is
    a = np.clip(1 - (k - 70) / (200 - 70), 0, 1)
    bg = np.array([255, 0, 255], np.float32)
    safe = np.maximum(a, 1e-3)[..., None]
    col = np.clip((im - (1 - a)[..., None] * bg) / safe, 0, 255)
    rgba = np.dstack([col, a * 255]).astype(np.uint8)
    img = Image.fromarray(rgba, 'RGBA')
    ys, xs = np.where(a > 0.06)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    pad = 12
    img = img.crop((max(0, x0 - pad), max(0, y0 - pad), min(im.shape[1], x1 + pad), min(im.shape[0], y1 + pad)))
    h = 420
    w = round(img.width * h / img.height)
    img = img.resize((w, h), Image.LANCZOS)
    img.save(f'out/{name}.png', optimize=True)
    out[name] = [w, h]
m = Image.open('src/map-rooftop.jpeg').convert('RGB').resize((1280, 1280), Image.LANCZOS)
m.save('out/map-rooftop.jpg', quality=84)
print(json.dumps(out))
