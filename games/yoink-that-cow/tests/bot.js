// Simulated players, for the dev page only. In the console: (await import('/tests/bot.js')).default({ touch: false, rounds: 3, skill: 'average' })
// They press, drag and let go with real pointer events; the game is stepped by hand, so a round takes a second.
const SKILL = { sloppy: { wait: 0.75, miss: 0.5, wrong: 0.25 }, average: { wait: 0.45, miss: 0.28, wrong: 0.07 }, sharp: { wait: 0.25, miss: 0.1, wrong: 0 } };
export const send = (type, x, y, id = 1, kind = 'mouse') => document.getElementById('c').dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: id, pointerType: kind, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1, bubbles: true, cancelable: true }));
export default async function bot({ touch = false, rounds = 3, skill = 'average' } = {}) {
  const t = window.__t, S = SKILL[skill], kind = touch ? 'touch' : 'mouse', out = []; t.manual(); const draw = t.renderer.render; t.renderer.render = () => {}; const save = structuredClone(t.game.save), key = 'yoink-that-cow', stored = localStorage.getItem(key); // what they earn is not yours to keep
  const rnd = (a) => (Math.random() + Math.random() - 1) * a, put = (type, x, y) => send(type, x, y, 1, kind), mid = [innerWidth / 2, innerHeight / 2];
  try {
    for (let n = 0; n < rounds; n++) {
      if (t.info().state !== 'ready') { t.step(0.7); for (const k of [1, 2]) dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); } // the first press finishes the sums, the second plays again if (t.info().state !== 'ready') throw new Error('did not restart');
      let time = 0, idle = 0, worst = 0, rash = false; const step = (s) => { t.step(s); time += s; }, log = { hits: 0 };
      while (t.info().state !== 'over' && time < 400) {
        const i = t.info(); idle += 0.1; worst = Math.max(worst, idle);
        if (i.mode === 'hooked') { if (i.hooked.state === 'hooked' && (i.hooked.wanted || rash)) { step(0.12 + Math.random() * 0.15); if (t.info().mode === 'hooked') { put('pointerdown', ...mid); put('pointerup', ...mid); idle = 0; } } step(0.1); continue; }
        if (i.mode !== 'aim') { step(0.1); continue; }
        const all = t.seen().filter((q) => !q.hidden && q.x > 20 && q.x < innerWidth - 20 && q.y > 0 && q.y < innerHeight), want = all.filter((q) => q.wanted), pick = want.sort((a, b) => a.d - b.d)[Math.floor(Math.random() * Math.min(3, want.length))];
        if (!pick) { if (touch) { put('pointerdown', ...mid); put('pointermove', mid[0] + rnd(250), mid[1]); put('pointercancel', ...mid); } else put('pointermove', mid[0] + rnd(innerWidth * 0.9), mid[1] + rnd(60)); step(0.4); continue; }
        step(S.wait * (0.7 + Math.random() * 0.6)); const find = () => t.seen().find((q) => q.a === pick.a); let q = find(); if (!q || t.info().mode !== 'aim') continue;
        let x = touch ? mid[0] : q.x, y = touch ? mid[1] : q.y; if (!touch) put('pointermove', x, y); put('pointerdown', x, y); if (touch) { for (let k = 1; k < 4; k++) put('pointermove', x + 4 * k, y); x += 12; } step(0.3);
        let before = find(); for (let k = 0; k < 10 && before; k++) { step(0.05); q = find(); if (!q) break; // follow it
          const aim = touch ? mid : [x, y], gain = touch ? 1 / 1.7 : 1 / 2.5; x += (q.x + rnd(4) - aim[0]) * gain; y += (q.y + rnd(4) - aim[1]) * gain; put('pointermove', x, y); before = q; }
        const off = S.miss * (innerHeight / 14); x += rnd(off); y += rnd(off); put('pointermove', x, y); step(0.05); put('pointerup', x, y); const shots = t.info().shots; if (shots) idle = 0; step(0.1);
        for (let k = 0; k < 20 && t.info().mode === 'shot'; k++) step(0.05); if (t.info().mode === 'hooked') { log.hits++; rash = Math.random() < S.wrong * 2; } // hooked the wrong one: some yank anyway
      }
      const i = t.info(); out.push({ seconds: Math.round(time), right: i.right, wrong: i.wrong, orders: i.done, money: i.money, shots: i.shots, hits: log.hits, longestIdle: +worst.toFixed(1), state: i.state, animals: i.field + i.spare + i.guests.length }); await new Promise((r) => setTimeout(r));
    }
  } finally { t.renderer.render = draw; Object.assign(t.game.save, save); if (stored === null) localStorage.removeItem(key); else localStorage.setItem(key, stored); }
  return out;
}
/** Puts small pictures side by side: const film = filmstrip(2, 2); film.add(); ... await film.post(url). */
export function filmstrip(cols, rows, w = 640, h = 360) {
  const o = document.createElement('canvas'), g = o.getContext('2d'); let n = 0; o.width = w * cols; o.height = h * rows;
  return { add() { const t = window.__t; t.draw(); t.draw(); const c = t.renderer.domElement, k = Math.max(w / c.width, h / c.height); g.save(); g.beginPath(); g.rect((n % cols) * w, Math.floor(n / cols) * h, w, h); g.clip(); g.drawImage(c, (n % cols) * w + (w - c.width * k) / 2, Math.floor(n / cols) * h + (h - c.height * k) / 2, c.width * k, c.height * k); g.restore(); n++; }, async post(url) { const b = await new Promise((r) => o.toBlob(r, 'image/jpeg', 0.85)); return (await fetch(url, { method: 'POST', body: b })).status; } };
}
