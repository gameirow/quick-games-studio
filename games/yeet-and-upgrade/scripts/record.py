"""Records gameplay frame by frame (smooth whatever the PC's speed), for "early version vs now" videos. Silent.

  python scripts/record.py <url> <out.mp4> <css width> <css height> <seconds> <save.json> [scale]

The game must be running (dev server). Needs Playwright's Chromium and ffmpeg.
"""
import subprocess
import sys

from playwright.sync_api import sync_playwright

url, out, w, h, secs, save_file = sys.argv[1:7]
FPS = 30
save = open(save_file, encoding='utf-8').read()
# [second, down?]: charge, launch, then rocket holds and taps.
PLAN = [(1.0, 1), (1.95, 0), (2.9, 1), (4.9, 0), (6.0, 1), (6.1, 0), (7.6, 1), (9.0, 0), (10.2, 1), (10.3, 0), (11.6, 1), (12.6, 0)]
INIT = """(() => { localStorage.setItem('yeet-and-upgrade:v1', %r);
  let s = 12345; Math.random = () => ((s = (s * 16807) %% 2147483647) - 1) / 2147483646; })()"""

with sync_playwright() as p:
    b = p.chromium.launch(args=['--mute-audio'])
    page = b.new_page(viewport={'width': int(w), 'height': int(h)}, device_scale_factor=float(sys.argv[7]) if len(sys.argv) > 7 else 2)
    page.on('pageerror', lambda e: print('PAGE ERROR', str(e)[:200]))
    page.add_init_script(INIT % save)
    page.clock.install(time='2026-12-09T12:00:00')
    page.goto(url)
    page.wait_for_timeout(1500)
    # Windows that open by themselves at the start (daily paycheck and so on).
    for _ in range(8):
        page.clock.run_for(1500)
        page.evaluate("[...document.querySelectorAll('#ui > .panelwrap:not(.hidden) button:not(.hidden)')].pop()?.click()")
        page.wait_for_timeout(60)
    page.add_style_tag(content='.thing, .newthing, .thingcard { display: none !important; }')
    ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', str(FPS), '-c:v', 'mjpeg', '-i', '-',
                           '-c:v', 'libx264', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], stdin=subprocess.PIPE)
    plan = list(PLAN)
    for i in range(int(float(secs) * FPS)):
        while plan and plan[0][0] <= i / FPS:
            (page.keyboard.down if plan.pop(0)[1] else page.keyboard.up)(' ')
        page.clock.run_for(33 if i % 3 else 34)
        # CSS animations follow the recorded time too, not the wall clock.
        page.evaluate("ms => { for (const a of document.getAnimations()) { a.pause(); a.currentTime = Number(a.currentTime ?? 0) + ms; } }", 1000 / FPS)
        ff.stdin.write(page.screenshot(type='jpeg', quality=94))
    ff.stdin.close()
    ff.wait()
    b.close()
print('wrote', out)
