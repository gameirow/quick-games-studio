# Claude Master Brief — Quick Games Studio (Build, Ship & Monetize on CrazyGames & Poki)

Hand this file + the workspace `C:\Users\jgame\.gemini\antigravity\scratch\quick-games-studio` to Claude. Everything needed to **ideate, engineer, juice, pass QA, optimize CTR/retention, and monetize** fast funny web games is self-contained right here.

---

## 1. Studio Strategy & Business Goal

**Goal:** Ship fast, funny, deeply replayable browser games (playable vertical slice in **1–3 days**, full shippable v1 in **1–2 weeks**) that pass **CrazyGames** and **Poki** data tests and generate recurring ad revenue with **\$0 upfront cost** and **zero paid marketing**.

### Platform Pipeline & Monetization Reality
| Platform | Entry Cost | How You Launch | How You Get Paid | Best Strategy |
| :--- | :--- | :--- | :--- | :--- |
| **CrazyGames** *(Primary fast-ship target)* | \$0 | Self-serve upload `.zip` → QA review (days) → **Basic Launch** (7–21 days, needs 500+ plays, *no ads yet*) → **Full Launch** (global traffic + monetization) | Monthly payouts via Tipalti (bank/PayPal), **€100 minimum threshold**, ad rev-share + optional IAP | Ship fast, optimize Basic Launch KPIs (C2P, Playtime, D1, CTR), then wire rewarded & midgame ads for Full Launch |
| **Poki** *(Highest ceiling per hit)* | \$0 | Pitch playable build URL to Poki team → *Playtest* → *Player Fit* (500 players) → *Web Fit* (10k players) → Global Launch | Ad rev-share | Pitch your strongest CrazyGames-tested winners once playtime ≥ 5+ min and mobile + desktop feel ultra-tight |
| **itch.io / Newgrounds** *(Optional validation)* | \$0 | Instant upload | Tips / funnel | Great for 48-hour playtests before portal submission (keep portal builds strictly clean of external links!) |

---

## 2. Exact Portal KPI Benchmarks (What Actually Makes Money)

Portals promote games automatically based on 4 metrics. Every design decision Claude makes must push these numbers up:

| KPI | Passing Minimum | Strong Money-Maker Target | How to Engineer It Into the Game |
| :--- | :--- | :--- | :--- |
| **CTR (Thumbnail Click Rate)** | Category median | Top 20% in category | Design a **bright, single-subject, hilarious high-contrast thumbnail** (legible at `320×180`, zero tiny text, unmistakable visual gag/conflict). |
| **C2P (Conversion to Play)** | **65% – 70%+** | **80%+** | Initial load **≤ 20 MB** (ideally ≤ 5–10 MB). Drop straight into the live interactive world; first action within **3 seconds**; zero splash screens or text walls. |
| **Average Playtime** | **3+ min** (Poki floor) | **10 – 25+ min** | Combine a **15–45s micro-loop** with a **macro progression loop** (upgrades, unlocks, escalating twists every 2–3 levels, "almost beat my record!" tension). |
| **D1 Retention** | **6% – 8%+** | **12%+** | Save coins, upgrades, high scores, unlocked levels/skins via `shared/storage.ts`; show a clear **"Next Unlock"** progress bar so players feel unfinished business. |

---

## 3. Study of Why Short Games Succeed (Old Classics vs. Modern Hits)

### Benchmarks to Study & Emulate
* **Old Classics (2005–2016):** *Happy Wheels*, *Learn to Fly*, *Moto X3M*, *Slope*, *Flappy Bird*, *Cookie Clicker*, *Agar.io*, *Bloons TD*.
* **Modern Portal Hits (2020–2026):** *Drive Mad*, *Level Devil*, *Ragdoll Archers*, *Stickman Hook*, *Monkey Mart*, *Suika Game*, *The Exit 8*, *Smash Karts*, *Bloxd.io*.

### The 7 Non-Negotiable Laws of Addictive Short Games
1. **3-Second Zero-Text Onboarding:** Never write a paragraph of rules. The title overlay floats over the live game; one pulsing visual cue (arrow, hand, big PLAY button) teaches the mechanic by doing.
2. **1–2 Inputs, Deep Physics/Timing Mastery:** Simple controls (Mouse/Touch drag-click OR `A/D` / `Space` / Arrows) with consistent, fair physics so failures always feel like *"MY fault — I can beat that!"*
3. **Sub-Second Restart (`≤ 0.35s`):** Pressing `Space` / `R` / tapping Retry immediately resets the run. Slow death menus kill session length.
4. **Funny, Clippable Failure States:** Losing must trigger a laugh or gasp—floppy ragdolls (*Happy Wheels*, *Ragdoll Archers*), sudden troll betrayals (*Level Devil*), cargo exploding everywhere (*Drive Mad*), or absurdly dramatic shocked faces.
5. **The Two-Loop Retention Engine (Micro + Macro):**
   - *Micro-loop (15–45s):* One tight level, delivery, launch, or inspection round.
   - *Macro-loop (10–25 min):* **Even failed runs pay coins/progress** toward juicy upgrades, weird vehicles/gadgets, or new chapters (*Learn to Fly* / *Monkey Mart* effect).
6. **Tactile Game Juice (Multiplies Perceived Polish 5×):** 40–60 ms hit-stop freeze frames on big impacts, trauma-based directional screen shake, squash-and-stretch springs, confetti/particle bursts, floating `+$$$` / comedy popups, and **pitch-escalating combo SFX**.
7. **Escalating Twists Every 60 Seconds:** Never let Level 6 feel identical to Level 1. Introduce one new funny variable every 2–3 levels (ice floor, wind gust, reverse gravity, impatient VIP, exploding barrel, moving exit door).

### Engagement Checklist (from VAV, "How to make an ADDICTIVE game?", applied in *Yeet & Upgrade*)
Every game must answer each of these before it ships. Engagement comes from earned rewards, never from exploitation: no pay-to-win, no energy walls that block play, every ad optional or between rounds.
1. **Progression front-loaded, then spaced:** the first 2–3 unlocks land inside 2 minutes; later ones get rarer on purpose so they still feel big.
2. **Progression with choices:** at least one decision that changes how a run plays (perk pick, build path, loadout). Buying "the cheapest thing" must not be the only strategy.
3. **Progression as tutorial:** show few options at first and reveal systems one at a time as the player is ready (locked cards say how to unlock them).
4. **One clear headline goal plus self-competition:** a visible "% to the end" target, a personal-best marker in the world, and a leaderboard when the game has a score.
5. **Discovery and a thread of story:** new places or chapters to reach, a tiny story beat each time (one funny line is enough), and a teaser of what comes next.
6. **Reward after every challenge:** even a failed run pays something, with juice.
7. **Random rewards with anticipation:** a rare surprise (golden/jackpot drop) plus at least one "reveal" moment (shake, pop, count-up) before showing a reward.
8. **Mastery:** a skill expression that pays (timing window, trick bonus) so better players get better results; tune so early play is never frustrating (no rage-quit walls).
9. **A reason to return, with healthy breaks:** a daily reward waiting on the next visit or a cooldown gift. Never a hard energy lock on web portals (it kills playtime KPIs).

---

## 4. Monetization Playbook (Maximizing Ad Revenue Without Hurting Retention)

CrazyGames and Poki pay primarily via **Midgame Ads** and **Rewarded Video Ads**. Placement makes a **2×–4× difference** in revenue:

1. **Rewarded Ads = Highest RPM + Players LOVE Them (Always Build 2–3 Natural Hooks):**
   - **Second Chance / Revive:** *"Watch ad to keep your 12× streak / continue from this obstacle"* (only offer once per run when the player is genuinely invested!).
   - **2× Cash / Upgrade Boost:** On run summary when the player earned a big payout (*"Claim $420"* vs. *"2× Claim $840 [AD]"*).
   - **Free Mystery Crate / Early Unlock / Instant Upgrade:** Optional button in the shop—never mandatory, always high value.
2. **Midgame Ads = Clean Pacing Only:**
   - Trigger `portalSdk.showMidgameAd()` **only at natural breaks** (every ~2–3 minutes between completed levels/runs)—NEVER mid-action, NEVER on the very first death (let them fall in love for the first 2–3 minutes first!), and NEVER spam every 15 seconds (CrazyGames/Poki rate-limit ads anyway, and bad timing tanks retention).
3. **Strict SDK Hygiene (Required for QA Pass):**
   - Call `portalSdk.loadingStart()` early and `portalSdk.loadingFinished()` the instant gameplay/menu is interactive.
   - Call `portalSdk.gameplayStart()` when active play begins; call `portalSdk.gameplayStop()` on menus, upgrade shop, pause, and game-over.
   - Call `portalSdk.happyTime()` on big wins, new records, and boss/milestone clears (CrazyGames uses this signal).
   - **Audio & Pause during ads:** Always pause simulation (`dt = 0`) and mute Web Audio (`audioJuice.setMuted(true)`) inside `onPause` / `onMute` callbacks, then cleanly unmute/resume when the ad ends.

---

## 5. Workspace Architecture & Existing Shared Kit

Workspace root: `C:\Users\jgame\.gemini\antigravity\scratch\quick-games-studio`

```text
quick-games-studio/
├── CLAUDE_BRIEF.md      # This master brief
├── README.md            # Studio overview
├── HIT_PLAYBOOK.md      # Quick KPI & 10-point scorecard reference
├── shared/              # Import these in every game (zero npm dependencies!)
│   ├── portalSdk.ts     # Unified CrazyGames SDK v3 / Poki SDK / standalone bridge
│   ├── storage.ts       # Sandboxed-iframe-safe loadSave<T>() & writeSave<T>()
│   ├── audioJuice.ts    # Zero-KB Web Audio procedural comedy/combo SFX
│   └── gameJuice.ts     # Hit-stop, trauma screen shake & floating text popups
└── games/
    └── <game-slug>/     # Each game is a self-contained Vite + TypeScript app
```

### Exact `shared/` API Reference
- `import { portalSdk } from '../../shared/portalSdk';`
  - `await portalSdk.init({ onPause, onResume, onMute })`
  - `portalSdk.loadingStart()`, `portalSdk.loadingFinished()`, `portalSdk.gameplayStart()`, `portalSdk.gameplayStop()`, `portalSdk.happyTime()`
  - `await portalSdk.showMidgameAd()`, `const rewarded = await portalSdk.showRewardedAd()`
- `import { loadSave, writeSave } from '../../shared/storage';`
- `import { audioJuice } from '../../shared/audioJuice';`
  - Call `audioJuice.unlock()` on first pointer/key event.
  - Methods: `playCombo(step)`, `playBoing(baseFreq)`, `playBonk()`, `playCoin()`, `playFail()`, `playWhoosh(strength)`, `setLoop(on, cutoffHz)` (idempotent engine/rocket rumble, safe to call every frame), `setMuted(bool)`.
- `import { GameJuice } from '../../shared/gameJuice';`
  - `const dt = juice.step(rawDt);` (returns `0` during hit-stop), `juice.addShake(0.4)`, `juice.triggerHitStop(0.05)`, `juice.spawnPopup(x, y, '+$50', '#fff46b')`, `juice.getShakeOffset(14)`.

---

## 6. Hard CrazyGames & Poki Technical / QA Rules

Every game in `games/<game-slug>/` MUST pass every item below before submission:

- [ ] **Vite `base: './'`** configured in `vite.config.ts` (zero absolute `/assets/...` paths that break on portal CDNs).
- [ ] **Initial load ≤ 20 MB** (prefer **≤ 5–10 MB**; unlocks CrazyGames mobile homepage placement; desktop cap is 50 MB, total package cap 250 MB, < 1,500 files).
- [ ] **60 FPS on 4 GB RAM Chromebooks & phones** — Canvas 2D or lean WebGL2 only; clamp `devicePixelRatio` to `Math.min(dpr, 2)`; fixed-timestep or clamped `dt <= 0.05` so 144Hz/165Hz monitors have identical physics to 60Hz!
- [ ] **Weak-laptop mode (hard requirement):** measure real frame time and, after ~1.5 s under ~40 fps, switch once to low detail: canvas at ≤ 1 px per CSS px, decorative layers off, particle caps lowered, looping UI animations stopped. Support `?q=low` / `?q=high` for testing. No `backdrop-filter`/blur in UI. (Reference: *Yeet & Upgrade* `watchPerformance` + `gfx.low`.)
- [ ] **Casual-game UI kit, not plain web UI:** beveled panels with ribbon headers, chunky 3D buttons with a dark lip, resource pills, reward tiles with count-ups, light rays behind prizes (reference: *Yeet & Upgrade* `ui.css`).
- [ ] **Responsive Iframe:** Fills `100vw × 100vh` with zero scrollbars (`overflow: hidden; touch-action: none; user-select: none;`), adapts cleanly to both landscape desktop and portrait mobile iframes.
- [ ] **Desktop + Touch Controls:** Full mouse/keyboard AND touch/on-screen control parity.
- [ ] **Mute Toggle & Pause:** Visible mute button in HUD + automatic pause/mute on tab blur (`visibilitychange`) and ad callbacks.
- [ ] **Policy Clean:** Zero external links, zero third-party logos/watermarks, zero non-portal ad scripts, zero copyrighted brands/IP, teen-friendly comedy, clean English UI.
- [ ] **CrazyGames SDK Script Tag Ready:** Keep a clean commented `<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>` (or build-flag toggle for Basic Launch vs. Full Launch) in `index.html`.
- [ ] **One-Command Portal Zip:** Include a build script (e.g. `npm run package`) that runs `tsc --noEmit && vite build`, verifies total `dist/` size ≤ 20 MB, and zips `dist/` into `<game-slug>-crazygames.zip`.

---

## 7. Top 4 Proven Solo-Dev Game Archetypes (Ranked by Speed × Revenue)

> **Skip for Game #1:** Real-time `.io` multiplayer shooters (server costs, netcode, empty-lobby problem). Stick to single-player loops with instant fun and high playtime!

### Option 1 — *Airport Chaos: Totally Legit Passports* (Rapid Comedy Inspection + Upgrades)
- **Genre:** Fast *Papers, Please*-lite meets TikTok slapstick comedy.
- **Core Loop (15s per traveler):** Absurd travelers walk up (pigeon in a trench coat, 3 raccoons claiming to be "John Human", a sweating toaster wearing sunglasses). Check passport photo/expiry + scan live X-ray luggage (spot rubber chickens, tiny UFOs, stolen traffic cones) → click/swipe **APPROVE** or smash **EJECT** (hilarious spring-loaded trapdoor launch!).
- **Macro Loop (15+ min):** Shift cash upgrades X-ray speed, sniffer dog auto-hint, turbo conveyor, VIP lane, golden stamper, and unlocks weirder daily rules (*"No hats today"*, *"Reject anyone with >2 eyes"*).
- **Monetization Hooks:** Rewarded ad for *2× Shift Cash* or *Clear Overheated Queue (Save Streak)*.
- **Why It Wins:** Tiny < 5 MB build, effortless desktop + mobile play, ultra-high CTR thumbnail potential, hilarious reaction faces.

### Option 2 — *Fragile Express* (Wobbly *Drive Mad*-Style Physics Delivery)
- **Genre:** Tier-S Physics Stunt Driving + Upgrade Loop.
- **Core Loop (25s per course):** Drive a bouncy miniature truck carrying absurdly fragile unstrapped cargo (12-tier wedding cake, stack of angry cats, open goldfish bowl) over wobbly bridges, speedbumps, seesaws, and ramps. Hold Right/Left (or touch pedals) to accelerate/balance. 0.3s instant retry when cargo flies everywhere.
- **Macro Loop:** Distance + surviving cargo pays cash for suspension, sticky tires, bungee straps, nitro rocket boost, and unlockable absurd vehicles/deliveries across 25+ escalating courses.
- **Monetization Hooks:** Rewarded ad for *2× Delivery Cash*, *Free Nitro Refill*, or *Skip Tricky Level*.
- **Why It Wins:** Driving + physics + upgrades is an evergreen top-10 earner on both CrazyGames and Poki.

### Option 3 — *Yeet & Upgrade* (1-Button Ragdoll Comedy Launcher — *Learn to Fly* DNA)
- **Genre:** Tier-A Launch-and-Upgrade Slapstick Physics.
- **Core Loop (20–40s per launch):** 1-click power/angle launch of an overconfident ragdoll mascot (e.g., an office worker escaping Monday in a swivel chair, or a penguin in a shopping cart) across trampolines, exploding grills, bouncy umbrellas, wind fans, and mud pits. Mid-air tap triggers jet/dive boost.
- **Macro Loop:** Every flop still pays cash toward an irresistible upgrade tree (catapult power, jetpack fuel, glider wings, trampoline density, luck, silly hats) scaling from 25 m → 5,000 m orbit.
- **Monetization Hooks:** Rewarded ad for *2× Launch Payout* or *Super Fuel Boost for Next Launch*.
- **Why It Wins:** Consistently achieves **15–25+ min average playtime** and top-tier D1 retention.

### Option 4 — *Troll Floor* (*Level Devil*-Style Micro-Platformer)
- **Genre:** Tier-S Precision Troll Platformer.
- **Core Loop (10–15s per room):** Reach the exit door. Every floor tile, ceiling spike, coin, and door tries to hilariously betray you at the last millisecond (collapsing floor, running exit door, inverted gravity, fake checkpoint). Instant **0.25s respawn** + funny death counter.
- **Macro Loop:** 30+ handcrafted escalating rooms across themed chapters + speedrun timer, death-count medals, and unlockable funny skins.
- **Monetization Hooks:** Rewarded ad for *Reveal Trap Hint* or *Skip Room*.
- **Why It Wins:** Ultra-tiny (< 3 MB), 60 FPS on literally any device, massive viral TikTok/Shorts clip potential.

---

## 8. 10-Point Pre-Build Scorecard (Must Score ≥ 8 / 10 Before Coding)

Before coding any game, Claude must score the chosen concept against all 10 criteria and fix any weak spots first:
1. **1-Sentence Hook** makes a stranger laugh or get curious immediately.
2. **Thumbnail Clarity** works at `320×180` with zero tiny text.
3. **3-Second Play** from click to active fun.
4. **1–2 Core Inputs** work on desktop AND mobile touch.
5. **Funny / Fair Fail State** triggers immediate retry urge.
6. **≤ 0.35s Retry Loop** with zero menu lag.
7. **15+ Min Macro Progression** (upgrades, unlocks, or escalating twists).
8. **≤ 20 MB & 60 FPS** on 4 GB Chromebooks (fixed-step physics safe for 144Hz+).
9. **2–3 Natural Rewarded Ad Hooks** + clean midgame ad cadence.
10. **Fast MVP Scope** (playable fun slice in 1–3 days, full v1 in 1–2 weeks).

---

## 9. Step-by-Step Execution Protocol for Claude

1. **Concept Lock (2 minutes):** Ask the user to pick **Option 1, 2, 3, or 4** (or pitch their own 1-sentence gag), score it on the 10-Point Scorecard, and lock the 1-page mini-GDD (core toy, 3–5 escalating twists, upgrade table, thumbnail concept).
2. **Scaffold `games/<game-slug>/`:** Vite + TypeScript (`base: './'`), importing `../../shared/{portalSdk,storage,audioJuice,gameJuice}.ts`, clean responsive canvas shell, and `npm run package` zip script.
3. **Build the Core Toy First (Fun Before Content):** Get movement/physics/controls + hit-stop/shake/SFX juice + 0.3s retry feeling *genuinely hilarious and crisp* before adding extra levels or menus.
4. **Layer Macro Progression & Twists:** Add the upgrade shop / escalating levels / persistent save (`storage.ts`) + rewarded ad hooks (`portalSdk.showRewardedAd()`). Then walk the 9-item **Engagement Checklist** (§3) and build any item the game is missing.
5. **QA & Portal Polish Pass:**
   - Run `tsc --noEmit && vite build` (0 errors).
   - Verify `dist/` total size ≤ 20 MB and test both desktop (`1280×720`) and mobile (`390×844`) viewports with zero console errors.
   - Verify 144Hz/60Hz frame-rate independence (`dt` clamped & fixed-step physics).
   - Output `<game-slug>-crazygames.zip` + a high-CTR thumbnail art prompt (for Nano Banana 3 / image generation) so the user can upload straight to the CrazyGames Developer Portal!
