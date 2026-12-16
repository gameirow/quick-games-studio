# Drift Delivery Simulator 3D — Game Design Document (Locked v1)

**Studio:** Quick Games Studio  
**Target Portals:** CrazyGames (Primary), Poki, itch.io  
**Tech Stack:** Vite + TypeScript + Three.js (HTML5 3D WebGL, zero Unity) + `shared/` kit  
**Art Direction:** **Sunset Tokyo Kei-Truck Backstreets** (District 1 / Cover) blended with **Comic Arcade Pop** crisp readability outlines & drift VFX.

---

## 1. Market Fit & 10-Point Pre-Build Scorecard (Score: 10 / 10)
Backed by [market-study/index.html](../../market-study/index.html) (4,863 CrazyGames titles):
- HTML5 3D Single-Player hits **22.9%** (4.5× higher than 2D SP at 5.1%); HTML5 3D Driving/Racing hits **41.2%** (`4K+` median daily plays), Drifting hits **31.6%**.
- Builds a reusable **3D arcade drift + modular district kit** for rapid follow-up games.

| # | Criterion | Design Lock |
|---|---|---|
| 1 | **1-Sentence Hook** | Drift an absurdly overloaded Tokyo kei-truck around tight corners without flinging your wobbling pizza/ramen/cake tower into orbit. |
| 2 | **Thumbnail Clarity** | `320×180` zero-text close-up: white-and-coral kei-truck sideways in golden sparks + towering leaning ramen/pizza boxes + glowing turn chevrons. |
| 3 | **3-Second Play** | Title floats live over the idling, engine-purring kei-truck on Sunset Street #1 with pulsing route chevrons; tapping PLAY or steering starts immediately. |
| 4 | **1–2 Core Inputs** | Desktop: `A/D` or `←/→` steer + `Space`/`Shift` Drift-Boost (auto-gas; `W/S` optional throttle/brake). Mobile: Left/Right steer zones + big right-thumb `DRIFT` button. |
| 5 | **Funny / Fair Fail State** | Overshooting tilts cargo until boxes launch cartoonishly across the street (or timer runs out) — hilarious, clearly your fault, still pays partial coins! |
| 6 | **≤ 0.35s Retry Loop** | Instant `Space` / `R` / tap Retry snaps straight back to start with zero menu delay. |
| 7 | **15–30 Min Macro Loop** | 4 Districts × 5 Orders (20 levels) + Endless / Daily Seed Rush + 3 Garage upgrades + 6 distinct unlockable vehicles + 3-Slot Contracts + 7-Day Daily Bonus. |
| 8 | **Chromebook & Mobile 60 FPS** | Initial load **≤ 3 MB** (full 4-district zip ≤ 6 MB), ≤ 45 draw calls, lazy district WebP atlases, auto `watchPerformance` Weak-Laptop mode (`?q=low`/`?q=high`), fixed-step physics (`dt <= 0.05`). |
| 9 | **Clean Ad Hooks** | Optional rewarded ads only: `2× Big Order Payout`, `Cargo Save / Revive` near finish, `Super Turbo Next Run`. Midgame ad only at natural breaks every ~2.5–3 min (never Orders 1–2). |
| 10 | **Fast MVP Scope** | Phase 1: District 1 (Sunset Tokyo, 5 orders) + full drift engine, cargo physics, garage, contracts, audio, weak-laptop mode, clip mode. Phase 2: Districts 2–4 + Endless/Daily. |

---

## 2. The 6-Stage Core Action Spec ("The Drift-Boost Corner")
1. **Pre-action expectation:** Glowing amber guardrail & road chevrons telegraph turns well ahead; the wobbling roof cargo stack + diegetic tilt arc on the truck bed show stability *before* committing.
2. **Execution feel:** Forgiving arcade drift ("polite lies" counter-steer assist + 120 ms Coyote Curb Grace) with chassis body roll, spinning steering wheels, and rising tire squeal.
3. **Immediate feedback:** Dual dark skid ribbons, stylized cel-shaded smoke puffs, wheel sparks, and a **3-tier drift charge** (Blue → Orange → Gold) climbing a harmonic pentatonic scale (`shared/audioJuice.ts`).
4. **Chain reaction:** Releasing a charged drift fires a **Turbo Snap** (brief FOV kick + camera punch) that plows effortlessly through destructible cardboard stacks, traffic cones, and crates for combo cash, or launches shortcut ramps!
5. **Sense of achievement:** Sliding into the glowing delivery pad triggers a 0.25s slow-mo brake slide, brief audio dip before the **tip multiplier rollup** (`Cargo Intact × Speed × Drift Chain`), and confetti pop.
6. **Pull into next action:** One-tap `NEXT ORDER` + visible progress bar (`"140 coins to unlock Turbo Van!"`) right on the summary card.

---

## 3. Campaign Structure: 4 Districts × 5 Orders = 20 Levels + Endless / Daily Rush
Each district uses a **sawtooth tension ↔ relief rhythm**:
- **Order 1 (Intro):** Wide roads, showcase district vibe & signature mechanic; first upgrade affordable immediately after.
- **Order 2 (Cargo Twist):** Tighter turns + funnier wobblier cargo (Ramen Stack / Wedding Cake / Duck Crates).
- **Order 3 (Power-Fantasy Relief — *"Smash Rush!"*):** Sturdy cargo, roads packed with smashable boxes/crates & boost pads, huge cash shower.
- **Order 4 (Shortcut & Skill Run):** Ramps, hazards, risk-reward lines.
- **Order 5 (District Boss Delivery):** Giant absurd VIP cargo (10-Tier Mega Cake / Grand Piano) → big payout & unlocks next district!

### District Roadmap
1. **District 1 — Sunset Tokyo Backstreets (Phase 1 MVP, Orders 1–5):** Golden-hour shops, food-icon noren curtains, glowing lanterns, drifting cherry blossoms, sunset bridge skyline.
2. **District 2 — Sunlit Coastal Harbor (Phase 2, Orders 6–10):** Mediterranean terracotta & turquoise bay, harbor jump ramps, slippery fish-oil puddles, fruit crates.
3. **District 3 — Neon Midnight Downtown (Phase 2, Orders 11–15):** Wet-sheen night city, icon neon signs, bright headlights, moving cross-traffic vans, 2× VIP tips.
4. **District 4 — Snowy Alpine Switchbacks (Phase 2, Orders 16–20):** Morning snow village, pine trees, festive lights, low-grip mega-drifts & bouncy snowbanks.

---

## 4. Visual, Audio & Portal Engineering Architecture
- **Nano Banana 3 Art Pipeline:** Cohesive compressed WebP textures (`public/art/`):
  - `tokyo-facades.webp` (1024×1024 painted ramen/bakery/konbini storefront atlas)
  - `tokyo-road.webp` (512×512 seamless worn asphalt + road lines)
  - `tokyo-skyline.webp` (2048×512 painted 360° golden-hour bridge & mountain horizon)
  - `fx-atlas.webp` (512×512 cel-shaded smoke puffs, sparks, cherry blossom petals, starbursts)
  - Storefront covers excluded from portal zip: `thumbnail.png` (16:9), `cover-square.png` (1:1), `cover-portrait.png` (2:3).
- **Rendering Budget:** `MeshLambertMaterial` / custom cel-toon + warm sunset rim light, soft blob contact shadows, optional inverted-hull ink outline on hero truck & cargo (auto-disabled in low mode), merged static buildings, `InstancedMesh` for lanterns/cones/crates/petals, zero `EffectComposer` post-processing.
- **Audio:** `shared/audioJuice.ts` 4-stem adaptive music + custom procedural Kei-Truck engine purr, drift tire screech, and pentatonic combo/smash SFX routed through the shared compressor + separate Music/SFX toggles.
- **Hidden Clip Mode (`?clip=1`):** UI-free vertical `9:16` viewport framing + tighter chase cam for 2-minute TikTok/Shorts/Reels recording.
- **Ethical Limits (`RESEARCH_ENGAGEMENT.md`):** No lootboxes, no countdown pressure, gentle streak grace on 7-day bonus, optional rewarded ads only.
