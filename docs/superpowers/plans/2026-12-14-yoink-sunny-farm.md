# Yoink That Cow! Sunny Farm Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Build the real game up to a complete, fun Sunny Farm: first one giraffe in the final art (the user judges it), then the whole 60-second round with rewards and power-ups (the user plays it).

**Architecture:** Three.js scene seen from a fixed lookout. Rules (orders, pay, pickups, saving) are pure TypeScript with no Three.js, tested with Node. Art is made by scripts: Blender without its window writes `.glb`, Python cuts the painted backgrounds. Each animal is one skinned model driven by a shared rig.

**Tech Stack:** TypeScript, Vite 6, Three.js 0.174, Node 24's built-in test runner, Blender 5.2, Python with Pillow and NumPy.

**Spec:** `docs/superpowers/specs/2026-12-14-plunger-game-design.md`. The workshop, the gun designs and the other three places get their own plan after the user has played the farm.

## Global Constraints
- Folder: `games/yoink-that-cow/`. `games/plunger-test/` is a reference for feel and numbers, never imported.
- First download at most 20 MB, aim under 5 MB. 60 frames a second on weak laptops and phones.
- First shot within 3 seconds of loading, no menu first. Play again in under 0.4 seconds, also with Space.
- Mouse and touch play equally well. Phones get a more forgiving aim, also for coins and power-ups.
- Messages are small, rare and varied, and never cover the plunger, the target or the WANTED board. Screen messes clear within 3 seconds.
- Every stage of a yank has at least 3 sounds, never the same one twice in a row.
- The clock never goes above 90 seconds.
- Scenery never uses an animal's colour: no pink or white flowers.
- Saving goes through `shared/storage.ts`, the portal through `shared/portalSdk.ts`. No ads in this stage.
- PEGI 12, original names and art. The player-facing verb is "yoink".
- All tunable numbers live in `src/tuning.ts`.
- The studio folder is not a git repository: there are no commit steps. Each task ends with its checks passing.

## Review Focus
1. **The tab is hidden mid-round and comes back:** the clock must not have run on, and no animal may have jumped. (Task 7)
2. **A wanted animal is in the air when the clock hits zero:** it still counts, then the round ends. (Task 4)
3. **Two fingers on the screen, or a finger sliding off the edge:** no stuck zoom, no double shot. (Task 7)
4. **Saved data is missing, damaged or from an older version:** the game starts with sensible defaults and keeps what it can. (Task 5)
5. **A painted background or model fails to load:** the round still starts, with the plain hills. (Task 1)

## Files
| File | Job |
|---|---|
| `art/src/*.jpeg` | The user's pictures, untouched |
| `art/backdrop.py` | Picture in, seamless transparent strip out |
| `art/blender/props.py`, `art/blender/giraffe.py`, `art/blender/kit.py` | Models; `kit.py` holds shared helpers |
| `public/art/*` | What the game downloads |
| `src/tuning.ts` | Every number |
| `src/field.ts`, `src/grass.ts`, `src/backdrop.ts` | Ground, props, light; grass; painted background |
| `src/rig.ts` | Loads an animal model; stretch, flop, face |
| `src/animal.ts` | What an animal does: graze, notice, flee, get yanked, crash, sit in the pen |
| `src/rules/orders.ts`, `pay.ts`, `pickups.ts`, `save.ts` | Pure rules |
| `src/gun.ts`, `src/aim.ts`, `src/hud.ts`, `src/sound.ts` | Gun and rope; input; screen; sound |
| `src/round.ts`, `src/main.ts` | Joins it together |
| `tests/*.test.ts` | Rules tests, run by `npm test` |

---

# Stage 1: one giraffe. Stop for the user.

**State, 15 December 2026, night:** Task 11 is done apart from the user's own play. **Funny sounds** (added on request): jaw-harp launch (`twangBoing`), slide whistle (`whistleSlide`), wrong animal clown horn and kazoo (`wrong` is now a set of 3), dazed birds, cuckoo or wobbly spring after 35% of right landings (`FUNNY.dazed`), bowling pins on a bull rampage, a raspberry with the skunk gas, a choir on a golden catch, a sad trombone on a card with no stars; 94 sounds, 8.5 MB in memory, nothing to download. **Quality** (`src/quality.ts`, numbers in `QUALITY`): 90 frames at a time, if one in ten is slower than 1/45 s it gives up sharpness (pixel ratio 1.75 cap to 1), then shadows, then grass to 45% and `bg-farm-low.webp`; never back up; frames over 0.25 s (hidden tab, ad) are ignored. Measured side by side at 800x685: 14.7 ms full, 11.2 after sharpness, 9.1 after shadows, 9.3 after grass (no gain on this chip; triangles 313,000 to 269,000). **Portal**: `main.ts` sends loadingStart, loadingFinished and gameplayStart on the first frame (the gun is ready at once), gameplayStop when the card shows, gameplayStart on Play again; ads pause the game and mute; CrazyGames' muteAudio setting is followed (`mute()` in `sound.ts`). Saving is still local only: CrazyGames' cloud save (Yeet's `useCrazyGamesData`) is not wired yet, needed before submitting. **Packing**: `npm run package` builds and writes `yoink-that-cow-crazygames.zip` (SDK tag switched on), checks size and that no test hook is inside: dist 4.93 MB in 28 files, zip 2.6 MB. The sound board is dev-only now. **Phone**: launch config `yoink-phone` (vite preview --host, port 4190), reachable at the computer's home address on port 4190; Node is allowed through the firewall on private networks. **Open: the user plays on computer and phone.**

**State, 15 December 2026, evening:** Task 10 is done. The test's sounds were already all here; new in `src/sound.ts`: `coin` (rises along a line), `register` (fifth coin, star prize, golden catch), `windup` (clock), `cowbell` (bell), `hayBoom`, `shimmer` (golden animal appears), and for the card `clack` (a row), `tally` (YOU EARN counting), `chime` (stars climb C-E-G), record = fanfare + chime; `card(what, n)` is wired to `Hud.onBeat`. To keep the rule "every stage of a yank has at least 3 sounds": `stick` 4 takes, `land` 3 (`thudLand` is the old thud under its own name), `splat` 3; goat and bull rampage screams now go through `vary`. `?sounds` is a sound board for judging by ear (new ones first). `heard` now logs every sound played (capped at 4,000). Checked: 83 sounds built, none broken or silent; 3 sloppy mouse rounds, no repeat back to back in any set, every common set used all its takes (goat, bull and skunk screams were not set off by the bots; 40 direct calls per set use every take, no repeats); the card plays gong, 5 clacks, counter, 3 chimes, prize clack + till, record fanfare. Cost: nothing to download (all made in code), 0.64 s of building spread over idle slices (new ones 109 ms, slowest 17.7 ms; the old screams reach 22 ms), 7.1 MB of sound in memory (+1.2 MB), no cost per frame. **Open: the user listens at `?sounds` and in play.** Still to do: 11.

**State, 15 December 2026, later:** Task 9 is done. The results card adds up line by line (`Hud.results` makes a timed list, `Hud.loop` counts the money up): right animals, orders, wrong, accuracy, coins, then YOU EARN, then the stars one by one, then the star prize row if there is one, then the next-star line; "NEW RECORD!" replaces "TIME!" at the end. About 3 s; a press on the card or Space skips to the end, the PLAY AGAIN button restarts at any point. Order of rows follows the spec (accuracy before coins). `Hud.onBeat(what)` is the hook for Task 10's counting sounds (row, earn, star, prize, done), silent while skipping. Space now needs two presses after a round (finish the sums, then play again), and `tests/bot.js` does that. Checked: the spec's example gives $723; three first stars pay $1,400 once; restart takes about 2 ms; a press in the first 0.5 s after time-up does nothing; skunk gas, goat (one catch out, -5 s) and bull (whole pen out) staged in the scene; 1280x720, 800x450 and 375x812 leave clock, coins, board and middle clear; 5 simulated rounds (3 sloppy mouse, 2 average touch), 80 to 103 s, none stuck. Frame time at 1280x720: 11.1 to 11.5 ms playing (same as before), 12.1 ms with the card up. Still to do: 10, 11.

**State, 15 December 2026:** Task 8 is built, plus the user's wish for jumping animals. `src/rules/pickups.ts` (8 tests in `tests/pickups.test.ts`, 28 tests in all) decides when coins and power-ups come; `src/pickups3d.ts` shows them (models from `art/blender/pickups.py`, `sh art/make.sh pickups`: coin 436 triangles, clock 900, bell 1,060, hay bomb 1,360, one file of 280 KB) and gilds golden animals with the animals' own picture, so no new shader. In `Game` (`src/round.ts`): `grab` (coins, the plunger flies on), `power` (clock +5 s, bell: `Animal.stare` 5 s, hay: `boom`), `goldFor` (a wanted animal turns gold for 8 s, pays 5 times, never wrong). Coins go into `tally`, the top-right money and a "Coins grabbed" line on the results card. Power-up hit size is 1.35 m (1.9 made bots hit them by accident too often; now 0.4 a round). **Jumps:** `JUMP` and `SQUASH` in `src/tuning.ts`, set by `Animal.level`: chickens 1.5 m from order 3, pigs 1.1 m and goats 1.6 m from order 4, each after a 0.32 s squash; cows, giraffes, skunks and bulls stay down. Hops show in `spheres()`. Simulated players, all finished, none stuck (longest idle 3.5 s): 71 rounds, 72 to 118 s; sharp touch 20 to 21 right, sharp mouse 16.8 (24 rounds; 15.2 with jumps and pickups off, so they cost nothing), average 13 to 18, sloppy 14 to 16. Frame time at 1600x900, level 8 full field (24 animals, 366,000 triangles, 43 to 45 draw calls): the machine was busier than on 14 December (10.6 to 12.3 ms without pickups), and a coin line plus a power-up add about 0.5 ms side by side. **Open: the user plays coins, power-ups and jumps.** Still to do: the rest of 9, 10 (proper sounds for coins and power-ups; they borrow ding, tick, smash for now), 11, 12.

**State, 14 December 2026:** tasks 1 to 7 are built, and the start page is the real game: a 60-second round with orders, gun, zoom, yank, penalties, pay, stars and saving. Task 9 is half done early, because the game needs it to be playable: clock, WANTED board, money, skunk gas and the results card are in `src/hud.ts` and `src/hud.css` (not yet: adding up line by line). Still to do: 8 (coins, power-ups), the rest of 9, 10 (sound), 11 (weak devices), 12. **Open: the user plays Task 7 and says if it feels right.** Simulated players are in `tests/bot.js` (not in `public/`, so they never reach the build): 66 rounds with mouse and touch, 71 to 117 s each, 14 to 19 right on average, none stuck; they leave the save alone. Frame time on a built-in Intel UHD chip at 1600x900: 9.2 ms at the start, 9.4 ms with the fullest field (24 animals, 365,000 triangles, 42 draw calls); shadows are redrawn every second frame. The painting is now shown mirrored (`--mirror`), so its ends always meet. Animals are reused, never rebuilt. **Grass: the user picked number 3, "sunny, yellower"**; it is in `A`, `B`, `FAR` (`src/ground.ts`), `vivid()` (`art/backdrop.py`) and `DK, MD, HI` (`art/blender/props.py`), which must keep matching. **The user approved the seven animals** ("quite cool, we can proceed"). `?view=cow` shows one model. New animals are a list of measurements on top of `art/blender/beast.py` (see `cow.py`); the giraffe has its own script. Triangles: giraffe 7,080, the others 5,500 to 6,000. Measured on a built-in Intel UHD chip at 1280x720: field alone 8.2 ms a frame, with all seven 9.2 ms, of which the shadows take 2.2. `src/animal.ts` already has what Task 7 needs: `notice`, `bolt`, `startle`, `free`, `fling`, `spheres`, `placeInField`, `force`, `willSplat` (`fling`, `notice` and `willSplat` have not been tried in the game yet). The browser pane draws no frames while it is hidden: step with `__y.manual(); __y.frame(dt)`.

### Task 1: The field with the painted background
**Files:** Create the project files, `art/backdrop.py`, `art/blender/props.py`, `src/tuning.ts`, `src/field.ts`, `src/grass.ts`, `src/backdrop.ts`, `src/main.ts`; modify `.claude/launch.json` (add `yoink-dev`, port 5190).

**Interfaces, produces:**
- `groundY(x: number, z: number): number`, `EYE: Vector3` (0, 8, 0), `PEN = { x: -1.5, z: -16, hw: 7, hd: 4 }`, `blocked(p: Vector3): boolean` in `field.ts`
- `buildField(scene: Scene): Promise<Field>`, `Field = { setPanic(k: number): void }`
- `addBackdrop(scene: Scene, url: string): Promise<Mesh | null>`, null when loading fails
- `growGrass(field: Mesh): Group`

- [x] **Step 1:** `backdrop.py <name>`: key out magenta or green, crop to the land, cut off `--trim-bottom` (moon needs it), join left and right ends, write `bg-<name>.webp` (2800 px wide at most) and `bg-<name>-low.webp` (half). Reuse the method of `games/yeet-and-upgrade/scripts/bg-strips.py`.
- [x] **Step 2:** Run it on `bg-farm`. Expected: both files written, full one under 400 KB, no magenta fringe when viewed over blue.
- [x] **Step 3:** `addBackdrop`: the inside of an open cylinder round `EYE`, radius beyond the last 3D tree, the strip twice round the visible half, no fog on it, tinted by `setPanic`. The sky stays separate.
- [x] **Step 4:** Move barn, near trees, grass, ground and light from `games/plunger-test/art-proof/` into `field.ts`, `grass.ts` and `props.py`. Leave out the 64 far trees and the 3D hills behind the far fence.
- [x] **Step 5:** Rename the strip so loading fails. Expected: the field still shows, nothing red in the console.
- [x] **Step 6:** `npm run typecheck`; look at 1280x720, 800x450 and 375x812, normal and zoomed. Expected: no visible join, horizon of painting and field meet, fewer triangles than the proof's 234,000.

### Task 2: The giraffe model
**Files:** Create `art/blender/kit.py`, `art/blender/giraffe.py`; output `public/art/giraffe.glb`.

**Interfaces, produces:** a skinned model facing +Z, feet at y = 0, 5.2 m tall, with these bones: `root, body, neck1..neck4, head, jaw, earL, earR, tail1, tail2`, and for each leg `FL FR BL BR`: `<leg>1, <leg>2`. Separate meshes on the head bone: `eyeL, eyeR` (pivot at the eye's centre), `lidL, lidR`. One 1024 px colour texture.

- [x] **Step 1:** Build the shape from rounded parts measured on `art/src/giraffe.jpeg` (side and front view), fuse them, smooth, reduce to at most 7,000 triangles.
- [x] **Step 2:** Paint it from the picture: every spot on the skin takes its colour from the side, front or back view, blended by the way it faces. Bake to one texture.
- [x] **Step 3:** Add skeleton and weights; jaw opens on a dark mouth with tongue and teeth.
- [x] **Step 4:** Render front, side, three-quarter and head close-up and lay them next to the picture. Expected: same animal at a glance, no grey background on the skin, no torn patches.
- [x] **Step 5:** Pose test: neck four times as long, legs flung back, jaw open. Expected: no tearing.

### Task 3: The giraffe comes alive
**Files:** Create `src/rig.ts`, `src/showcase.ts`; modify `src/main.ts`.

**Interfaces, produces:**
- `loadRig(kind: Kind): Promise<RigSource>`, `new Rig(source)`
- `Rig`: `root: Group`, `setNeck(stretch: number, bend: number, sway: number)`, `setLegs(phase: number, amount: number, splay: number)`, `setFace(mouth: number, eyes: number, lids: number)`, `setSquash(along: Vector3, k: number)`, `flop(dt: number, speed: number)`

- [x] **Step 1:** Rig with the methods above; `mouth`, `lids` from 0 to 1, `eyes` from 1 to 1.7.
- [x] **Step 2:** Showcase, opened with `?show`: the giraffe grazes in the field, then on click: plunger sticks, two tugs, neck stretches, launch, flight over the fence, crash head-first in the pen, gets up dazed. Repeats on every click.
- [x] **Step 3:** Check all states in the browser at 1280x720 and 375x812, and time a frame. Expected: no errors, under 9 ms on this computer.
- [x] **Step 4: STOP.** The user judges the giraffe. Nothing below starts before their yes.

---

# Stage 2: Sunny Farm complete. Stop for the user.

### Task 4: Orders and clock
**Files:** Create `src/rules/orders.ts`, `tests/orders.test.ts`.
**Interfaces, produces:** `type Kind = 'chicken'|'pig'|'cow'|'giraffe'|'skunk'|'goat'|'bull'`; `class Round { clock: number; level: number; order: Item[]; state: 'ready'|'run'|'over'; start(); tick(dt); wants(k: Kind): boolean; yoinked(k: Kind): boolean; landed(k: Kind): Landed; knockOut(n: number): Kind[]; addTime(s: number) }`, `Item = { kind, need, got, air }`, `Landed = { right: boolean; pay: number; orderDone: boolean; bonusTime: number }`, constructor `(rand: () => number)`.

- [x] **Step 1: Tests first.** Round starts at 60 and runs only after `start()`; first three orders are cow + chicken, 2 pigs + cow, giraffe + 2 chickens; a wrong landing takes exactly 5 seconds; a filled order adds time but the clock stops at 90; at zero with a wanted animal in the air the state stays `run` until it lands; `knockOut(1)` gives back one catch, `knockOut(99)` all; after knocking out, the board wants them again.
- [x] **Step 2:** `npm test`: fails. **Step 3:** implement with the test game's numbers. **Step 4:** `npm test`: passes.

### Task 5: Pay, stars and saving
**Files:** Create `src/rules/pay.ts`, `src/rules/save.ts`, `tests/pay.test.ts`, `tests/save.test.ts`.
**Interfaces, produces:** `tally(r: { animals: number; orders: number; right: number; wrong: number; coins: number }): { accuracy: number; times: 1|1.1|1.25|1.5; stars: 0|1|2|3; total: number }`; `loadGame(): Save`, `bank(save: Save, place: 'farm', t: Tally): { starPrize: number; record: boolean }`, `Save = { v: 1; coins: number; caught: number; stars: Record<string, number>; best: Record<string, number>; sound: boolean; music: boolean }`.

- [x] **Step 1: Tests first.** The spec's example gives exactly 723 (280 + 250, 16 right, 1 wrong, 60 coins); no wrong with 7 right gives x1, with 8 right x1.5; stars at 8, 14, 20, and 20 right with 2 wrong gives two stars; star prizes 200, 400, 800 are paid once ever; damaged text, missing fields and negative coins all load as a working save.
- [x] **Step 2:** fails. **Step 3:** implement. **Step 4:** passes.

### Task 6: The other six animals
**Files:** Create `art/blender/<kind>.py` for chicken, pig, cow, skunk, goat, bull; `src/animal.ts`.
**Interfaces:** consumes `Rig`; produces `class Animal { kind; state; rig; pos: Vector3; hook(part: 'body'|'head'); pull(): boolean; free(); bolt(way?: number); update(dt, time); spheres(): { c: Vector3; r: number; part }[] }` with states `graze, hide, hooked, skid, stretch, fly, splat, plant, down, rise, pen`.

- [x] **Step 1:** Model each from its sheet if the user has made one, else from `look-01.jpg`, at most 6,000 triangles each.
- [x] **Step 2:** Behaviour as in the test: yanks needed 1 (chicken, skunk), 2 (pig, cow, goat), 3 (giraffe, bull); herds bolt together; giraffes hide behind trees; pigs dig in.
- [x] **Step 3:** Showcase shows all seven side by side. Expected: each recognisable at 60 m without zoom, checked in a 800x450 picture.

### Task 7: Gun, aim and the yoink
**Files:** Create `src/gun.ts`, `src/aim.ts`, `src/round.ts`, `public/bot.js` (test only, not in the build).
**Interfaces:** consumes `Round`, `Animal`; produces `Aim` with `onFire(cb: (ray: Ray) => void)`, `onPull(cb)`, `zoomed: boolean`; `window.__t` with `manual()`, `step(s)`, `info()` in dev only.

- [x] **Step 1:** Old Red after the first gun in `art/src/guns.jpeg`, with rope. Hold to zoom, let go to fire, click to yoink. Numbers from the test's `T`, `GRIP`, `HEAD`, `BODY`.
- [x] **Step 2:** Only the first finger counts; `pointercancel`, leaving the window and losing focus end the zoom without a shot.
- [x] **Step 3:** When the tab hides, the round pauses; a frame never counts for more than 0.05 s.
- [x] **Step 4:** Simulated players finish 3 rounds each with mouse and touch. Expected: 75 to 130 seconds a round, none stuck.

### Task 8: Coins and power-ups (done 15 December)
**Files:** Create `src/rules/pickups.ts`, `tests/pickups.test.ts`, `src/pickups3d.ts`, `art/blender/pickups.py`.
**Interfaces, produces:** `class Pickups { tick(dt): Spawn[]; take(id): Effect }`, `Effect = { kind: 'coin', pay: number } | { kind: 'clock', seconds: 5 } | { kind: 'bell', seconds: 5 } | { kind: 'hay', radius: 12 }`.

- [x] **Step 1: Tests first.** First power-up at 10 s, then 12 to 18 s apart, each gone after 8 s; never two at once, never the same twice running; at most 2 clocks a round; a coin pays 4, the fifth of a line 10 more; one coin line at a time, 10 s apart.
- [x] **Step 2:** fails. **Step 3:** implement. **Step 4:** passes.
- [x] **Step 5:** In the scene: the plunger flies on through coins; power-ups work at once and the plunger comes home. Hay: wanted animals in range land in the pen and count while still needed, others tumble, nothing counts as wrong. Golden animal in about one round of three, pays 5 times, never wrong.

### Task 9: Screen and results (done 15 December)
**Files:** Create `src/hud.ts`, `src/hud.css`.
**Interfaces:** consumes `Round`, `Tally`, `Save`.

- [x] **Step 1:** Clock, coins, WANTED board with portraits made from the models; results card as sketched in the spec, adding up line by line, skippable. The Workshop button stays hidden until the workshop exists.
- [x] **Step 2:** Skunk gas, goat and bull as in the test.
- [x] **Step 3:** Check at 1280x720, 800x450 and 375x812. Expected: nothing covers the plunger, target or board; Play again works by click, touch and Space within 0.4 s.

### Task 10: Sound (done 15 December)
**Files:** Create `src/sound.ts`.
**Interfaces, produces:** `unlock()`, `play(name, rate?, vol?)`, `vary(name, rate?, vol?)`, `music(on: boolean, timeLeft: number)`.

- [x] **Step 1:** Bring over the test's sounds and `vary`; add sounds for coins, clock, bell, hay, stars and counting up.
- [x] **Step 2:** Over 3 simulated rounds, expected: every set used, no repeat back to back.

### Task 11: Weak devices and packing (done 15 December, except the user's phone test)
**Files:** Create `src/quality.ts`, `scripts/package.mjs`, `README.md`.

- [x] **Step 1:** `Quality` watches the slowest frames and steps down: sharpness, then shadows, then grass and the `-low` backdrop. It never steps back up within a round.
- [x] **Step 2:** Portal start and stop signals through `shared/portalSdk.ts`.
- [x] **Step 3:** `npm run build`. Expected: under 5 MB in total, relative paths only, no test hooks inside.
- [x] **Step 4:** Playable on the user's own phone over the home network.
- [ ] **Step 5: STOP.** The user plays Sunny Farm on computer and phone.
