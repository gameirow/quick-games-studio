# Quick Games Studio — Session Handoff (Dec 10, 2026)

Workspace: `C:\Users\jgame\.gemini\antigravity\scratch\quick-games-studio`

## Playbooks & Shared Kit
- `HIT_PLAYBOOK.md` — CrazyGames/Poki KPIs, 10-point scorecard, VAV addiction psychology rules, Sensory Juice Playbook (SFX/Music/VFX), and Pro Game Feel & Retention layer.
- `shared/portalSdk.ts` — CrazyGames SDK v3 (`user.getUser()`, `user.getUserToken()`, encrypted `leaderboard.submitScore()`, ads, gameplay lifecycle) + Poki + standalone fallback.
- `shared/leaderboard.ts` — Global + Daily Seed Online Leaderboard with live `"Next Rival to Beat"` tracking, wired natively to the studio Cloudflare Worker (`/v1/:game/score`, `/v1/:game/top`, `/privacy`) via `VITE_LEADERBOARD_URL`, with automatic fallback to seeded rivals when offline.
- `shared/dailyBonus.ts` — Reusable 7-day UTC-keyed escalating Daily Login Bonus (`+50 → +500` jackpot) for D1–D7 retention.
- `shared/audioJuice.ts` — DynamicsCompressor + 3-layer harmonic pentatonic SFX + 4-stem procedural adaptive music (`toy-arcade` C-major 124 BPM & `cyber-botanical` D-minor 118 BPM) + graze/clutch/tally/mission/riser SFX.
- `shared/artLoader.ts` — Non-blocking drop-in Nano Banana 3 PNG sprite/tile loader (`./art/*.png`).
- `server/leaderboard/` — $0 Cloudflare Workers + D1 leaderboard backend supporting `yeet-and-upgrade`, `chomp-crown`, and `neon-vine` (including Global, Weekly, and Daily Seed boards + CrazyGames JWT verification + `/privacy`).

## Built, Playtested & Packaged CrazyGames Titles
1. **`games/chomp-crown/`** — *Chomp Crown* (Juicy Illustrated Toy-Arcade *Slither*-style arena snake)
   - Package: `chomp-crown-crazygames.zip` (`189.4 KB`)
   - Storefront covers in `public/art/`: `thumbnail.png` (16:9), `cover-square.png` (1:1 800×800), `cover-portrait.png` (2:3 800×1200) — auto-excluded from the playable zip for fast C2P.
   - Transparent hero sprites in `public/art/`: `golden-fruit.png` (75 KB), `mystery-egg.png` (81 KB).
   - Launch features: Pause (`Esc`/`P` + HUD button + Pause modal), 7-Day Daily Login Bonus, 3-Slot Contract Missions + permanent Score Multiplier (`×1.0 → ×2.5`), multi-touch safe Boost + Steer, verified at 1280×720 desktop & 390×844 mobile portrait with 0 console errors.
2. **`games/neon-vine/`** — *Neon Vine* (Cyber-Botanical Neon 4-way grid snake)
   - Package: `neon-vine-crazygames.zip` (`285.4 KB`)
   - Storefront covers in `public/art/`: `thumbnail.png` (16:9), `cover-square.png` (1:1 800×800), `cover-portrait.png` (2:3 800×1200) — auto-excluded from the playable zip for fast C2P.
   - Transparent hero sprites in `public/art/`: `lotus-fruit.png` (127 KB), `glitch-pod.png` (125 KB).
   - Launch features: Pause (`Esc`/`P` + HUD button + Pause modal), 7-Day Daily Login Bonus, 3-Slot Contract Missions + Score Multiplier (`×1.0 → ×2.5`), Celeste 120ms Coyote Grace, Pac-Man CE Grazing, Geometry Wars reactive grid, responsive 2-row mobile HUD + bottom D-pad/Boost bar on portrait, verified at 1280×720 desktop & 390×844 mobile portrait with 0 console errors.
3. **`games/yeet-and-upgrade/`** — *Yeet & Upgrade: Escape Monday* (existing studio Game #1).

## Immediate Next Step
- Live Cloudflare Worker deployed at `https://qgs-leaderboard.qgs-leaderboard.workers.dev` (D1 DB `qgs-leaderboard` ID `437c061a-b3a9-4e64-82aa-09e8150ed81c`), wired into both games' `.env.production` and `.env.development.local`, and baked into both rebuilt CrazyGames zips (`chomp-crown-crazygames.zip` 189.5 KB & `neon-vine-crazygames.zip` 285.5 KB).
- Upload both zips + the 3 `public/art/` covers (`thumbnail.png`, `cover-square.png`, `cover-portrait.png`) per game to the CrazyGames Developer Portal! Once each game gets a CrazyGames Game ID, add `CG_GAME_ID_CHOMP` / `CG_GAME_ID_NEON` to `server/leaderboard/wrangler.jsonc` and redeploy.
