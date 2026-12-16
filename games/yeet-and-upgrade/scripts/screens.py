"""Layout check on many screen sizes: opens the game, shows every floating message at once, looks for overlaps.

  python scripts/screens.py <output folder> [chromium|webkit|firefox] [name,name]   (dev server on port 5174)
"""
import json
import sys
from datetime import date
from pathlib import Path

from playwright.sync_api import sync_playwright

OUT = Path(sys.argv[1])
ENGINE = sys.argv[2] if len(sys.argv) > 2 else 'chromium'
ONLY = sys.argv[3].split(',') if len(sys.argv) > 3 else None
# name: width, height, touch
SIZES = {
    'phone-tiny': (568, 260, 1), 'phone-old': (667, 310, 1), 'android-bars': (780, 290, 1), 'iphone-chrome': (725, 331, 1),
    'iphone-safari': (750, 342, 1), 'android-full': (915, 412, 1), 'cg-mobile': (800, 450, 1),
    'phone-up-small': (360, 600, 1), 'phone-up': (390, 760, 1),
    'cg-821': (821, 462, 0), 'cg-907': (907, 510, 0), 'cg-tablet': (1080, 607, 1),
    'ipad-mini-up': (744, 1060, 1), 'ipad': (1024, 700, 1), 'ipad-up': (820, 1110, 1), 'ipad-pro': (1366, 950, 1),
    'laptop': (1366, 640, 0), 'desktop': (1920, 970, 0), 'ultrawide': (2560, 1000, 0),
}
D = date.today()
SAVE = {'runs': 6, 'dreamed': True, 'cash': 25900, 'best': 1287, 'daily': f'{D.year}-{D.month}-{D.day}', 'streak': 1}
# Windows to open one by one: the main button of each must be on screen without scrolling.
WINDOWS = {
    'daily': "__yeet.ui.dailyOffer(3,3,1,1)",
    'reveal': "__yeet.ui.reveal({icon:'✉️',title:'Daily Paycheck',tier:'Day 3 streak',tierClass:'common',amount:120,onTick(){},onPop(){}})",
    'perk': "__yeet.ui.perkChoice('TUESDAY',[{icon:'🪂',name:'Big Chute',desc:'Parachute lasts 50% longer.'},{icon:'💥',name:'Wrecking Ball',desc:'Smash things without slowing down.'}])",
    'promo': "__yeet.ui.promotionOffer({toIcon:'📎',fromTitle:'Intern',toTitle:'Assistant',pay:2,dragCut:0.1,goalName:'AIRPORT',goalDist:9000})",
}
BUTTON = '''() => { const b = [...document.querySelectorAll('.panelwrap:not(.hidden) .btnrow button, .panelwrap:not(.hidden) .perk')].filter(e => e.checkVisibility()); if (!b.length) return 'no button';
  const out = b.map(e => { const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, t = document.elementFromPoint(x, r.bottom - 5);
    return r.height < 30 ? 'small button ' + Math.round(r.height) : r.bottom > innerHeight || !t || !(e === t || e.contains(t)) ? 'button cut off' : 0 }).filter(Boolean); return out.join(' ') || 'ok' }'''
RECTS = '''sel => sel.map(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect();
  return r.width && getComputedStyle(e).visibility !== 'hidden' ? {s, l: r.left, r: r.right, t: r.top, b: r.bottom} : null }).filter(Boolean)'''
HUD = ['.topbar .pill', '.rankpill', '.shopbtn', '.boardbtn', '.langbtn', '.topbar .iconbtn:last-child', '#ui .chal', '.goal', '.coffeerow', '.toast', '.thing']


def hit(a, b, pad=1):
    return a['l'] < b['r'] - pad and b['l'] < a['r'] - pad and a['t'] < b['b'] - pad and b['t'] < a['b'] - pad


def check(name, what, rects, w, h):
    out = []
    for i, a in enumerate(rects):
        if a['l'] < -1 or a['t'] < -1 or a['r'] > w + 1 or a['b'] > h + 1:
            out.append(f"{a['s']} off screen")
        out += [f"{a['s']} x {b['s']}" for b in rects[i + 1:] if hit(a, b)]
    print(f'{name:15} {w}x{h} {what:7}', 'ok' if not out else '  '.join(out))


OUT.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    b = getattr(p, ENGINE).launch()
    for name, (w, h, touch) in SIZES.items():
        if ONLY and name not in ONLY:
            continue
        ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=bool(touch))
        pg = ctx.new_page()
        pg.on('pageerror', lambda e: print('  PAGE ERROR', str(e)[:200]))
        pg.add_init_script(f"if(!localStorage.getItem('yeet-and-upgrade:v1'))localStorage.setItem('yeet-and-upgrade:v1', {json.dumps(json.dumps(SAVE))});sessionStorage.setItem('yeet-rotate-ok','1')")
        pg.goto('http://localhost:5174/?weather=clear&xmas=0')
        pg.wait_for_timeout(1500)
        # Same as the Basic Launch build: no ad buttons, no leaderboard.
        pg.add_style_tag(content='#ui .boardbtn{display:none!important}')
        pg.evaluate("()=>{__yeet.ui.adsOff=true;document.querySelectorAll('.coffeerow button:not(.coffeecash)').forEach(e=>e.style.display='none')}")
        pg.wait_for_timeout(1200)
        pg.screenshot(path=OUT / f'{name}-1aim.png')
        check(name, 'aim', pg.evaluate(RECTS, HUD), w, h)
        pg.evaluate('()=>{__yeet.freeze(true);__yeet.stage(60,3,16,2);__yeet.advance(0.5)}')
        him = pg.evaluate('()=>__yeet.crowd()')
        pg.wait_for_timeout(700)
        pg.screenshot(path=OUT / f'{name}-2fly.png')
        r = him['r'] * 0.9
        rects = pg.evaluate(RECTS, ['.topbar .pill', '.rankpill', '.topbar .iconbtn:last-child', '.toast', '.thing'])
        rects += [{'s': f"'{n['text']}'", **{k: n[k] for k in 'lrtb'}} for n in him['notes']]
        if him.get('praise'):
            q = him['praise']
            rects.append({'s': 'praise', 'l': q['x'] - q['w'] / 2, 'r': q['x'] + q['w'] / 2, 't': q['y'] - q['h'] / 2, 'b': q['y'] + q['h'] / 2})
        rects.append({'s': 'HIM', 'l': him['x'] - r, 'r': him['x'] + r, 't': him['y'] - r, 'b': him['y'] + r})
        check(name, 'flight', rects, w, h)
        pg.evaluate('()=>{__yeet.freeze(false);__yeet.stage(90,0.6,2,0)}')
        pg.wait_for_timeout(6500)
        pg.screenshot(path=OUT / f'{name}-3end.png')
        res = ['summary ' + pg.evaluate(BUTTON)]
        pg.evaluate("()=>{document.querySelectorAll('.panelwrap').forEach(e=>e.classList.add('hidden'))}")
        for win, js in WINDOWS.items():
            pg.evaluate(f'()=>{{{js}}}')
            pg.wait_for_timeout(2400 if win == 'reveal' else 900)
            pg.screenshot(path=OUT / f'{name}-4{win}.png')
            res.append(f'{win} ' + pg.evaluate(BUTTON))
            pg.evaluate("()=>[...document.querySelectorAll('.panelwrap.reveal')].forEach(e=>e.remove())")
        print(f'{"":15} windows:', ' | '.join(res))
        ctx.close()
    b.close()
