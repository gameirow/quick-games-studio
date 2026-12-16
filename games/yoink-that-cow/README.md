# Yoink That Cow!

The real game. Design: `docs/superpowers/specs/2026-12-14-plunger-game-design.md`. Plan: `docs/superpowers/plans/2026-12-14-yoink-sunny-farm.md`.

- `npm run dev`, then http://localhost:5190. That is the game: hold to zoom, let go to fire, click to yoink. Simulated players: open the console and run `(await import('/tests/bot.js')).default({ touch: false, rounds: 3, skill: 'average' })`; reload afterwards. `?view=cow` shows one model by itself (drag to turn it). `?sounds` is a sound board: every sound as a button, the newest first.
- `sh art/make.sh giraffe` (or `props`) rebuilds models with Blender, without its window.
- `python art/backdrop.py farm --bottom 0.84 --vivid --mirror` rebuilds the painted background. `--vivid` makes its greens match the field.
- `art/src/` holds the original pictures. Never edit them.
- A new animal: copy `art/blender/cow.py` (shared builder: `beast.py`), measure the new sheet in pixels (picture scaled to 2576 wide), rebuild, then add it to `Kind`, `KINDS`, `FACE` in `src/rig.ts` and `SPEC` in `src/animal.ts`. The build prints where the plunger sits.
- `npm run package` builds the CrazyGames zip (`yoink-that-cow-crazygames.zip`) and checks size and that no test hook is in it. For a phone on the same network: `npm run build`, then the `yoink-phone` preview (port 4190) and open `http://<this computer's address>:4190` on the phone.
- On weak devices `src/quality.ts` gives up sharpness, then shadows, then grass and the sharp painting; numbers in `QUALITY`.
