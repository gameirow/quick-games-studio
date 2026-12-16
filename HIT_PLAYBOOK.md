# Hit Playbook — CrazyGames & Poki

Reference checklist before starting every new game in `games/`.

## Portal KPI Targets
- **Conversion to Play (C2P):** ≥ 65–70% (fast load ≤ 20 MB, zero friction into gameplay)
- **Average Playtime:** ≥ 5 min (target **10–20+ min** via upgrades, twists & unlocks)
- **Day-1 Retention:** ≥ 6–8%+ (saved progression via `shared/storage.ts`)
- **CTR:** High-contrast single-subject comedic thumbnail (generated & tested early via Nano Banana 3)

## 10-Point Pre-Build Scorecard (Require ≥ 8 / 10)
1. **1-Sentence Hook:** Stranger laughs or gets curious immediately.
2. **Thumbnail Clarity:** 320×180 image communicates chaos/fun with zero tiny text.
3. **3-Second Play:** Player does the fun core action within 3 seconds.
4. **1–2 Core Inputs:** Works cleanly with Mouse/Touch OR Arrow/WASD.
5. **Funny / Fair Fail State:** Losing triggers a laugh or "that was my fault!" urge.
6. **< 0.4s Retry Loop:** Instant restart with zero menu friction.
7. **15-Minute Macro Hook:** Upgrades, weird unlocks, or escalating twists every 60s.
8. **Chromebook & Mobile Safe:** ≤ 20 MB initial load, locked 60 FPS.
9. **Clean Ad-Break Moments:** Natural pauses between runs/levels for optional rewarded ads (2× coins / revive).
10. **Fast MVP Scope:** Fun playable vertical slice in 1–3 days; shippable v1 in 1–2 weeks.

## Addiction Psychology Rules (VAV — *How to Make an Addictive Game*)
Apply these 6 levers to every game loop so playtime hits **10–25+ min** and D1 retention exceeds **12%**:
1. **Tight Dopamine Core Loop:** `Action → Juicy Reward → Visible Progression` from minute one. Pace milestones so the player always feels *one run away* from the next unlock.
2. **Variable Reward Schedules:** Never make every pickup or run payout identical. Mix in unpredictable high-value drops (rare golden spawns, critical combos, random mutators, post-run mystery chests).
3. **Anticipation & Reveal Rituals:** Build brief 0.5–1.5s suspense before major payouts (shaking mystery egg/chest, glowing countdown before a rare spawn, rank-up bar filling past a rival).
4. **Flow-State Difficulty Curve:** Scale challenge dynamically with player mastery — easy to grasp in 3 seconds, steadily introducing faster pacing, smarter threats, and new twists so players never get bored or rage-quit.
5. **Competition & Skill Mastery:** Give players real skill expression (risk-reward maneuvers, tight timing) paired with **Online Leaderboards** + an in-HUD **"Next Rival to Beat"** target (`"38 pts to pass #14!"`).
6. **Habit Loops & Anti-Burnout Pacing:** Add a Daily Challenge / Daily Seed Leaderboard for D1 return pull, and give natural 3–5s breathers between runs (upgrade/chest reveal) so tension releases before the next sprint.

## Sensory Juice Playbook (SFX, Adaptive Music & VFX)
Distilled from *Balatro*, *Peggle*, *Candy Crush*, *Vlambeer*, and *Juice It or Lose It*:
1. **Harmonic Scale Pitch Escalation:** Map combo pickups to a consonant musical scale (Major Pentatonic for playful arcade; Minor/Dorian Pentatonic for synth/neon) locked to the soundtrack's key so the player feels like they are *composing music* on streaks.
2. **3-Layer Tactile SFX + Micro-Variation:** Pair an instant crisp click transient (10–25 ms) with a warm tonal body and high shimmer harmonic on streaks, plus slight `±1.5%` pitch randomization to avoid ear fatigue, all routed through a `DynamicsCompressorNode`.
3. **Vertical-Remixing Adaptive Music:** Drive 4 synchronized procedural stems (base groove → percussion → driving arp/hats → fever lead) from a live gameplay intensity curve (`0.0–1.0`), and sweep a low-pass filter down on menus/deaths so resuming play feels explosive.
4. **Anticipation & Triumphant Resolution:** Play pitch-rising anticipation ticks during chest/pod reveals and resolve major milestones (cut-offs, rank-ups, golden drops) with consonant chord fanfares.
5. **Kinetic Micro-VFX With Strict Readability:** Combine 2–5 frame hit-stop, damped camera zoom punch (`+5–8%`), squash-and-stretch springs, expanding shockwaves, suction/afterimage trails, and peripheral fever glow — while keeping backgrounds low-contrast so hazards always stay 100% readable.
6. **Pro Game Feel & Retention Layer (*Celeste* / *Geometry Wars* / *Jetpack Joyride* / *Balatro*):**
   - **Input Forgiveness ("Polite Lies"):** 2-step turn buffering + 120 ms Coyote Wall/Hazard Grace that turns last-millisecond turns into heroic `CLUTCH SAVE!` moments.
   - **Risk-Reward Grazing:** Reward skimming near hazards/rivals with bonus points, combo-timer refills, and crisp electric sparks.
   - **Reactive Environment & Diegetic HUD:** Spring-mass reactive grids, continuous tapered glowing trails, ambient depth motes, and a combo-decay ring right around the player avatar.
   - **3-Slot Live Contracts + Animated Score Rollups:** Persistent 3-mission contract rack granting instant currency + permanent score multiplier (`×1.0 → ×2.5`) and rolling count-up score tallies with mechanical ticks.
