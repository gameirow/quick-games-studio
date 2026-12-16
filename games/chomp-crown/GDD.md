# Chomp Crown — Toy-Arcade Arena Snake (Mini-GDD)

**Hook:** Cut off goofy rival snakes into candy explosions, crack Mystery Eggs for wild buffs, and climb the Global & Daily Online Leaderboard to wear the Crown!

## 10-Point Pre-Build Scorecard: 9.5 / 10
1. **1-Sentence Hook (1/1):** Instant Slither-meets-Toy-Arcade dopamine + crown rivalry.
2. **Thumbnail Clarity (1/1):** Chunky glossy emerald snake wearing a gold crown chomping a glowing golden apple as a rival pops into candy gems.
3. **3-Second Play (1/1):** Live animated toy arena behind the title overlay; 1 click or key drops straight into play.
4. **1–2 Core Inputs (1/1):** Mouse/Touch steer (or A/D / Arrows) + Hold Click/Space/Boost button for Turbo Boost.
5. **Funny / Fair Fail (1/1):** Bonking a rival explodes your snake into candy confetti with googly shocked eyes and instant rank summary.
6. **≤ 0.35s Retry (1/1):** Space / R / Tap PLAY AGAIN launches next run immediately.
7. **15+ Min Macro Progression (1/1):** Coins → permanent upgrades (Start Mass, Magnet Pull, Boost Efficiency, Egg Luck), 6 unlockable toy skins, post-run shaking Mystery Chests, Global & Daily Leaderboards.
8. **≤ 20 MB & 60 FPS (1/1):** Fixed-step 60Hz simulation, DPR clamped ≤ 2, lean Canvas 2D + drop-in Nano Banana 3 transparent PNGs.
9. **Rewarded Hooks & Midgame Cadence (1/1):** 1× Revive (keep 65% score & 3s shield), 2× Run Coins, Instant Mystery Chest; midgame ad strictly gated.
10. **Fast MVP Scope (0.5/1):** Smooth AI steering & fair hitboxes tuned cleanly via fixed-step spatial checks.

## VAV Addiction Mechanics
- **Variable Rewards:** Mystery Eggs drop random mutators (*Mega Magnet*, *Ghost Phase*, *Free Turbo*, *Candy Storm*, *3× Frenzy*); Golden Crown Apples spawn on telegraphed countdowns.
- **Anticipation Rituals:** 3s glowing beacon before Golden Apple lands; 0.85s shaking Mystery Chest reveal after runs; live "Next Rival to Beat" progress bar in the HUD.
- **Online Leaderboards:** Global All-Time + Daily Seed boards via `shared/leaderboard.ts` + CrazyGames SDK v3 hooks.
