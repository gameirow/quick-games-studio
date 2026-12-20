# Handoff: Yoink's first minutes (2026-12-20)

Goal: maximise the odds that CrazyGames accepts Yoink. Their reviewer judges the first few minutes, and Yeet & Upgrade was rejected for "overall quality" on 2026-12-17. Its lessons: early runs must always improve, screens must be clean (about 80% less on screen than Claude's habit), and there should be no explainer cards.

**Nothing here is committed.** The work sits uncommitted in this folder, mixed into the same files as other sessions' uncommitted Yoink work (art, animals, places). Commit only what you mean to, and only when the user asks.

## What changed and why

| Change | Where | Measured |
|---|---|---|
| Haunted Swamp fog: a bank every 22 s from 6 s in. It rolls in over 2 s, stays thick for 5, lifts over 2, then 13 s clear (was thick for 10, 8 s clear). | `src/round.ts` (fogWave) | Type-checked only; not played |
| Animals no longer hop or stretch at a round's start. `place()` now clears leftover hop, stretch, head swing, panic and springs; an animal that starts out eating has its head down already. | `src/animal.ts` `place()` / `placeInField()` | 5 restarts after messy rounds: 0 hops in the first second (was up to 0.6 units) |
| Smooth accuracy bonus ×(1 + 0.5 × accuracy²), top ×1.5. The cliff at 8 right animals and the steps at 0, 1 and more wrong animals are gone. | `src/rules/pay.ts` `timesFor` | See the next row |
| Every filled order pays a flat $60 (was 25 × the order's number). | `src/rules/orders.ts` `ORDER_PRIZE` | Both rows, on 16 sloppy rounds: relative swing (CV) 0.40 → 0.30, worst round $167 → $301, average $485 → $591 |
| Star prizes $150 / $300 / $600 (were $200 / $400 / $800), so round 1 is less of a windfall. | `src/rules/pay.ts` `STAR_PRIZE` | |
| Upgrades: 3 bigger levels at $400 / $1,200 / $3,000 (were 5 at $250 → $2,500). Per level: Spring +12% speed, Winch −16% wait, Watch +4 s, Tip Jar +20% pay, Lucky Shoe +0.1 gold chance and +1.4 s power-ups. Old saves above 3 are clamped to 3. | `src/rules/shop.ts`, `src/rules/save.ts` comment | |
| Results card: TIME!, stars, YOU EARN (this round's pay only) and the two buttons. Star and chore prizes go on their own line ("+$450 star prize · +$160 chore"), still banked. No sum rows, no next-star line. The chore shows from round 2 on. The place chips show open places only, and only once 2+ are open. No next-unlock bar. | `src/hud.ts` `results()`, `src/hud.css`, `src/places.ts`, `src/round.ts` (`first` flag) | See the next table |
| The workshop opens on Upgrades (now the first tab) and picks the first affordable one. | `src/workshop.ts` | Checked in the browser |
| Phone: `portraitFov` 62 → 56 (animals about a quarter bigger, 10.3 of 15 in view vs 10.7). Touch buttons are 44 px, stacked down the right edge in portrait. The hint sits above the gun in portrait. | `src/tuning.ts`, `src/hud.css` | Checked at 375×812; 52 lost a third of the animals from view |
| Submission notes rewritten: shorter description, "rebuild before submitting", what's missing. | `crazygames-upload/SUBMISSION-INFO.md` | |

Tests were updated to the new rules: `tests/orders`, `pay`, `shop` and `save`. **75/75 pass, `tsc --noEmit` clean.**

### A new player's first five rounds, after the change

Simulated players bought upgrades between rounds; each figure is YOU EARN:
- sloppy: 577 → 1205 → 1367 → 1195 → 1505; 794 → 1204 → 1126 → 1510 → 1585; 710 → 911 → 942 → 1282 → 1451; 735 → 695 → 883 → 603 → 1060
- average: 737 → 934 → 1504 → 843 → 1358; 990 → 1080 → 1242 → 1813 → 1681; 483 → 1343 → 1589 → 1406 → 1571; 841 → 649 → 1306 → 1497 → 2146

Round 2 beat round 1 in 6 of 8 runs (the two drops: −5% and −23%), and round 5 is about 1.5–2.5× round 1. Before the change, the card's number roughly halved in round 2, because round 1 included every star prize.

## Still open, most important first
1. **Portrait cover** (800×1200). The user makes it in Nano Banana.
2. **Two silent 15–20 s preview videos** (16:9 and 2:3). The studio memory note `filming-game-videos` has the Playwright clock tip.
3. **A fresh upload build:** `npm run package`. The zip from Dec 16 is stale, and the portal takes loose files as a new `game-files-vN` folder.
4. **A play on a real phone**, portrait and landscape: the new buttons, hint and camera.
5. **The user hasn't played any of this yet**: the fog timing, the new card, upgrade feel, the bigger phone view.
6. **Remaining luck.** Finished orders still add time, so a good start snowballs. The leftover swing is mostly skill, but 2 of 8 runs still dipped in round 2.
7. **Two small quirks:**
   - The HUD cash during a round ($585) differs from YOU EARN ($839), because the accuracy bonus is applied at the end.
   - Locked places are now hidden entirely, so there's no teaser for what's next. The "X is open!" note still shows when one opens.

## How it was measured
- `npm run dev` (port 5190), then the dev hook `window.__t`: `manual(true)`, `step(sec)`, `draw()`, `seen()`, `restart()`. `tests/bot.js` plays rounds: `(await import('/tests/bot.js')).default({ rounds, skill: 'sloppy' | 'average' | 'sharp', touch })`.
- The bot restores the save after each call. To keep purchases between rounds, temporarily set `window.structuredClone = (x) => x` during the run, then restore it.
- Runtime tuning can be changed live: `const { VIEW } = await import('/src/tuning.ts')`.
- When the Browser pane is hidden, screenshots can be cropped or stale. Read DOM rects with JS, or show the pane first.
- The browser's save was left empty (`localStorage['yoink-that-cow']` removed).
