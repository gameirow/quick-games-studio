"""Finds the busiest flights for the preview video's shots: python scripts/scout.py (game running on 5174)."""
import json, random, sys
from playwright.sync_api import sync_playwright
random.seed(5)
# name: (x range, speed range, seconds, upgrade level, must it end on the crash?)
T = {
  'action': ((280, 620), (30, 42), 3.2, 6, False),
  'desert': ((950, 1600), (30, 44), 1.3, 10, False),
  'beach': ((2000, 3000), (30, 44), 1.3, 10, False),
  'friday': ((3400, 4800), (30, 44), 1.3, 10, False),
  'weekend': ((5300, 6900), (30, 44), 1.3, 10, False),
  'crash': ((5300, 6900), (36, 50), 4.2, 1, True),
}
only = sys.argv[1:] or list(T)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--mute-audio'])
    pg = b.new_page(viewport={'width': 960, 'height': 540})
    pg.goto('http://localhost:5174/?clip=16x9&weather=clear&xmas=0&lang=en&q=high')
    pg.wait_for_timeout(1500)
    for k in only:
        xr, vr, secs, lv, land = T[k]
        best = []
        for _ in range(70):
            place = {'x': random.randint(*xr), 'y': round(random.uniform(1.5, 14 if land else 6), 1), 'vx': random.randint(*vr), 'vy': random.randint(-8, 5)}
            h0 = round(random.uniform(0, secs * .8), 2)
            holds = [] if random.random() < .5 else [[h0, round(h0 + .35, 2)]]
            for r in pg.evaluate('([c,s,h,l])=>__clip.scout(c,s,h,60,l)', [{'place': place, 'levels': lv}, secs, holds, land])[:1]:
                best.append((r['score'], r['seed'], json.dumps(place), holds, r['ev']))
        for r in sorted(best, reverse=True)[:3]:
            print(k, *r)
    b.close()
