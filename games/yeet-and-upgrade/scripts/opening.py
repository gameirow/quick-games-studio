"""Builds the first frame of the preview videos: the cover, with the title moved out of CrazyGames' label zone.

  python scripts/opening.py            writes clips/opening-landscape.png and clips/opening-portrait.png
  python scripts/opening.py --splice   also swaps them into the finished videos (the gameplay is copied, not re-encoded)

The portal covers the top-left corner of every video with its own labels ("Show label zone" on the Details page):
40% x 20% of the frame in landscape, 40% x 10% in portrait. The script stops if the title touches that area.
"""
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
COVER = 0.8  # seconds the opening is on screen
MARGIN = 14  # px kept free around the label zone
# width, height, label zone, title scale, title top-left corner
SHAPES = {
    'landscape': (1920, 1080, (768, 216), 0.84, (190, 232)),
    'portrait': (1080, 1620, (432, 162), 0.86, (176, 150)),
}
VIDEOS = {'landscape': 'video-landscape-1920x1080.mp4', 'portrait': 'video-portrait-1080x1620.mp4'}


def title_mask(im):
    """The letters have a thick dark outline on a light sky: their outer contours, filled."""
    h, w = im.shape[:2]
    dark = (im.max(axis=2) < 110).astype(np.uint8)
    mask = np.zeros((h, w), np.uint8)
    for c in cv2.findContours(dark, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0]:
        x, y, cw, ch = cv2.boundingRect(c)
        if y + ch < h * 0.52 and cv2.contourArea(c) > w * h * 0.005:
            cv2.drawContours(mask, [c], -1, 255, cv2.FILLED)
    return mask


def fill_sky(im, hole, ignore=None):
    """The sky as it would look behind the hole: a smooth blend of what surrounds it. Pixels in `ignore` (a cloud) don't bleed into it."""
    small = cv2.resize(im, None, fx=0.25, fy=0.25, interpolation=cv2.INTER_AREA).astype(np.float32)
    gap = hole if ignore is None else hole | ignore
    hs = cv2.resize(gap, (small.shape[1], small.shape[0]), interpolation=cv2.INTER_AREA) > 0
    small[hs] = cv2.inpaint(small.astype(np.uint8), hs.astype(np.uint8), 3, cv2.INPAINT_TELEA)[hs]
    for _ in range(6000):
        small[hs] = cv2.blur(small, (3, 3))[hs]
    return cv2.resize(small, (im.shape[1], im.shape[0]), interpolation=cv2.INTER_CUBIC)


def hidden_cloud(w, h):
    """Landscape only: the old U hid the edge of a cloud. The portrait art has the same cloud uncovered: its pixels and its shape."""
    art = cv2.resize(cv2.imread(str(ROOT / 'art-src' / 'covers' / 'portrait.jpeg')), (1080, 1620), interpolation=cv2.INTER_AREA)
    align = np.float32([[0.93603, 0.01331, 45.37], [-0.01331, 0.93603, -107.69]])  # found by matching features of the two clouds
    cloud = cv2.warpAffine(art, align, (w, h), flags=cv2.INTER_CUBIC)
    sky = cloud[:, 310:330].mean(axis=1, keepdims=True)  # plain sky to the right of the cloud, row by row
    differs = (np.abs(cloud - sky).max(axis=2) > 22).astype(np.uint8)
    differs[:360] = differs[620:] = 0
    differs[:440, 140:] = 0  # the portrait title hangs in here
    differs[:, :50] = differs[:, 310:] = 0
    biggest = max(cv2.findContours(differs, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)
    return cloud, cv2.drawContours(np.zeros((h, w), np.uint8), [biggest], -1, 255, cv2.FILLED)


def opening(shape):
    w, h, (zw, zh), scale, (tx, ty) = SHAPES[shape]
    im = cv2.resize(cv2.imread(str(ROOT / 'art-src' / 'covers' / f'{shape}.jpeg')), (w, h), interpolation=cv2.INTER_AREA)
    mask = title_mask(im)
    x, y, cw, ch = cv2.boundingRect(mask)
    hole = cv2.dilate(mask, np.ones((11, 11), np.uint8))
    if shape == 'landscape':
        cloud, where = hidden_cloud(w, h)
        behind = fill_sky(im, hole, cv2.dilate(where, np.ones((9, 9), np.uint8)))
        a = cv2.GaussianBlur(where, (0, 0), 0.8)[..., None] / 255
        behind = behind * (1 - a) + cloud * a
    else:
        behind = fill_sky(im, hole)
    a = cv2.GaussianBlur(hole, (0, 0), 1)[..., None] / 255
    sky = im * (1 - a) + behind * a

    move = np.float32([[scale, 0, tx - x * scale], [0, scale, ty - y * scale]])
    title = cv2.warpAffine(im, move, (w, h), flags=cv2.INTER_AREA)
    alpha = cv2.warpAffine(cv2.GaussianBlur(mask, (0, 0), 0.8), move, (w, h), flags=cv2.INTER_LINEAR)
    out = sky * (1 - alpha[..., None] / 255) + title * (alpha[..., None] / 255)

    if alpha[:zh + MARGIN, :zw + MARGIN].any():
        sys.exit(f'{shape}: the title touches the label zone')
    path = ROOT / 'clips' / f'opening-{shape}.png'
    cv2.imwrite(str(path), np.clip(out, 0, 255).round().astype(np.uint8))
    print('wrote', path.relative_to(ROOT), '- title at', cv2.boundingRect((alpha > 8).astype(np.uint8)))
    return path


def headers(video):
    """The stream's H.264 headers. Two clips can only be joined without re-encoding when these are the same."""
    return subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=extradata,pix_fmt,color_range,color_space',
                           '-show_data', '-of', 'default=nw=1', str(video)], check=True, capture_output=True, text=True).stdout


def splice(shape, image):
    """Replaces the first COVER seconds. Works because the gameplay starts on a keyframe."""
    video = ROOT / 'crazygames-upload' / VIDEOS[shape]
    tmp = ROOT / 'clips' / 'splice'
    tmp.mkdir(exist_ok=True)
    head, tail, joined, lst = tmp / 'head.mp4', tmp / 'tail.mp4', tmp / video.name, tmp / 'list.txt'
    ff = ['ffmpeg', '-y', '-loglevel', 'error']
    # Same encoder settings as the finished videos (they were cut at crf 17).
    subprocess.run(ff + ['-loop', '1', '-framerate', '60', '-t', str(COVER), '-i', str(image),
                         '-vf', 'scale=out_color_matrix=bt601:out_range=pc,format=yuvj420p,setsar=1', '-an', '-r', '60',
                         '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-maxrate', '18M', '-bufsize', '36M',
                         '-colorspace', 'bt470bg', '-color_range', 'pc', '-video_track_timescale', '15360', str(head)], check=True)
    subprocess.run(ff + ['-ss', str(COVER), '-i', str(video), '-c', 'copy', '-video_track_timescale', '15360', str(tail)], check=True)
    if headers(head) != headers(tail):
        sys.exit(f'{shape}: the opening and the video were encoded differently, run preview.py instead\n{headers(head)}\n{headers(tail)}')
    lst.write_text(f"file '{head.name}'\nfile '{tail.name}'\n")
    subprocess.run(ff + ['-f', 'concat', '-i', str(lst), '-c', 'copy', '-movflags', '+faststart', str(joined)], check=True)
    print('wrote', joined.relative_to(ROOT))


if __name__ == '__main__':
    for s in SHAPES:
        img = opening(s)
        if '--splice' in sys.argv:
            splice(s, img)
