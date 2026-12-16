// Test only: plays whole rounds through real pointer events on a hand-stepped clock, with human-ish reactions and shaky aim.
// react: seconds before acting on what it sees. shake: aim wobble in px. lead: 0..1, how well it aims ahead.
// careful: chance it notices it hooked a wrong animal and waits instead of yanking.
window.bot = (rounds = 3, skill = {}, type = 'mouse') => {
  const { react = 0.35, shake = 14, lead = 0.5, careful = 0.8, max = 400, level = 1 } = skill;
  const c = document.getElementById('c'), F = 1 / 60, res = [], touch = type === 'touch';
  c.setPointerCapture = () => {}; __t.manual();
  let x = innerWidth / 2, y = innerHeight / 2, t = 0;
  const tick = () => { __t.step(F, false); t += F; };
  const ev = (n) => c.dispatchEvent(new PointerEvent(n, { clientX: x, clientY: y, pointerId: 1, pointerType: type, bubbles: true }));
  for (let r = 0; r < rounds; r++) {
    __t.restart(); if (level > 1) __t.setLevel(level); t = 0;
    let target = null, held = false, on = 0, think = react, wait = 0, hookedAt = -1, decide = true, px = 0, py = 0, vx = 0, vy = 0, busy = 0, hits = 0, wx = 0, wy = 0, aimT = 0, lastDone = 0;
    const times = [], why = {};
    while (t < max) {
      tick(); const i = __t.info(); if (i.phase === 'over') break;
      if (i.done > lastDone) { lastDone = i.done; times.push(Math.round(t)); }
      if (i.mode !== 'aim') {
        target = null; think = react; on = 0; aimT = 0; busy += F;
        if (i.mode === 'hooked') {
          if (hookedAt < 0) { hookedAt = t; hits++; decide = i.wantHooked || Math.random() > careful; wait = react; if (!i.wantHooked) why[i.hookedKind] = (why[i.hookedKind] || 0) + 1; }
          else if (decide && t - hookedAt > wait && i.hooked === 'hooked') { ev('pointerdown'); wait = t - hookedAt + 0.22; }
        } else hookedAt = -1;
        if (busy > 12) { res.push('STUCK ' + JSON.stringify(i)); break; }
        continue;
      }
      busy = 0; hookedAt = -1; think -= F; if (think > 0) continue;
      const seen = __t.seen(), cx = touch ? innerWidth / 2 : x, cy = touch ? innerHeight / 2 : y;
      if (!target || !seen.some((s) => s.a === target)) {
        const vis = seen.filter((s) => s.x > 10 && s.x < innerWidth - 10 && s.y > 0 && s.y < innerHeight), cost = (s) => Math.hypot(s.x - cx, s.y - cy) + s.d * 2;
        vis.sort((a, b) => cost(a) - cost(b)); target = vis[0] ? vis[0].a : null; px = NaN; on = 0;
        if (!target) { if (held) { ev('pointercancel'); held = false; } continue; }
      }
      const s = seen.find((q) => q.a === target); if (isNaN(px)) { px = s.x; py = s.y; vx = vy = 0; }
      if (!touch || on) { vx += ((s.x - px) / F - vx) * 0.1; vy += ((s.y - py) / F - vy) * 0.1; }
      px = s.x; py = s.y; aimT += F;
      wx += (Math.random() - 0.5) * shake - wx * 0.12; wy += (Math.random() - 0.5) * shake - wy * 0.12;
      const fl = s.d / __t.tune.shotSpeed, dx = s.x + (held ? Math.max(-120, Math.min(120, vx * fl * lead)) : 0) + wx - cx, dy = s.y + wy - cy, e = Math.hypot(dx, dy), k = Math.min(0.16, 22 / Math.max(1, e));
      if (touch) { if (!held) { x = innerWidth / 2; y = innerHeight * 0.6; ev('pointerdown'); held = true; } x += dx * k * 0.6; y += dy * k * 0.6; ev('pointermove'); }
      else { x += dx * k; y += dy * k; ev('pointermove'); if (!held && e < 60) { ev('pointerdown'); held = true; px = NaN; } }
      on = e < 20 ? on + 1 : 0; if (held && aimT > 0.35 && on > 6) { ev('pointerup'); held = false; }
    }
    const i = __t.info(); res.push(`${t.toFixed(0)}s orders ${i.done} right ${i.caughtN} wrong ${i.wrongN} shots ${i.shots} hit ${hits} $${i.cash} wrongHooks ${JSON.stringify(why)} at ${times.join(',')}`);
  }
  return res.join('\n');
};
