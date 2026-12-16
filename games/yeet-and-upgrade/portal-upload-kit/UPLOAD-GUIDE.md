# Yeet & Upgrade — Multi-Portal Upload Kit

All ready-to-upload ZIPs live in `../dist-portals/` (rebuilt via `npm run package:all`).
All icons, covers, and 1920×1080 gameplay screenshots live right in this folder (`portal-upload-kit/`).

---

## Ad Rules Verification (Zero Risk!)
| Build ZIP | Ads Inside ZIP? | Ad Placements Included |
| :--- | :--- | :--- |
| `yeet-and-upgrade-playgama.zip` | **YES** (Playgama Bridge v2) | Midgame interstitial (after 3+ runs & 3+ min, 150s cooldown), optional Rewarded 2× Cash, Mystery Crate (3-min cooldown), Super Coffee |
| `yeet-and-upgrade-gamepix.zip` | **YES** (GamePix v3 + `updateScore`) | Same 4 placements |
| `yeet-and-upgrade-gamedistribution.zip` | **YES** (after adding `gameId`) | Same 4 placements |
| `yeet-and-upgrade-lagged.zip` | **YES** (after adding IDs) | Same 4 placements |
| `yeet-and-upgrade-y8.zip` | **YES** (after adding IDs) | Same 4 placements |
| `yeet-and-upgrade-gamemonetize.zip` | **Interstitial only** (auto-hides rewarded buttons via `hasRewardedAds`) | Midgame interstitial only |
| `yeet-and-upgrade-itch.zip` | **OFF** (`VITE_ADS=off`) | Zero ad buttons, zero SDK |
| `yeet-and-upgrade-crazygames-basic.zip` | **OFF** (`VITE_ADS=off`) | Zero ad buttons (CrazyGames Basic Launch rule B21) |
| `yeet-and-upgrade-crazygames.zip` | **YES** (Full Launch only — after CrazyGames invite) | Same 4 placements |

---

## Ready-to-Upload Portal Order (Start Today!)

### 1. Playgama (Highest Leverage — 1 Upload → 25+ Portals incl. Playhop, MSN Games, Yandex, YouTube Playables)
- **URL:** https://playgama.com/developers
- **ZIP:** `dist-portals/yeet-and-upgrade-playgama.zip` (`1.4 MB`)
- **Icon:** `icon-512x512.png` · **Cover:** `cover-landscape-1920x1080.png` · **Screenshots:** `screenshot-01.png` – `screenshot-05.png`

### 2. GamePix (B2B & Partner Syndication Network)
- **URL:** https://partners.gamepix.com/
- **ZIP:** `dist-portals/yeet-and-upgrade-gamepix.zip` (`1.4 MB`)
- **Icon:** `icon-512x512.png` · **Cover:** `cover-landscape-1920x1080.png` · **Screenshots:** `screenshot-01.png` – `screenshot-05.png`

### 3. Zero-Wait Live Portals (Instant Traffic & Feedback — Use `yeet-and-upgrade-itch.zip`)
- **itch.io:** https://itch.io/game/new → Kind: HTML → Upload `dist-portals/yeet-and-upgrade-itch.zip` → Check *"This file will be played in the browser"* → Cover: `cover-itch-630x500.png`
- **Newgrounds:** https://www.newgrounds.com/projects/games/new → Upload `dist-portals/yeet-and-upgrade-itch.zip`
- **Game Jolt:** https://gamejolt.com/dashboard/games/add → Upload `dist-portals/yeet-and-upgrade-itch.zip`
- **Opera GX:** https://create.gx.games/ → Upload `dist-portals/yeet-and-upgrade-itch.zip`

### 4. ID-Based Syndicators (Create Draft → Paste IDs into `portals.json` → Run `npm run package:all`)
- **GameDistribution (2,000+ portals):** https://developer.gamedistribution.com/ → `gamedistribution.gameId`
- **Lagged (50% AdSense rev-share):** https://lagged.dev/ → `lagged.devId` + `lagged.publisherId`
- **Y8 (50% net rev-share):** https://www.y8.com/upload → `y8.appId` + `y8.gameId`
- **GameMonetize (45% net rev-share):** https://gamemonetize.com/ → `gamemonetize.gameId`

---

## Copy-Paste Listing Text

- **Title:** Yeet & Upgrade: Escape Monday
- **Tagline (≤ 120 chars):** Slingshot an intern out of Monday, upgrade rockets & gear, and fly all the way to the Weekend!
- **Full Description:**
  Slingshot an office intern in a swivel chair straight out of Monday! Every launch earns cash — spend it on a stronger rubber band, rocket fuel, tie wings, coffee bursts, golden parachutes, and wacky launchers & rides to fly farther every single run. Blast past Tuesday, smash water coolers and TNT, bounce off trampolines, ride surprise geese and UFOs, pick permanent build perks in each new zone, and get promoted from Intern to CEO on your way from THE WEEKEND all the way to OUT OF OFFICE in space!
- **Controls:**
  - **Mouse / Touch:** Drag back and release to launch · Hold in mid-air to fire Rocket (or glide with Parachute) · Tap for Coffee Burst
  - **Keyboard:** `Up / Down` to aim · Hold & release `Space` to launch · Hold `Space` for Rocket · `U` for Upgrades · `M` for Mute
- **Languages:** English, Spanish, Portuguese, French, German
- **Orientation:** Landscape (Desktop & Mobile)
- **Tags:** Launch, Upgrade, Physics, Ragdoll, Casual, Funny, Arcade, Idle
