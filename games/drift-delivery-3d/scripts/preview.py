"""Films the CrazyGames preview videos: real gameplay, frame by frame, no sound and no UI.

  python scripts/preview.py [16x9] [2x3] [--only shot,shot] [--cut-only]

The dev server must be running on port 5200 (npm run dev). The game runs in clip mode with the
autopilot (?clip=1&auto=1), on a fake clock, so every frame is smooth whatever the PC's speed.
Frames go to clips/<shape>-<shot>/ (not committed); the videos go to crazygames-upload/.
Needs Python Playwright (Chromium) and ffmpeg.
"""
import json
import shutil
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
URL = 'http://localhost:5200/?clip=1&auto=1&q=high'
FPS = 60
COVER_SECONDS = 0.8
# shape: video file, cover image, video size, browser viewport (filmed at 2x)
SHAPES = {
    '16x9': ('video-landscape-1920x1080.mp4', 'cover-landscape-1920x1080.png', (1920, 1080), (960, 540)),
    '2x3': ('video-portrait-1080x1620.mp4', 'cover-portrait-800x1200.png', (1080, 1620), (540, 810)),
}
# name: map, truck, paint, where on the lap ('jump' = the bridge jump at that fraction, 'bend' = the
# tightest bend in that range), seconds of run-up before it, seconds filmed
SHOTS = {
    'bay-jump': (1, 'kei', 'sunset', ('jump', 0.584), 1.4, 3.3),
    'odaiba-bend': (3, 'kei', 'sakura', ('bend', 0.2, 0.8), 1.3, 3.0),
    'harajuku-bend': (7, 'van', 'sunset', ('bend', 0.3, 0.85), 1.3, 3.0),
    'ginza-bend': (10, 'buggy', 'gold', ('bend', 0.15, 0.85), 1.3, 3.0),
    'kyoto-bend': (4, 'scooter', 'matcha', ('bend', 0.25, 0.75), 1.3, 3.0),
    'fuji-jump': (12, 'pickup', 'sunset', ('jump', 0.420), 1.4, 3.3),
}
SAVE_KEY = 'qgs_drift_delivery_3d_v3'
INIT = """(() => {
  localStorage.setItem(%r, %r);
  let s = 12345; Math.random = () => ((s = (s * 16807) %% 2147483647) - 1) / 2147483646;
})()"""


def save_for(order, truck, paint):
    return json.dumps({
        'currentOrder': order, 'highestOrder': 12, 'runsCompleted': 6,
        'selectedVehicle': truck, 'unlockedVehicles': ['kei', 'scooter', 'van', 'pickup', 'buggy'],
        'selectedPaint': paint, 'unlockedPaints': ['sunset', 'taxi', 'matcha', 'sakura', 'gold'],
        'upgrades': {'engine': 3, 'tires': 3, 'straps': 3, 'armor': 2},
        'sawGradualTips': True, 'sawWelcomeGuide': True, 'sawControlsIntro': True, 'sawIntroShowcase': True,
        'sfxMuted': True, 'musicMuted': True,
    })


def film(shape, names):
    _, _, _, (vw, vh) = SHAPES[shape]
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
        for name in names:
            order, truck, paint, where, lead, secs = SHOTS[name]
            out = ROOT / 'clips' / f'{shape}-{name}'
            shutil.rmtree(out, ignore_errors=True)
            out.mkdir(parents=True)
            pg = b.new_page(viewport={'width': vw, 'height': vh}, device_scale_factor=2)
            pg.on('pageerror', lambda e: print('PAGE ERROR', str(e)[:200]))
            pg.add_init_script(INIT % (SAVE_KEY, save_for(order, truck, paint)))
            pg.clock.install(time='2026-12-19T12:00:00')
            pg.clock.pause_at('2026-12-19T12:00:01')  # time moves only when a frame is stepped
            pg.goto(URL)
            # Models and textures load for real; let a few frames run while they arrive.
            for _ in range(40):
                pg.clock.run_for(50)
                pg.wait_for_timeout(100)
            frac = where[1] if where[0] == 'jump' else pg.evaluate(f'__DRIFT_PERF__.sharpestBend({where[1]}, {where[2]})')
            info = pg.evaluate(f'__DRIFT_PERF__.placeAt({frac}, {lead})')
            pg.clock.run_for(100)
            drift_frames = 0
            max_tier = 0
            nitro_frames = 0
            for i in range(int(secs * FPS)):
                pg.clock.run_for(1000 / FPS)
                st = pg.evaluate('(() => { const p = __DRIFT_PERF__.getPhysics(); return [p.isDrifting, p.driftTier, p.isUsingNitro]; })()')
                if st[0]:
                    drift_frames += 1
                if st[1] > max_tier:
                    max_tier = st[1]
                if st[2]:
                    nitro_frames += 1
                pg.screenshot(path=str(out / f'f{i:05d}.jpg'), type='jpeg', quality=93)
            end = pg.evaluate('(() => { const p = __DRIFT_PERF__.getPhysics(); return { boxes: p.cargoRemaining, total: p.cargoTotal, hp: Math.round(p.hp), crashed: p.cargoSpilled || p.truckExploded }; })()')
            print(f'{shape} {name}: map {order} at {frac:.3f} drift={drift_frames}f tier={max_tier} nitro={nitro_frames}f end={end}')
            pg.close()
        b.close()


def cut(shape, names):
    video, cover, (w, h), _ = SHAPES[shape]
    up = ROOT / 'crazygames-upload'
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-loop', '1', '-framerate', str(FPS), '-t', str(COVER_SECONDS), '-i', str(up / cover)]
    # The cover fills the frame (cropped to the video's shape), then the shots in order.
    parts = [f'[0]scale={w}:{h}:force_original_aspect_ratio=increase:flags=lanczos,crop={w}:{h},setsar=1,format=yuv420p[v0]']
    for i, name in enumerate(names, 1):
        cmd += ['-framerate', str(FPS), '-i', str(ROOT / 'clips' / f'{shape}-{name}' / 'f%05d.jpg')]
        parts.append(f'[{i}]scale={w}:{h}:flags=lanczos,setsar=1,format=yuv420p[v{i}]')
    n = len(names) + 1
    graph = ';'.join(parts) + ';' + ''.join(f'[v{i}]' for i in range(n)) + f'concat=n={n}:v=1:a=0[v]'
    subprocess.run(cmd + ['-filter_complex', graph, '-map', '[v]', '-an', '-r', str(FPS), '-c:v', 'libx264', '-preset', 'slow', '-crf', '22',
                          '-maxrate', '12M', '-bufsize', '24M', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(up / video)], check=True)
    print('wrote crazygames-upload/' + video)


args = sys.argv[1:]
only = args[args.index('--only') + 1].split(',') if '--only' in args else list(SHOTS)
for s in [a for a in args if a in SHAPES] or list(SHAPES):
    if '--cut-only' not in args:
        film(s, only)
    cut(s, [n for n in SHOTS if (ROOT / 'clips' / f'{s}-{n}').exists()])
