# Quick Games Studio

A lean, reusable indie game factory built for shipping **fast, funny, high-retention web games** to **CrazyGames**, **Poki**, and **itch.io**.

## Structure

```text
quick-games-studio/
├── HIT_PLAYBOOK.md      # CrazyGames & Poki KPI targets, 7 design laws & 10-point scorecard
├── shared/              # Zero-dependency TypeScript modules shared by every game
│   ├── portalSdk.ts     # Unified CrazyGames SDK v3 / Poki SDK / local dev bridge
│   ├── storage.ts       # Iframe-safe localStorage persistence helper
│   ├── audioJuice.ts    # Zero-KB Web Audio comedic & combo SFX synthesizer
│   └── gameJuice.ts     # Hit-stop, screen shake, floating popups & spring curves
└── games/               # Each game lives in its own self-contained Vite folder
```

## Non-Negotiable Shipping Rules
1. **Initial load ≤ 20 MB** (fast C2P + eligible for mobile homepage placement).
2. **60 FPS on 4 GB Chromebooks & mobile browsers** (Canvas 2D or lean WebGL2).
3. **3-second onboarding** — drop straight into live gameplay with zero text walls.
4. **≤ 0.4s retry loop** — hilarious fail → instant try again.
5. **Thumbnail-first CTR** — design a bold, high-contrast, zero-tiny-text Nano Banana 3 thumbnail *before* polishing levels.
6. **Desktop + Touch parity** — every game supports keyboard/mouse AND touch seamlessly.
