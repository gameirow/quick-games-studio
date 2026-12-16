# Yeet & Upgrade: Escape Monday (mini-GDD)

**Hook:** Slingshot an office worker in a swivel chair out of Monday, and keep upgrading until he crash-lands in THE WEEKEND.

## Scorecard (CLAUDE_BRIEF §8): 9 / 10

| # | Criterion | Score | Notes |
|---|---|---|---|
| 1 | 1-sentence hook | 1 | Monday-escape is universally relatable |
| 2 | Thumbnail clarity | 1 | One screaming guy + flying office chair, blue sky, giant rubber band |
| 3 | 3-second play | 1 | Boots straight into aim state with a pulsing "drag back" hand |
| 4 | 1–2 inputs | 1 | Drag-release to launch, hold to fire rocket (keyboard: arrows + Space) |
| 5 | Funny / fair fail | 1 | Ragdoll face-plant, chair detaches, comedic caption; deterministic core physics |
| 6 | ≤ 0.35 s retry | 1 | Space / tap on summary = claim + instant reset |
| 7 | 15+ min macro | 1 | 6 upgrades × 10 levels, 6 weekday zones, hats, 5,000 m goal |
| 8 | ≤ 20 MB & 60 FPS | 1 | Pure Canvas 2D + procedural audio, no assets; fixed 120 Hz step |
| 9 | Rewarded hooks + midgame cadence | 1 | 2× payout, Super Coffee boost, free crate; midgame gated |
| 10 | Fast MVP scope | 0.5 | Ragdoll + tuning is the risk; mitigated by cosmetic ragdoll on a simple core body |

**Weak spot fixed:** gameplay physics use one point-mass "core" (fair, tunable); the floppy ragdoll is cosmetic and follows it.

## Core toy (micro-loop, 15–40 s)
1. **Aim:** drag back from the slingshot (angle + power). Keyboard: Up/Down = angle, hold Space = charge, release = launch.
2. **Fly:** hold pointer / Space = rocket (limited fuel). Glide wings give lift while falling.
3. **Props:** trampolines, coffee coins, mud, fans, grills, seagulls, balloons.
4. **Land:** bounce and skid; the run ends when speed is ~0. Every run pays cash.

## Zones (one new twist each)
| Zone | From | New prop / twist |
|---|---|---|
| Monday (office lot) | 0 m | Trampolines, coffee coins |
| Tuesday (suburbs) | 250 m | Mud puddles (instant stop), bouncy umbrellas |
| Wednesday (hump day) | 800 m | Leaf-blower fans (updraft) |
| Thursday (beach) | 1,800 m | Exploding BBQ grills, seagulls (bonk) |
| Friday (city night) | 3,200 m | Party balloon clusters (lift) |
| THE WEEKEND | 5,000 m | Victory, then endless record chasing |

## Upgrades (10 levels each, cost × 1.55 per level)
| Upgrade | Effect |
|---|---|
| Rubber Band | Launch speed |
| Rocket Fuel | Rocket burn time (unlocks rocket at L1) |
| Tie Wings | Glide lift while falling |
| Butt Cushion | Ground bounce / less friction |
| Hair Gel | Lower air drag |
| Payday | Cash multiplier |

## Payout
`distance × 1 + max height × 0.5 + coins`, × Payday multiplier.

## Monetization
- **Rewarded:** 2× payout (summary), Super Coffee (+50 % fuel & power next launch; on the aim screen), Free Intern Crate (shop, every 3 min).
- **Midgame:** only between runs, after 3+ runs, ≥ 3 min into the session, and ≥ 150 s since the last ad.
- `happyTime()` on new record, zone reached, and weekend victory.

## Thumbnail concept (320×180)
A panicked office worker mid-air, tie flapping, swivel chair spinning away below him, giant red rubber band snapping behind, bright blue sky, a sign that just says "MON" knocked over. No text needed.
