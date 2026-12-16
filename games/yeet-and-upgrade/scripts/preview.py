"""Films the CrazyGames preview videos: real gameplay, staged shot by shot, frame by frame (no sound, no UI).

  python scripts/preview.py [16x9] [2x3] [--only shot,shot]   (the game must be running on port 5174)

Frames go to clips/<shape>-<shot>/, the finished videos to crazygames-upload/. scripts/scout.py finds busy flights.
"""
import shutil
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

from opening import COVER, opening

ROOT = Path(__file__).resolve().parent.parent
OUT = {'16x9': ('video-landscape-1920x1080.mp4', 'landscape', 1920, 1080),
       '2x3': ('video-portrait-1080x1620.mp4', 'portrait', 1080, 1620)}


def look(outfit='intern', hat='none', trail='none', body='guy', hair='classic', skin=1):
    return {'outfit': outfit, 'hat': hat, 'trail': trail, 'body': body, 'hairStyle': hair, 'char': 'dave', 'ride': 'chair', 'launcher': 'sling', 'skin': skin}


# name: cue, seconds, rocket holds, pull (launch shots only), seconds to skip at the start
SHOTS = {
    'action': ({'seed': 4, 'levels': 6, 'zoom': 8.5, 'look': look(trail='rainbow'), 'place': {'x': 491, 'y': 2.0, 'vx': 36, 'vy': -3}}, 3.0, [[0.38, 0.73]], None, 0),
    'geese': ({'seed': 4, 'levels': 6, 'zoom': 10, 'look': look(trail='rainbow'), 'place': {'x': 640, 'y': 11, 'vx': 26, 'vy': -2}, 'surprise': 'geese'}, 2.3, [], None, 0),
    'desert': ({'seed': 20, 'zoom': 9, 'look': look('casual', 'cowboy', 'leaves'), 'place': {'x': 1023, 'y': 2.8, 'vx': 39, 'vy': 1}}, 1.5, [], None, 0.3),
    'beach': ({'seed': 13, 'zoom': 9, 'look': look('shark', trail='bubbles'), 'place': {'x': 2834, 'y': 2.7, 'vx': 42, 'vy': -6}}, 1.35, [], None, 0.1),
    'friday': ({'seed': 31, 'zoom': 9, 'look': look('disco', trail='galaxy', body='gal', hair='afro', skin=3), 'place': {'x': 4196, 'y': 3.3, 'vx': 42, 'vy': -7}}, 1.3, [[0.93, 1.28]], None, 0.1),
    'weekend': ({'seed': 8, 'zoom': 9, 'look': look('dino', trail='candy'), 'place': {'x': 6377, 'y': 3.1, 'vx': 38, 'vy': -7}}, 1.1, [[0.88, 1.23]], None, 0),
    'crash': ({'seed': 26, 'levels': 1, 'zoom': 10, 'look': look(hat='crown', trail='fire'), 'place': {'x': 6517, 'y': 10.8, 'vx': 48, 'vy': -8}}, 4.8, [], None, 0),
}
INIT = "(() => { let s = 12345; Math.random = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; })()"


def film(shape, names):
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--mute-audio'])
        for name in names:
            cue, secs, holds, pull, skip = SHOTS[name]
            if shape == '2x3':
                cue = {**cue, 'zoom': cue['zoom'] * 1.3}  # portrait is narrow: a little wider, or the obstacles appear too late
            d = ROOT / 'clips' / f'{shape}-{name}'
            shutil.rmtree(d, ignore_errors=True)
            pg = b.new_page(viewport={'width': 960, 'height': 540})
            pg.on('pageerror', lambda e: print('PAGE ERROR', str(e)[:200]))
            pg.add_init_script(INIT)
            pg.goto(f'http://localhost:5174/?clip={shape}&weather=clear&xmas=0&lang=en&q=high')
            pg.wait_for_timeout(1200)
            # Once for nothing: the painted background of that day loads and fades in.
            pg.evaluate('c=>__clip.cue(c)', cue)
            pg.evaluate("()=>__clip.play('',0,0.1)")
            pg.wait_for_timeout(900)
            pg.evaluate("()=>__clip.play('',0,1.2)")
            pg.evaluate('c=>__clip.cue(c)', cue)
            log = pg.evaluate('([n,s,h,p])=>__clip.play(n,0,s,h,p??undefined)', [f'{shape}-{name}', secs, holds, pull])
            print(shape, name, 'end', log[-1])
            pg.close()
        b.close()


def cut(shape):
    out, cover, w, h = OUT[shape]
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-loop', '1', '-framerate', '60', '-t', str(COVER), '-i', str(opening(cover))]  # the cover, with the title clear of the portal's label zone
    parts = [f'[0]scale={w}:{h}:flags=lanczos,setsar=1,format=yuv420p[v0]']
    for i, (name, (_, secs, _, _, skip)) in enumerate(SHOTS.items(), 1):
        cmd += ['-framerate', '60', '-start_number', str(round(skip * 60)), '-i', str(ROOT / 'clips' / f'{shape}-{name}' / 'f%05d.jpg')]
        parts.append(f'[{i}]scale={w}:{h},setsar=1,format=yuv420p[v{i}]')
    n = len(SHOTS) + 1
    graph = ';'.join(parts) + ';' + ''.join(f'[v{i}]' for i in range(n)) + f'concat=n={n}:v=1:a=0[v]'
    subprocess.run(cmd + ['-filter_complex', graph, '-map', '[v]', '-an', '-r', '60', '-c:v', 'libx264', '-preset', 'slow', '-crf', '19',
                          '-maxrate', '18M', '-bufsize', '36M', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(ROOT / 'clips' / out)], check=True)
    print('wrote clips/' + out)


args = sys.argv[1:]
only = args[args.index('--only') + 1].split(',') if '--only' in args else list(SHOTS)
for s in [a for a in args if a in OUT] or list(OUT):
    film(s, only)
    cut(s)
