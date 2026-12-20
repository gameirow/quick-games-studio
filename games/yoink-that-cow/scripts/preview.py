"""Films the CrazyGames preview videos for Yoink That Cow!: real 3D gameplay, frame by frame, no sound and no UI.

  python scripts/preview.py [16x9] [2x3] [--only shot,shot] [--cut-only] [--contact]

Auto-starts the Vite dev server on port 5190 if not already running.
Frames go to clips/<shape>-<shot>/ (not committed); the videos go to crazygames-upload/.
Needs Python Playwright (Chromium), Pillow, and ffmpeg.
"""
import json
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
PORT = 5190
URL = f'http://127.0.0.1:{PORT}/'
FPS = 60
COVER_SECONDS = 0.8
SAVE_KEY = 'yoink-that-cow'

# shape: video file, cover image, video size, browser viewport (filmed at 2x)
SHAPES = {
    '16x9': ('video-landscape-1920x1080.mp4', 'cover-landscape-1920x1080.png', (1920, 1080), (960, 540)),
    '2x3': ('video-portrait-1080x1620.mp4', 'cover-portrait-800x1200.png', (1080, 1620), (540, 810)),
}

# Shot choreography: 5 distinct places, culminating in an animal flying straight into the camera lens!
# name: dict of place, target kind, mode ('pen' | 'splat'), gun, start pos (x, z, yaw), post_launch_s, seed
SHOTS = {
    'farm-cow': {
        'place': 'farm', 'kind': 'cow', 'mode': 'pen', 'gun': 'red', 'rope': 'own',
        'pos': (-2.2, -46.0, 1.35), 'pull_gap': 0.22, 'post_s': 1.25, 'seed': 101,
        'extras': [('chicken', 6.0, -39.0, -1.2), ('pig', -9.0, -52.0, 0.9), ('cow', 9.5, -56.0, -1.5), ('giraffe', 5.5, -72.0, -0.7)],
    },
    'bay-seal': {
        'place': 'bay', 'kind': 'seal', 'mode': 'pen', 'gun': 'red', 'rope': 'scarf',
        'pos': (2.0, -43.0, -1.3), 'pull_gap': 0.20, 'post_s': 1.20, 'seed': 202,
        'extras': [('penguin', -6.0, -38.0, 1.1), ('penguin', 7.5, -42.0, -1.0), ('reindeer', -8.0, -64.0, 0.8), ('seal', 9.0, -54.0, -1.4)],
    },
    'moon-cow': {
        'place': 'moon', 'kind': 'cow', 'mode': 'pen', 'gun': 'moo', 'rope': 'lights',
        'pos': (-1.8, -48.0, 1.25), 'pull_gap': 0.20, 'post_s': 1.78, 'seed': 303,
        'extras': [('chicken', 6.5, -40.0, -1.0), ('pig', -8.5, -54.0, 1.0), ('giraffe', 7.0, -72.0, -0.8)],
    },
    'dino-trike': {
        'place': 'dino', 'kind': 'trike', 'mode': 'pen', 'gun': 'red', 'rope': 'own',
        'pos': (2.2, -48.0, -1.35), 'pull_gap': 0.20, 'post_s': 1.20, 'seed': 404,
        'extras': [('babydino', -5.5, -40.0, 1.1), ('babydino', 8.0, -44.0, -1.1), ('longneck', -7.5, -74.0, 0.6)],
    },
    'savanna-splat': {
        'place': 'savanna', 'kind': 'elephant', 'mode': 'splat', 'gun': 'red', 'rope': 'own',
        'pos': (0.4, -48.0, 0.45), 'pull_gap': 0.16, 'post_s': 1.82, 'seed': 505,
        'extras': [('zebra', -8.5, -52.0, 1.0), ('ostrich', 7.5, -44.0, -1.1), ('zebra', 9.0, -58.0, -1.2)],
    },
}

INIT_SCRIPT = """(() => {
  localStorage.setItem(%r, %r);
  let s = %d;
  Math.random = () => ((s = (s * 16807) %% 2147483647) - 1) / 2147483646;
})()"""

STAGE_JS = """(cfg) => {
  const t = window.__t;
  t.manual(true);
  // Hide all UI overlays for clean store preview video
  for (const id of ['hud', 'over', 'pause', 'shop', 'hint']) {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  }
  // Ensure the target animal is positioned cleanly in frame and clear of cover
  const field = t.game.field;
  const target = field.find((a) => a.kind === cfg.kind);
  if (!target) throw new Error('Target kind not found in field: ' + cfg.kind);
  target.place(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
  target.walkTo(cfg.pos[0] + Math.sin(cfg.pos[2]) * 6, cfg.pos[1] + Math.cos(cfg.pos[2]) * 2);
  // Position a few scenic herd mates around it, move any stragglers out of the direct line of fire
  const used = new Set([target]);
  for (const [k, x, z, yaw] of cfg.extras) {
    const mate = field.find((a) => a.kind === k && !used.has(a));
    if (mate) {
      mate.place(x, z, yaw);
      used.add(mate);
    }
  }
  for (const a of field) {
    if (used.has(a)) continue;
    // Keep bystanders away from the direct ray to target
    if (Math.abs(a.pos.x - cfg.pos[0]) < 8 && a.pos.z > cfg.pos[1] - 4) {
      a.place(a.pos.x < 0 ? -18 : 18, Math.min(a.pos.z, -68), a.yaw);
    }
  }
  // Ensure wanted/unwanted status matches the shot mode
  if (cfg.mode === 'splat') {
    // Make sure target kind is NOT wanted on the current order
    t.game.rules.order = t.game.rules.order.filter((o) => o.kind !== cfg.kind);
    if (!t.game.rules.order.length) t.game.rules.order = [{ kind: 'chicken', need: 2, got: 0, air: 0 }];
  } else {
    if (!t.game.rules.wants(cfg.kind)) {
      t.game.rules.order.unshift({ kind: cfg.kind, need: 1, got: 0, air: 0 });
    }
  }
  window.__previewTarget = target;
  // Let animations settle for a few frames (0.25s) so grass/snow/embers look natural
  t.step(0.25);
  t.draw();
  t.draw();
  return { kind: target.kind, wanted: t.game.rules.wants(target.kind), pulls: target.pullsLeft };
}"""

STEP_AND_QUERY_JS = """(cmd) => {
  const t = window.__t;
  const c = document.getElementById('c');
  const send = (type, x, y) => c.dispatchEvent(new PointerEvent(type, {
    clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse',
    button: type === 'pointermove' ? -1 : 0,
    buttons: type === 'pointerup' ? 0 : 1,
    bubbles: true, cancelable: true,
  }));
  if (cmd && cmd.ev) {
    for (const e of cmd.ev) send(e[0], e[1], e[2]);
  }
  t.step(1 / 60);
  t.draw();
  const target = window.__previewTarget;
  const sp = target.spheres()[0].c.clone().project(t.camera);
  const tx = ((sp.x + 1) / 2) * innerWidth;
  const ty = ((1 - sp.y) / 2) * innerHeight;
  const info = t.info();
  return {
    tx, ty,
    mode: info.mode,
    hookedState: info.hooked ? info.hooked.state : null,
    targetState: target.state,
    targetT: target.t,
    willSplat: target.willSplat,
    fov: t.camera.fov,
  };
}"""


def port_open(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.5)
        return s.connect_ex(('127.0.0.1', port)) == 0


def ensure_server():
    if port_open(PORT):
        return None
    vite_bin = ROOT / 'node_modules' / 'vite' / 'bin' / 'vite.js'
    proc = subprocess.Popen(
        ['node', str(vite_bin), '--host', '127.0.0.1', '--port', str(PORT), '--strictPort'],
        cwd=str(ROOT),
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    for _ in range(60):
        if port_open(PORT):
            return proc
        time.sleep(0.25)
    proc.terminate()
    raise RuntimeError(f'Vite dev server failed to start on port {PORT}')


def save_for(cfg):
    return json.dumps({
        'v': 2,
        'coins': 50000,
        'caught': 500,
        'stars': {},
        'best': {},
        'sound': False,
        'music': False,
        'levels': {'spring': 2, 'winch': 2, 'watch': 0, 'tip': 0, 'lucky': 0},
        'owned': [
            'gun:moo', 'gun:cluck', 'gun:trombone', 'gun:sweet', 'gun:flush',
            'rope:sausages', 'rope:scarf', 'rope:lights',
        ],
        'gun': cfg['gun'],
        'head': 'classic',
        'rope': cfg['rope'],
        'place': cfg['place'],
    })


def film(shape, names):
    _, _, _, (vw, vh) = SHAPES[shape]
    with sync_playwright() as p:
        b = p.chromium.launch(args=[
            '--mute-audio',
            '--use-angle=d3d11',
            '--enable-gpu',
            '--ignore-gpu-blocklist',
        ])
        for name in names:
            cfg = SHOTS[name]
            out = ROOT / 'clips' / f'{shape}-{name}'
            shutil.rmtree(out, ignore_errors=True)
            out.mkdir(parents=True)

            pg = b.new_page(viewport={'width': vw, 'height': vh}, device_scale_factor=2)
            pg.on('pageerror', lambda e: print('PAGE ERROR', str(e)[:200]))
            pg.add_init_script(INIT_SCRIPT % (SAVE_KEY, save_for(cfg), cfg['seed']))
            pg.goto(URL, wait_until='domcontentloaded')
            pg.wait_for_function('() => !!window.__t && window.__t.game.field.length > 0', timeout=25000)
            # Let textures / GLBs finish settling
            pg.wait_for_timeout(400)

            staged = pg.evaluate(STAGE_JS, cfg)
            # Initial mouse position: slightly off-center for a natural sweep onto target
            st = pg.evaluate(STEP_AND_QUERY_JS, {'ev': [('pointermove', vw * 0.5, vh * 0.45)]})
            cx, cy = vw * 0.5, vh * 0.45

            frame_idx = 0

            def capture(ev=None):
                nonlocal frame_idx, st
                st = pg.evaluate(STEP_AND_QUERY_JS, {'ev': ev} if ev else None)
                pg.screenshot(path=str(out / f'f{frame_idx:05d}.jpg'), type='jpeg', quality=93)
                frame_idx += 1
                return st

            # Phase 1: Brief establishing view + smooth sweep toward target (0.28s = 17 frames)
            for f in range(17):
                cx += (st['tx'] - cx) * 0.16
                cy += (st['ty'] - cy) * 0.16
                capture([('pointermove', cx, cy)])

            # Phase 2: Hold pointer down to zoom in cleanly onto target (0.42s = 25 frames)
            cx = st['tx']
            cy = st['ty']
            capture([('pointermove', cx, cy), ('pointerdown', cx, cy)])
            for f in range(24):
                cx += (st['tx'] - cx) * 0.35
                cy += (st['ty'] - cy) * 0.35
                capture([('pointermove', cx, cy)])

            # Phase 3: Fire!
            cx, cy = st['tx'], st['ty']
            capture([('pointermove', cx, cy), ('pointerup', cx, cy)])

            # Phase 4: Flight of plunger -> hooked -> yank loop -> stretch -> launch!
            hooked_wait = 0.0
            launched = False
            post_frames = int(cfg['post_s'] * FPS)
            post_done = 0
            max_frames = 360

            while frame_idx < max_frames:
                ev = None
                if st['mode'] == 'hooked' and st['hookedState'] == 'hooked':
                    hooked_wait += 1 / FPS
                    if hooked_wait >= cfg['pull_gap']:
                        ev = [('pointerdown', vw * 0.5, vh * 0.5), ('pointerup', vw * 0.5, vh * 0.5)]
                        hooked_wait = 0.0
                else:
                    hooked_wait = 0.0

                capture(ev)

                if not launched and st['targetState'] == 'fly':
                    launched = True
                if launched:
                    post_done += 1
                    if post_done >= post_frames:
                        break

            secs = frame_idx / FPS
            print(f'{shape} {name}: {frame_idx} frames ({secs:.2f}s) launched={launched} end_state={st["targetState"]} staged={staged}')
            pg.close()
        b.close()


def make_contact_sheet(shape, names):
    cols = 5
    rows = len(names)
    tw, th = (384, 216) if shape == '16x9' else (216, 324)
    sheet = Image.new('RGB', (tw * cols, th * rows), (20, 20, 20))
    for r, name in enumerate(names):
        frames = sorted((ROOT / 'clips' / f'{shape}-{name}').glob('f*.jpg'))
        if not frames:
            continue
        picks = [frames[int(i * (len(frames) - 1) / (cols - 1))] for i in range(cols)]
        for c, fp in enumerate(picks):
            im = Image.open(fp).resize((tw, th), Image.Resampling.LANCZOS)
            sheet.paste(im, (c * tw, r * th))
    out_path = ROOT / 'clips' / f'contact-{shape}.jpg'
    sheet.save(out_path, 'JPEG', quality=88)
    print(f'wrote clips/contact-{shape}.jpg')


def cut(shape, names):
    video, cover, (w, h), _ = SHAPES[shape]
    up = ROOT / 'crazygames-upload'
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-loop', '1', '-framerate', str(FPS), '-t', str(COVER_SECONDS), '-i', str(up / cover)]
    parts = [f'[0]scale={w}:{h}:force_original_aspect_ratio=increase:flags=lanczos,crop={w}:{h},setsar=1,format=yuv420p[v0]']
    for i, name in enumerate(names, 1):
        cmd += ['-framerate', str(FPS), '-i', str(ROOT / 'clips' / f'{shape}-{name}' / 'f%05d.jpg')]
        parts.append(f'[{i}]scale={w}:{h}:flags=lanczos,setsar=1,format=yuv420p[v{i}]')
    n = len(names) + 1
    graph = ';'.join(parts) + ';' + ''.join(f'[v{i}]' for i in range(n)) + f'concat=n={n}:v=1:a=0[v]'
    subprocess.run(
        cmd + [
            '-filter_complex', graph, '-map', '[v]', '-an', '-r', str(FPS),
            '-c:v', 'libx264', '-preset', 'slow', '-crf', '22',
            '-maxrate', '12M', '-bufsize', '24M', '-pix_fmt', 'yuv420p',
            '-movflags', '+faststart', str(up / video),
        ],
        check=True,
    )
    # Report duration & size
    probe = subprocess.check_output([
        'ffprobe', '-v', 'error', '-show_entries', 'format=duration,size',
        '-of', 'default=noprint_wrappers=1', str(up / video),
    ], text=True).strip().replace('\n', ', ')
    print(f'wrote crazygames-upload/{video} ({probe})')


def main():
    args = sys.argv[1:]
    only = args[args.index('--only') + 1].split(',') if '--only' in args else list(SHOTS)
    shapes = [a for a in args if a in SHAPES] or list(SHAPES)
    cut_only = '--cut-only' in args
    want_contact = '--contact' in args

    server = None if cut_only else ensure_server()
    try:
        for s in shapes:
            if not cut_only:
                film(s, only)
            present = [n for n in SHOTS if (ROOT / 'clips' / f'{s}-{n}').exists()]
            if want_contact:
                make_contact_sheet(s, present)
            cut(s, present)
    finally:
        if server is not None:
            server.terminate()
            try:
                server.wait(timeout=5)
            except subprocess.TimeoutExpired:
                server.kill()


if __name__ == '__main__':
    main()
