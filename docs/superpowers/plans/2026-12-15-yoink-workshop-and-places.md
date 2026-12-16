# Yoink That Cow! Workshop and Places Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the coins a use and the game more places. Build the workshop (upgrades, plunger heads, six gun designs, ropes), then Farm at Night, Moon Farm and Frozen Bay, each opened by the total number of right animals ever caught.

**Architecture:** As in the Sunny Farm plan. Rules stay pure TypeScript tested with Node: the shop, the places, and save version 2. Screens are HTML over the canvas. The workshop is a second Three.js scene drawn with the same renderer while it is open. Each place is a "look" (painted background, light, ground, props, lookout) plus a "rule" (night torch, low gravity, ice), built by `buildField(scene, look)` and torn down by `Field.dispose()`. Art for a place or gun is downloaded only when it is first needed.

**Tech Stack:** TypeScript, Vite 6, Three.js 0.174, Node 24's built-in test runner, Blender 5.2 (`sh art/make.sh <name>`), Python with Pillow and NumPy (`art/backdrop.py`).

**Spec:** `docs/superpowers/specs/2026-12-14-plunger-game-design.md`, sections 4 (Workshop) and 5 (Places). Earlier plan, still the reference for how things are built: `docs/superpowers/plans/2026-12-14-yoink-sunny-farm.md`.

## Global Constraints
- Everything in the Sunny Farm plan's Global Constraints still holds.
- First download: aim under 5 MB (our own target, for a quick start on phones); never over 20 MB (CrazyGames' limit for the mobile homepage). It holds shared code and art, the last place played, and the equipped gun. Other places and guns load when first chosen.
- First shot within 3 seconds of loading, no menu first: the game opens straight into the last place played. Places and Workshop are reached from the results card.
- Upgrades come in 5 levels: $300, $600, $1,200, $2,000, $3,500. Spring: the plunger flies 6% faster per level. Winch: 10% less waiting per level for the plunger to come back. Pocket watch: start with 2 more seconds per level. The clock still never goes above 90.
- Heads: Classic (free). Wide Mouth ($1,500): grabs 60% wider, flies 25% slower. Toffee ($4,000): every animal needs one yank less (never below one), but a wrong animal takes 3.5 seconds to wriggle free instead of 2.2.
- Guns: Old Red (free), Moo-zooka ($800), Cluck Cannon ($1,500), Slide Trombone ($2,500), Sweet Tooth ($4,000), Royal Flush ($6,000). A design changes the shape, the plunger, the rope that comes with it and the yank sounds. **It never makes you stronger.**
- Ropes swap between designs: the gun's own (free), string of sausages ($400), knitted scarf ($1,000), fairy lights ($2,000).
- Places open at 40 right animals (Farm at Night), 120 (Frozen Bay) and 250 (Moon Farm), counted over all places ever. Each place has its own stars (8, 14, 20 with at most 1 wrong), its own star prizes, and the farm's rising orders.
- Each new place has one new rule, its own animals, and its own "mess up your screen" animal. Screen messes clear within 3 seconds.
- Scenery never takes an animal's colour. In Frozen Bay that means no white ground: ice is blue-teal, snow blue-grey, so polar bear, yeti and penguin bellies stand out.
- Gun pictures come from `art/src/guns.jpeg`, the workshop from `art/src/workshop.jpeg`, the backgrounds from `art/src/bg-night.jpeg`, `bg-moon.jpeg` and `bg-ice.jpeg`. Never edit them.
- The user makes new pictures in the Gemini app from prompts we write. There is no Gemini or Meshy key on this computer.
- Report measured cost (download KB, frame ms, triangles) with every art change.

## Review Focus
1. **Buy pressed twice fast, or with exactly enough coins:** it is paid once, coins never go below zero, and the item is equipped. (Task 1)
2. **A save from today's version 1:** coins, stars, best and caught all survive. The new fields start at Old Red, Classic, the gun's own rope, level 0 and the farm. (Task 1)
3. **The save names an item or place that does not exist** (damaged, or from a later version): the game falls back to Old Red, Classic, the gun's own rope and Sunny Farm, and keeps the coins. (Task 1)
4. **Switching places ten times in a row:** no animals left over from the last place, and the geometry and texture counts don't grow. (Task 7)
5. **A place's art fails to load** (offline, blocked): the round starts in Sunny Farm instead of a black screen, and the Places screen says it could not load. (Task 7)

## Files
| File | Job |
|---|---|
| `src/rules/shop.ts` | Catalogue, prices, buy, equip, what the upgrades and heads do. Pure |
| `src/rules/places.ts` | Which animals each place wants, prices, first orders, when it opens. Pure |
| `src/rules/save.ts` | Save version 2, and loading version 1 |
| `src/workshop.ts`, `src/workshop.css` | The workshop screen and its 3D gun |
| `src/places.ts`, `src/places.css` | The Places screen |
| `src/look.ts` | What each place looks like: backdrop, sky, light, ground, props, lookout, ambient sound |
| `src/night.ts`, `src/moon.ts`, `src/ice.ts` | Each place's own rule |
| `src/gun.ts` | Gun designs, heads and ropes |
| `src/sound.ts` | Each gun's yank sounds, built only when the gun is first used; the new animals' voices |
| `art/blender/gun-<id>.py` | One script per gun, built like `gun-red.py` |
| `art/blender/<animal>.py`, `props.py` | New animals; ice lookout, moon lander, glass dome, fishbowl helmet |
| `tests/shop.test.ts`, `tests/places.test.ts`, `tests/save.test.ts` | Rules tests |

---

# Stage 3: the workshop. Stop for the user after Task 4.

### Task 1: Save version 2 and the shop rules
**Files:** Create `src/rules/shop.ts`, `tests/shop.test.ts`. Modify `src/rules/save.ts`, `tests/save.test.ts`.
**Interfaces, produces:**
```ts
export type Upgrade = 'spring' | 'winch' | 'watch';
export type HeadId = 'classic' | 'wide' | 'toffee';
export type GunId = 'red' | 'moo' | 'cluck' | 'trombone' | 'sweet' | 'flush';
export type RopeId = 'own' | 'sausages' | 'scarf' | 'lights';
export type Item = { tab: 'upgrade'; id: Upgrade } | { tab: 'head'; id: HeadId } | { tab: 'gun'; id: GunId } | { tab: 'rope'; id: RopeId };
export const UPGRADE_PRICE: readonly number[];            // [300, 600, 1200, 2000, 3500]
export const HEADS: Record<HeadId, { price: number; name: string; line: string }>;
export const GUNS: Record<GunId, { price: number; name: string; line: string; rope: 'rope' | 'licorice' | 'chain' }>;
export const ROPES: Record<RopeId, { price: number; name: string }>;
export function price(s: Save, it: Item): number | null;  // null: owned already, or upgrade at level 5
export function buy(s: Save, it: Item): boolean;           // pays, owns, equips, stores; false if it can't
export function equip(s: Save, it: Item): boolean;         // only what is owned (or free)
export interface Effects { speed: number; home: number; start: number; forgive: number; pullsLess: number; letGo: number }
export function effects(s: Save): Effects;
// save.ts
export interface Save { v: 2; coins: number; caught: number; stars: Record<string, number>; best: Record<string, number>; sound: boolean; music: boolean;
  levels: Record<Upgrade, number>; owned: string[]; gun: GunId; head: HeadId; rope: RopeId; place: string }
```
Names and lines shown in the shop come from the spec: Moo-zooka "Moos when you yoink", Wide Mouth "Grabs wider, flies slower", Toffee "One yank less, but sticky when wrong". Owned items are stored as `"gun:moo"`, `"head:wide"`, `"rope:scarf"`. Sweet Tooth's own rope is `licorice`, Royal Flush's is `chain`, and the others' is `rope`.

- [x] **Step 1: Tests first.**
```ts
test('upgrades cost 300, 600, 1200, 2000, 3500 and stop at 5', ...)  // price at levels 0..4, then null
test('spring 3 flies 18% faster, winch 5 halves the wait, watch 5 adds 10 s', ...) // effects: speed 1.18, home 0.5, start 10
test('Wide Mouth grabs 60% wider and flies 25% slower; spring still adds', ...) // forgive 1.6, speed 0.75; spring 2 → 0.75*1.12
test('Toffee: one yank less, 3.5 s to wriggle free; Classic: 0 and 2.2', ...)
test('buying with exactly enough leaves 0; twice in a row pays once', ...)
test('cannot buy what you cannot afford, nor equip what you do not own', ...)
test('buying a gun equips it and keeps your rope choice', ...)
test('a version 1 save keeps coins, stars, best and caught; new fields default', ...) // in save.test.ts
test('unknown gun, head, rope, place or levels fall back, coins are kept', ...)      // in save.test.ts
```
- [x] **Step 2:** `npm test`: the new tests fail. **Step 3:** implement. **Step 4:** `npm test`: everything passes, the 28 old tests included.

### Task 2: The workshop screen, upgrades and heads at work
**Files:** Create `src/workshop.ts`, `src/workshop.css`, `public/art/bg-workshop.webp`. Modify `src/hud.ts`, `index.html`, `src/round.ts`, `src/animal.ts`, `src/gun.ts`, `src/main.ts`.
**Interfaces:** consumes `Item`, `price`, `buy`, `equip`, `effects`. Produces `class Workshop { open(): void; close(): void; onPlay: () => void; render(renderer): void }` and `Game.setEffects(fx: Effects)`.

- [x] **Step 1:** `bg-workshop.webp` from `art/src/workshop.jpeg`, 1600 px wide, under 160 KB. It is drawn as a plane behind the gun in the workshop scene, filling the view at any aspect (cropped, never stretched).
- [x] **Step 2:** Layout as the spec's sketch: tabs Guns, Heads, Ropes, Upgrades along the top, coins top right, the gun turning slowly on the bench (one full turn in 8 s, drag to turn it), a row of items along the bottom, then the name, the line, BUY $price (or EQUIP, or EQUIPPED) and PLAY AGAIN. Upgrades show 5 pips. An item you can't afford shows "Need $X more" and stays tappable, so you can look at it. Anything not built yet shows as `?`.
- [x] **Step 3:** Results card: a Workshop button next to PLAY AGAIN, which hides the card and opens the workshop. PLAY AGAIN and Space start a round from the workshop too, within 0.4 s. Buying counts the coins down with the till sound (`register`).
- [x] **Step 4:** Test first, in `tests/orders.test.ts`: `new Round(r, 70).clock === 70`, and a start of 95 gives 90. Then `Round` takes `start = CLOCK.start` as its second parameter. Effects in play: `GUN.speed × speed`, the return time × `home`, the round starts at `60 + start`, both forgive numbers × `forgive`, `Animal.hook` uses `max(1, pulls − pullsLess)`, `GUN.letGo` becomes `letGo`. Wide Mouth's cup is 1.6 times as wide; Toffee's is shiny brown with a slow drip.
- [x] **Step 5:** Simulated players: 3 rounds each with Classic, Wide Mouth and Toffee, and with every upgrade at 5. Expected: none stuck. Average right animals rise with upgrades, but by less than 40%, so skill still counts. The clock never shows more than 90.
- [x] **Step 6:** Check at 1280x720, 800x450 and 375x812: nothing overlaps, everything is reachable by touch, and frame time in the workshop is under the field's.

### Task 3: Ropes
**Files:** Modify `src/gun.ts`.
**Interfaces:** produces `Gun.setRope(look: 'rope' | 'licorice' | 'chain' | 'sausages' | 'scarf' | 'lights')`.

- [x] **Step 1:** Give the rope mesh UVs (u along the length, v across). Each look is a small texture drawn in code at start (no download): rope twist, licorice twist (black), gold chain links, sausage links (bulges in the width too), striped knitted scarf (twice as wide), dark cord with bright bulbs that twinkle.
- [x] **Step 2:** The equipped rope (`'own'` means `GUNS[gun].rope`) shows in play and on the workshop gun, with the rope hanging off the bench.
- [x] **Step 3:** Check close up and at 100 m on 800x450. Expected: each rope recognisable when close; far off it never thins to nothing or flickers.

### Task 4: Gun designs, starting with Moo-zooka. **STOP.**
**Files:** Create `art/blender/gun-moo.py`. Modify `src/gun.ts`, `src/sound.ts`, `src/workshop.ts`.
**Interfaces:** produces `Gun.setDesign(id: GunId): Promise<void>` and `setGun(id: GunId)` in `sound.ts`. After `setGun`, `vary('tug' | 'creak' | 'twang')` and `play('thoomp')` use that gun's takes if it has them.

- [x] **Step 1:** Moo-zooka from the second gun in `art/src/guns.jpeg`, built like `gun-red.py`: a dented milk can with cow spots, a brass grip, and a bell that swings on every tug (a named node `bell`). At most 5,000 triangles, one 512 px texture, under 150 KB together. The plunger cup is pink.
- [x] **Step 2:** Its sounds: a moo as the shot, 3 tugs (short moos and a cowbell clank), 3 stretches (a long rising moo, a creaking can, a bell rattle), 3 launches (moo-twang, cowbell ding, a pop). They are built only when Moo-zooka is first equipped or tapped, and never repeat back to back.
- [x] **Step 3:** Tapping a gun in the workshop fires it once: the shot sound, recoil, and a launch sound.
- [x] **Step 4:** Measured: the game's first download is unchanged without Moo-zooka; equipping it downloads under 150 KB; frame time in the field is the same as with Old Red.
- [ ] **Step 5: STOP.** The user judges the workshop and Moo-zooka. Nothing below starts before their yes.

### Task 5: The other four guns
**Files:** Create `art/blender/gun-cluck.py`, `gun-trombone.py`, `gun-sweet.py`, `gun-flush.py`. Modify `src/gun.ts`, `src/sound.ts`.

- [x] **Step 1:** Each gun from its picture in `guns.jpeg`, with the same limits as Moo-zooka, its own muzzle point, and one moving part:
  - Cluck Cannon: the plunger comes out of the beak, which opens on every shot (`beak`).
  - Slide Trombone: the slide moves with every yank (`slide`).
  - Sweet Tooth: the gumballs jiggle on every shot (`globe`).
  - Royal Flush: the lid flaps on the shot and the lever pulls on the launch (`lid`, `lever`).
- [x] **Step 2:** Sounds as in Task 4, step 2: squeaky toy (Cluck Cannon), trombone slides (Slide Trombone), pops and crunches (Sweet Tooth), flushing (Royal Flush).
- [x] **Step 3:** All six on the bench side by side, in one picture at 1280x720 next to `guns.jpeg`. Expected: each one recognisable as its picture.

---

# Stage 4: the places. Stop for the user after Task 9.

### Task 6: Place rules, and pictures to ask for
**Files:** Create `src/rules/places.ts`, `tests/places.test.ts`. Modify `src/rules/orders.ts`, `src/rules/save.ts`, `docs/superpowers/specs/2026-12-14-plunger-game-picture-prompts.md`.
**Interfaces, produces:**
```ts
export type PlaceId = 'farm' | 'night' | 'bay' | 'moon';
export interface PlaceRules { id: PlaceId; name: string; open: number; wanted: Kind[]; wrong: Kind[];
  price: Partial<Record<Kind, number>>; first: [Kind, number][][]; most: Partial<Record<Kind, number>> } // most: cap per order (giraffe 2)
export const OPEN: Record<PlaceId, number>;     // farm 0, night 40, bay 120, moon 250
export const PLACES: Partial<Record<PlaceId, PlaceRules>>; // farm and night here; moon in Task 8, bay in Task 9
export function isOpen(id: PlaceId, caught: number): boolean;
export function opened(before: number, after: number): PlaceId[]; // places that opened with this round
// orders.ts: new Round(rand, rules: PlaceRules = PLACES.farm!, start = CLOCK.start)  (Task 2 made it (rand, start); update the callers)
```
- [ ] **Step 1: Tests first.**
```ts
test('places open at 40, 120 and 250 right animals ever', ...)  // isOpen at 39/40, 119/120, 249/250
test('a round that crosses 40 opens Farm at Night, once', ...)  // opened(35, 47) = ['night'], opened(47, 60) = []
test('Farm at Night wants what the farm wants, with the same first orders', ...)
test('prices come from the place', ...)        // rules with price { chicken: 99 }: landed chicken pays 99
test('stars and best are kept per place', ...) // bank night, farm untouched
```
- [ ] **Step 2:** fails. **Step 3:** implement; `WANTED`, `PRICE`, `FIRST` and the giraffe cap move out of `orders.ts` into `PLACES.farm`. **Step 4:** passes, the old order tests included.
- [ ] **Step 5:** Add prompts to the picture prompts doc, in its style, for model sheets of the Frozen Bay animals: penguin, seal, reindeer, yeti and polar bear. Add a line asking the user to make them while Tasks 7 and 8 are built. Moon Farm's alien needs no sheet: it is built from the cow (Task 8).

### Task 7: The Places screen and Farm at Night
**Files:** Create `src/look.ts`, `src/places.ts`, `src/places.css`, `src/night.ts`, `public/art/bg-night.webp`, `bg-night-low.webp`. Modify `src/field.ts`, `src/main.ts`, `src/round.ts`, `src/hud.ts`, `src/rig.ts`, `src/sound.ts`.
**Interfaces:** produces `buildField(scene, look: Look): Promise<Field>` and `Field.dispose()`, `Game.setPlace(rules: PlaceRules)`, and `switchPlace(id: PlaceId): Promise<void>` in `main.ts`.

- [ ] **Step 1:** `Look` holds everything that differs per place: backdrop name and its `backdrop.py` options, sky colours, fog, hemisphere and sun light, ground palette, grass (on or off), barn, trees, hay, fences, lookout model, ambient sound. Sunny Farm's numbers move into `LOOK.farm` unchanged; check with a picture against today's field that nothing moved.
- [ ] **Step 2:** `switchPlace` saves the place, disposes the old field, puts away animals the new place doesn't use, builds the new field, makes portraits of the new place's animals, and restarts the round. While the art loads, the card says "Loading…". If loading fails, it goes back to the place before and says so on the Places screen.
- [ ] **Step 3:** The Places screen opens from a Places button on the results card. One card per place shows its painted background, its stars, and if locked "Catch N right animals (you have M)". When a round opens a place, the results card says so in one line, and the Places button shows a small dot until visited.
- [ ] **Step 4:** Farm at Night's look: `bg-night` through `backdrop.py` with greens matched to the night ground; moonlight (low blue sun, dim hemisphere); warm barn windows (emissive); 60 fireflies blinking (one points object); crickets as the ambient sound; the music an octave lower and softer.
- [ ] **Step 5:** Night's rule (`night.ts`): a torch from the gun along the crosshair (spot light, about 9°, no shadows). Outside it the animals are dark shapes with glowing eyes: two small additive sprites on the eye bones, `Rig.glow(on: boolean)`. Wanted animals glow warm and wrong ones the same, so you have to look.
- [ ] **Step 6:** Checks:
  - Switch places 10 times: `renderer.info.memory` geometries and textures don't grow, and no animal is left over.
  - Block `bg-night.webp`: the round starts in Sunny Farm, with the message on the Places screen.
  - At 800x450, an animal outside the torch shows its eyes at 60 m, and one inside it is recognisable.
  - Simulated players, 3 rounds by mouse and touch: none stuck, right animals within 25% of the farm's.
  - Frame time within 1 ms of the farm's.

### Task 8: Moon Farm
**Files:** Create `src/moon.ts`, `public/art/bg-moon.webp`, `bg-moon-low.webp`, `public/art/alien.webp`. Modify `src/rules/places.ts`, `src/rules/orders.ts` (`Kind` gains `'alien'`), `src/look.ts`, `src/animal.ts`, `src/rig.ts`, `src/tuning.ts`, `src/sound.ts`, `src/hud.ts`, `art/blender/props.py`.

- [ ] **Step 1:** `PLACES.moon`: wants chicken, pig, cow and giraffe; wrong ones are skunk, bull and alien. Add a test that Moon Farm opens at 250 and wants the farm's four.
- [ ] **Step 2:** The look: `bg-moon` with `--trim-bottom`; a grey cratered ground (no grass); the barn under a glass dome; a moon-lander lookout (`props.py`: at most 6,000 triangles); black sky above the painting; a theremin voice instead of the banjo.
- [ ] **Step 3:** The rule (`moon.ts`): `Animal.gravity = 0.38`. Every animal hops, high and slow (about 3 m, every 2 to 4 s), and yanked animals sail over in huge arcs (higher, and about 1.6 times as long in the air). Every animal wears a fishbowl helmet: a glass sphere on the head bone, sized to the animal, cheap (no transmission).
- [ ] **Step 4:** The alien gets its entries in `CROWD`, `CLOSE`, `WEIGHT`, `FACE`, `SPEC` and `SCREAM`, copied from the cow and then tuned. The alien, badly dressed as a cow: the cow model with its own texture (`alien.webp`: green hands and feet showing, a zip down the belly) and two antennae on the head bone. It moos wrong, wobbling like a theremin. When it lands in the pen, green slime drips down the screen (`#slime`, the same kind of overlay as the skunk gas) and clears within 3 seconds.
- [ ] **Step 5:** Checks as in Task 7, step 6. The arcs fit on screen at 375x812, and no animal floats out of reach for more than 2 seconds.

### Task 9: Frozen Bay. **STOP.**
**Files:** Create `art/blender/penguin.py`, `seal.py`, `reindeer.py`, `yeti.py`, `polar.py`, `src/ice.ts`, `public/art/bg-ice.webp`, `bg-ice-low.webp`. Modify `src/rules/places.ts`, `src/rules/orders.ts` (`Kind` gains `'penguin' | 'seal' | 'reindeer' | 'yeti' | 'polar'`), `src/look.ts`, `src/animal.ts`, `src/rig.ts`, `src/tuning.ts`, `src/sound.ts`, `src/hud.ts`, `art/blender/props.py`.

- [ ] **Step 1:** If the user's five sheets are not in `art/src/`, stop and ask for them. Then model each on `beast.py` from its sheet, at most 6,000 triangles each. Give every new kind its entries in `CROWD`, `CLOSE`, `WEIGHT` (`tuning.ts`), `FACE` (`rig.ts`), `SPEC` (`animal.ts`) and `SCREAM` (`sound.ts`), and its portrait distance in `portraits()`.
- [ ] **Step 2:** `PLACES.bay`: penguin 1 yank and $10, seal 2 and $20, reindeer 3 and $40 (at most 2 per order); yeti and polar bear are wrong. First orders: penguin + seal; 2 penguins + reindeer; seal + 2 penguins. Add a test for prices and first orders.
- [ ] **Step 3:** Behaviour:
  - Penguins belly-slide in groups.
  - Seals pop up from ice holes and dive again: the pig's dig, at fixed holes.
  - Reindeer stand far off.
  - Yeti: a snowball flies at the screen and splats (`#snow`), clearing within 3 seconds.
  - Polar bear: scares every catch out of the pen, like the bull.
  - Voices and screams for all five.
- [ ] **Step 4:** The look and rule (`ice.ts`): blue-teal ice and blue-grey snow (never white); an ice-block lookout; wind as the ambient sound. On ice, animals speed up and slow down at a quarter of the usual rate, and drift on for about 1.5 s after stopping, so you aim further ahead.
- [ ] **Step 5:** Checks as in Task 7, step 6. Also: at 800x450, polar bear, yeti and penguin read clearly against the ground at 60 m.
- [ ] **Step 6:** Packing for launch:
  - `npm run package`: the first download is under 20 MB, ideally under 5 MB.
  - Progress saves to CrazyGames' cloud, the way Yeet does it (`useCrazyGamesData` in `games/yeet-and-upgrade/src/save.ts`, copied, not shared, so Yeet stays untouched).
  - Simulated players: 3 rounds in each place by mouse and touch.
  - Playable on the user's phone over the home network.
- [ ] **Step 7: STOP.** The user plays the whole game on computer and phone.
