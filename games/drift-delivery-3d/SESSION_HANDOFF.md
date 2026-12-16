# Drift Delivery Simulator 3D — Session Handoff

## 1. Current State (Built, Verified & Packaged)
- **Project:** `c:\dev\quick-games-studio\games\drift-delivery-3d\` (Vite + TypeScript + Three.js HTML5 3D browser game targeting CrazyGames & Poki).
- **Build & Package Command:** `npm --prefix games/drift-delivery-3d run package` (`tsc --noEmit && vite build && node scripts/package.mjs`).
- **Preview Command:** `npm --prefix games/drift-delivery-3d run preview -- --port 4173 --strictPort` → `http://localhost:4173/`.
- **Current Build:** `drift-delivery-3d-crazygames.zip` is **3.70 MB** (`0` TS/console errors).
- **Hard Portal Constraints:** `<= 20 MB` initial load (target **<= 2–3 MB** initial boot on CrazyGames), locked 60 FPS on 4 GB Chromebooks & budget mobile, NO `EffectComposer`, NO CSS `backdrop-filter`, Vite `base: './'`.

## 2. Already Completed Features
1. **Pure-3D Modular Vehicles & Garage Showroom (`scripts/car_parts_lib.py`, `scripts/build_hero_kei.py`, `scripts/build_hilux_ute.py`, `scripts/optimize_vehicles.py`, `src/vehicleModels.ts`, `src/vehicle.ts`):**
   - Pure watertight 3D **Hero Stanced Drift Kei-Truck** & **Toyota Hilux '97 Drift Ute** (no pasted 2D ortho projections, no destructive decimation).
   - Normalized Garage vehicles (`hero-kei-truck.glb`, `garage-hilux.glb`, `garage-sushi-truck.glb` with clean flat roof + bolted Roof Cargo Basket, `garage-ae86.glb`, `garage-gtr.glb`, `garage-endurance-gt.glb`) & Traffic (`traffic-taxi.glb`, `traffic-box-truck.glb`, `traffic-van.glb`, `traffic-180sx.glb`, `traffic-rx7.glb`).
   - All **5 Paint Liveries** work across all 6 Garage vehicles (including pixel-level texture hue repainting for Sushi Truck & AE86, and specular `MeshPhongMaterial` for **Champion Gold**).
   - Fixed double-wing bug (`hasBuiltInWing: true` on R34 GT-R & Endurance GT mounts front carbon aero canards + side fins instead of a second rear wing).
   - Centered Garage camera, open tubular Cargo Cage, proportional cargo stack scaling + dynamic camera pullback.
2. **Smooth Soft Arcade Drift Physics (`src/physics.ts`, `src/main.ts`):**
   - Frame-exact smooth sub-stepping (eliminated car vibration/judder).
   - Softened drift intensity (`1.18 rad/s` inside turn, `0.56 rad/s` neutral, `-0.10 rad/s` counter-steer + inside-wall anti-oversteer cushion).
3. **Crash Team Racing Nitro-Fueled–Inspired Japanese UI (`src/ui.css`, `src/ui.ts`):**
   - Asymmetric double-seamed slanted crimson-vermilion checkered right panel (`PLAY`, `MAP SELECT`, `GARAGE`, `TUTORIAL`), dedicated slanted `MAP SELECT` screen, hanging 7-segment stat card (`SPEED / DRIFT / ARMOR`), frosted washi bottom bar, zero CSS `backdrop-filter`.
4. **Live 3D Pro-Drift Cinema Showcase Tutorial (`src/main.ts`, `src/ui.ts`, `src/save.ts`):**
   - Auto-plays on first launch and replayable anytime via `TUTORIAL` in Main Menu (real-time 60 FPS AI autopilot, 4 chapters, live pulsing keycaps).

---

## 3. Next Session Priority #1 — Build the 12 Approved All-Curve Closed Drift Circuits

The user **explicitly approved** all 12 all-curve closed-loop blueprints (`Cup 1: Maps 01–06` & `Cup 2: Maps 07–12`).

- **Exact Approved Coordinates & Metadata:** [`docs/approved-circuits-v3.json`](docs/approved-circuits-v3.json)
- **Approved Visual Blueprints:** [`docs/all_curve_drift_cup1.png`](docs/all_curve_drift_cup1.png) and [`docs/all_curve_drift_cup2.png`](docs/all_curve_drift_cup2.png)
- **Verified Clearances:** All 12 closed loops have zero straight return edges, zero self-intersections, and `50.7m – 74.6m` minimum non-adjacent clearance (`2,047m – 3,144m` per lap).

### Implementation Plan for the 12 Circuits
1. **`src/config.ts` & `src/save.ts`:**
   - Wire all 12 approved closed-loop circuits from `docs/approved-circuits-v3.json` into `ORDERS` (Cup 1 `01–05`, Cup 2 `07–12`, with `closedLoop: true` and `lapsToWin: 1`) + `06 · Endless Grand Prix Loop` (`isEndless: true`, `closedLoop: true`).
   - Assign district visual themes/weathers across Maps `07–12` (reusing existing WebP district atlases cleanly without bloating bundle size!), tune `parTime`, `timeLimit`, `zones`, `ramps`, `boosts`, `nitroPickups`, and update `highestOrder` / unlock progression in `src/save.ts`.
2. **`src/physics.ts` & `src/main.ts` (Closed-Loop 1-Lap Finish):**
   - Ensure Delivery stages (`closedLoop: true`, `!isEndless`) finish cleanly when crossing `s` from `> 0.85 * totalLength` back past `0` through the Start/Finish gantry (never falsely triggering finish at `s = 0` on spawn!), while Map 06 Endless loops infinitely with lap bonuses.
3. **`src/track.ts` (3D Red-and-White Apex Racing Curbs + Sightlines):**
   - Generate **3D Red-and-White Painted Apex Racing Curbs** automatically along every corner apex (`|curvature| > 0.010`), built as **1 single merged `BufferGeometry` mesh per track (= 1 draw call total)** with vertex colors (alternating crimson `#ef233c` & crisp white `#ffffff` blocks) — zero extra textures, zero per-corner meshes!
   - Push inside-apex buildings slightly outward on tight 180° hairpins so camera sightlines stay wide open and buildings never overlap across neighboring loops.
4. **`src/ui.ts` & `src/ui.css` (Cup 1 / Cup 2 Map Select + Live HUD Minimap):**
   - Add **CUP 1 (TOKYO STREET)** / **CUP 2 (JAPAN GP)** tabs in the slanted Japanese Map Select screen, each displaying a crisp live **SVG track silhouette preview** generated directly from the circuit's spline points (showing S/F gate & corner apexes).
   - Add a lightweight **Live Corner HUD Minimap** (`<canvas>` or cached static `<svg>` + 1 CSS-transformed glowing player arrow) during gameplay so players can read upcoming 180° hairpins and chicanes ahead of time at zero FPS cost.

---

## 4. Next Session Priority #2 — CrazyGames Fast-Load & Weak-Device Performance Optimization

The user specifically requested: **"make sure the game is not slow to load on crazy games nor will struggle much for weaker devices."**

### Measured Bottlenecks Audited in Current Build (Fix These Alongside the 12 Tracks!)
1. **Shrink CrazyGames Download & Initial Boot Payload (Current `dist/` raw assets):**
   - **Remove `public/art/thumbnail.jpg` (`834 KB`) from `dist/`**: Move it out of `public/art/` (e.g., into `docs/` or `assets-staging/`) so it isn't shipped inside `drift-delivery-3d-crazygames.zip`.
   - **Compress the 4 heaviest `.glb` models (`4.36 MB` combined right now):**
     - `traffic-rx7.glb` (`1,357 KB`), `garage-endurance-gt.glb` (`1,220 KB`), `garage-ae86.glb` (`910 KB`), `garage-gtr.glb` (`874 KB`).
     - Re-export via Blender 5.2 with **embedded textures resized to 512px WebP/JPEG** + **Draco or Meshopt / quantized mesh compression** (NEVER use destructive `DECIMATE`, which tears holes in Sketchfab meshes!) — target **<= 250–350 KB each** (`models/` total under ~2 MB, zip under **~2.0–2.5 MB**!).
   - **Strict Lazy-Loading on First Boot (`src/vehicleModels.ts`, `src/track.ts`, `src/traffic.ts`):**
     - On startup, **ONLY fetch the active player's equipped vehicle `.glb`** + **only the active map's 1 district facade WebP** (plus low-tier `-low.webp` on weak devices).
     - Do **NOT** preload the other 5 Garage vehicles until the player opens the Garage or clicks them.
     - Load traffic `.glb`s asynchronously **after** the first playable frame (`portalSdk.gameplayStart()`), starting with lightweight stylized fallback boxes or loading 1–2 lightweight traffic models first so time-to-first-frame on CrazyGames is **< 1.5s**!
2. **Weak-Device Auto-Detection & Dynamic 60 FPS Guard (`src/main.ts`, `src/track.ts`, `src/vfx.ts`):**
   - **Auto-detect weaker hardware** (currently `lowDetail` only activates via `?q=low`!):
     - Enable `lowDetail` automatically when `(navigator.hardwareConcurrency || 8) <= 4`, `(navigator as any).deviceMemory <= 4`, mobile/tablet UA, or software WebGL renderer (`SwiftShader` / `llvmpipe`).
     - Add a **runtime FPS watchdog** (if rolling 2-second average FPS < 45 while playing, silently step down to `lowDetail`: `pixelRatio = 1`, disable `sun.castShadow`, trim weather particle count & traffic cap).
   - **Cap Pixel Ratio:** Change `Math.min(dpr, 2)` → `lowDetail ? 1 : Math.min(dpr, 1.5)` (cuts GPU fragment fill by ~44% on Retina/HiDPI laptops & phones with virtually identical sharpness).
   - **Strict Draw-Call & Memory Budget Across 2–3 km Closed-Loop Circuits:**
     - Keep `renderer.info.render.calls < 90` even on the 3,144 m Mt. Fuji boss circuit: **1 merged mesh** for all 3D red-and-white apex curbs, **InstancedMesh** for all buildings, lanterns, trees, torii gates, props, and guardrails.
     - Tighten `camera.far` (`lowDetail ? 300 : 440`) and fog (`130 → 320`) so far-side road legs of closed circuits cull cleanly with minimal overdraw.
     - **Properly dispose** old `TrackWorld` geometries/materials/instanced meshes on every track switch so switching across all 12 maps never leaks GPU/VRAM on 4 GB Chromebooks or mobile Safari.
   - **Verify Performance in Browser Before Finishing:**
     - Log & verify `renderer.info.render.calls`, `renderer.info.render.triangles`, `renderer.info.memory.geometries`, initial network payload KB, and steady FPS on both normal and `?q=low` modes in headless Chrome / preview server.
