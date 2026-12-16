# Where We Can Publish, Monetize & Distribute (Studio Guide, updated 2026-12-16)

**Evidence quality:** facts marked **[official]** come from the platform's own docs/terms. Facts marked **[3rd-party]** come from developer guides or community reports; verify contract terms before signing exclusivity.

---

## 0. The Exclusivity Rule (Read Before Uploading)

- **Poki** defaults to **web-browser exclusivity (typically 5 years)** for ongoing revenue share (~50% on Poki traffic, 100% on your own direct traffic). Non-exclusive titles are usually rejected or offered a flat one-time fee instead of rev-share. **[official + 3rd-party]**
  - *Exclusivity scope:* browser gaming sites only — Steam, iOS, and Android apps remain allowed. **[official]**
- **CrazyGames** is **non-exclusive by default**. A game already live on other portals or app stores can still be published and earn rev-share. **[official]**
  - *Optional 50% boost:* Opting into **2 months of browser-only exclusivity** after Full Launch increases ad rev-share by **50%** during that window. Read the Developer Terms PDF before opting in if the game was previously live on other browser portals — if you want that boost cleanly, hold a title exclusive for CrazyGames or take it down everywhere else before Full Launch. **[official + 3rd-party]**
- **Studio strategy:**
  1. **Flagship / Poki candidates:** Hold back your highest-polish original title and pitch **Poki first** before putting it on any other web portal.
  2. **Non-exclusive catalog (e.g., `yeet-and-upgrade`):** Don't sit idle waiting on slow review queues. Distribute simultaneously across **Playgama**, **GamePix**, **Lagged**, **GameDistribution**, **Y8**, **GameMonetize**, and **itch.io / Newgrounds / Game Jolt** right away to get metrics, feedback, and early revenue.

---

## 1. Tier 1 — Direct High-Traffic Web Portals (Same HTML5/Vite Codebase)

| Platform | Revenue / Split | Review Wait | Exclusivity | ID Needed Before Zip? | Notes |
|---|---|---|---|---|---|
| **CrazyGames** | Ad rev-share (€100 min, monthly) **[official]** | Basic Launch: days; Full Launch: 1–3+ wks | Optional (2-mo +50% boost) | No | Basic Launch (7–21 days, ads off) → Full Launch (SDK ads on). Rejects clones/unoriginal games. **[official]** |
| **Poki** | ~50% Poki traffic / 100% own traffic **[official + 3rd-party]** | 1–2 wk final review; 2–3 mo to full launch **[official]** | **Yes (web-exclusive)** for rev-share | No | Highest web payout ceiling. ~8 MB initial load target; Player Fit & Web Fit playtests. |
| **Yandex Games / Playhop** | Ads + IAP (\$150 / €100 min) **[official]** | **3–7 days** (self-serve) **[official]** | Non-exclusive | Via Playgama Bridge or direct Yandex SDK | Huge traffic (CIS + global via Playhop). International payouts go through UAE entity (Direct Cursus Technology) via SWIFT/Payoneer — confirm your bank supports it, OR reach both via **Playgama** (PayPal/Wise/bank). |
| **Lagged** | **50% rev-share** via Google AdSense **[official]** | Fast (days) | Non-exclusive | **Yes** (`devId`, `publisherId`) | Underrated for quick arcade/casual games. Lightweight JS SDK (`lagged.js`), fast AdSense payouts. |
| **Y8** | **50% net ad rev-share** **[official + 3rd-party]** | Days–1 wk | Non-exclusive | **Yes** (`appId`, `gameId`) | Upload free at `y8.com/upload`; create studio for rev-share. Rejects templated duplicates. Uses Minimal SDK 2.0 (`y8.min.js`). |
| **Kongregate** | Up to **70% net rev-share** ("Welcome Back" program) **[official]** | Varies | Non-exclusive | Kongregate API (optional for ads) | Ads + virtual goods; best for strategy, idle, upgrade/progression games (e.g., `merge-defense`, `yeet-and-upgrade`). |
| **Coolmath Games** | Custom rev-share or upfront license **[3rd-party]** | Pitch / curated | Negotiated | N/A (direct pitch) | Huge school/desktop traffic for clean, family-friendly puzzle/skill/logic games. |
| **Opera GX (`gx.games`)** | Quest/Pixel engagement + Stripe payouts **[official]** | Fast | Non-exclusive | No (clean web ZIP) | Free, built into Opera GX gamer browser sidebar (Gen Z audience). |

---

## 2. Tier 2 — HTML5 Aggregators / Syndicators (1 Upload → 25 to 2,000+ Portals)

Best way to spread eggs across many baskets without managing 20 dashboards:

| Aggregator | Revenue / Split | Distribution Reach | ID Needed Before Zip? | Notes |
|---|---|---|---|---|
| **Playgama** (+ **Playgama Bridge SDK v2**) | ~50% on Playgama/iframe; **70%–90% tiered** on partner networks (\$100 min via PayPal/Wise/bank/crypto) **[official]** | **25+ major platforms** incl. **MSN Games, Playhop, Yandex, YouTube Playables** | **No** (uses `playgama-bridge-config.json`) | Highest-leverage first integration. One Bridge SDK automatically maps ads & lifecycle events across all partner platforms. |
| **GamePix** | **50% net ad rev-share** (€100 min) **[official]** | Large B2B media & portal partner network | **No** (`gamepix.sdk.js` v3) | Non-exclusive; handles hosting & partner syndication automatically. |
| **GameDistribution** (Azerion) | Tripartite split (Dev / Host Site / GD) **[official]** | **2,000+ web publishers** (incl. Silvergames, Agame, media sites) | **Yes** (`gameId` from GD dashboard) | Huge long-tail traffic across international browser arcades. |
| **GameMonetize** | **45% net ad rev-share** (NET 30) **[official]** | Thousands of smaller HTML5 arcades | **Yes** (`gameId` from GM dashboard) | Fast/easy approval. Interstitial banner SDK only (no rewarded video callback — our SDK auto-hides rewarded buttons). |

> **Engineering rule:** Never bundle two portal SDKs in the same ZIP, and never leave another portal's branding or external links inside a portal build. Our build pipeline injects exactly one SDK per ZIP.

---

## 3. Tier 3 — Embedded Super-App Platforms (Same HTML5/WebGL Codebase)

- **YouTube Playables:** Instant HTML5/WebGL games inside YouTube mobile & desktop, monetized via Google pre-roll, interstitial, and rewarded ads. Gated via Developer Portal application **or** accessible via partners like **Playgama**. **[official]**
- **Facebook / Meta Instant Games:** 250M+ MAU (older casual demographic); ~70% ad rev-share via Meta Audience Network (rewarded video + interstitials). **[3rd-party]**
- **Discord Activities (Embedded App SDK):** Open to indie developers. Best for games with social/multiplayer/party hooks; monetizes via native Discord IAP/SKUs/subscriptions (no ad network). **[official]**
- **Telegram Mini Apps (TMAs):** 1B+ user ecosystem, fast launch. Monetizes via **Adsgram** (rewarded/interstitial ads) and **Telegram Stars** (IAP). Requires social/viral sharing loops for discovery. **[3rd-party]**
- **TikTok Mini Games:** Massive algorithmic discovery for short-burst visual/funny games, though heavier onboarding/runtime requirements. **[official]**

---

## 4. Tier 4 — UGC Platforms (Full Engine Rewrite Required)

Neither Roblox nor Fortnite runs HTML5/TypeScript builds. Only pursue these as a separate R&D track or to port a **web-validated hit** that shines in 3D multiplayer:

| Platform | Engine / Language | Effective Dev Cut | Requirements & Realities |
|---|---|---|---|
| **Fortnite (UEFN)** | Unreal Engine 5 + **Verse** | **Engagement Pool:** 40% of Fortnite net revenue shared by playtime/retention.<br>**In-Island Sales:** **100% of V-Bucks value through Jan 31, 2027**, then 50% (~37% retail). **[official]** | Must be **18+** for Fortnite Developer Program + UEFN activity criteria. Better economics than Roblox right now; great fit for 3D comedy/action/party concepts, though Discovery algorithm fluctuates. |
| **Roblox** | Roblox Studio + **Luau** | **~25%–28%** of player cash spend via DevEx (30,000 earned Robux min to cash out). **[3rd-party]** | Low barrier to build, huge young audience, brutal power-law economy (median DevEx earner ~\$1,500/yr). Requires social/progression live-ops rather than quick single-player loops. |

---

## 5. Tier 5 — Zero-Wait Community Portals & Native Storefronts

- **itch.io (90/10 default), Newgrounds, Game Jolt:** Zero wait time, minimal ad income, great for instant player feedback, telemetry, and building a studio portfolio while waiting on Tier 1/2 reviews. Build with `PORTAL=itch` (ads automatically turned off so players never see dead ad buttons).
- **Steam (\$100/game, 70/30 split):** Strong option if a web hit proves high retention and can be expanded into a \$2.99–\$4.99 downloadable game. Does not conflict with CrazyGames or Poki web exclusivity.

### Turning Web Games into Native Apps

| Store | Cost | Gatekeeping | Wrapper |
|---|---|---|---|
| **Microsoft Store** | **Free** for individuals (ID + selfie check) **[official]** | Review typically 24–48 h **[official]** | PWABuilder packages the web game **[official]** |
| **Google Play** | \$25 one-time **[3rd-party]** | New personal accounts: **12 testers opted in for 14 continuous days** before production access **[3rd-party]**. Company accounts exempt. | Capacitor or TWA (Trusted Web Activity) |
| **Apple App Store** | **\$99/year**; apps removed if you stop paying **[official]** | Guideline 4.2: must be more than a repackaged website; reviewers test offline (Airplane Mode). Bundle assets inside app. **[3rd-party]** | Capacitor + Xcode (Mac or cloud Mac) |

- **Repetitive content / spam rules:** Google Play and Apple (4.3) ban reskins / highly similar apps. Only wrap distinct, standout hits.
- **App monetization gap:** Portal web SDK ads don't run inside native apps; app builds need AdMob or a paid/IAP model + a privacy policy URL.

---

## 6. Studio Multi-Portal Packaging Workflow

Every game using [shared/portalSdk.ts](file:///c:/dev/quick-games-studio/shared/portalSdk.ts) can build clean, single-SDK ZIPs via [scripts/package-game.mjs](file:///c:/dev/quick-games-studio/scripts/package-game.mjs).

### Ready-to-Upload Builds (No Portal IDs Needed)
From any game folder (e.g., `games/yeet-and-upgrade/`):
```powershell
# Build all ready-now portals into dist-portals/
npm run package:all

# Or build one specific portal:
node ../../scripts/package-game.mjs --portal playgama
node ../../scripts/package-game.mjs --portal gamepix
node ../../scripts/package-game.mjs --portal itch
node ../../scripts/package-game.mjs --portal crazygames
node ../../scripts/package-game.mjs --portal crazygames --basic
node ../../scripts/package-game.mjs --portal poki
```

### Portals That Need an ID After Creating the Draft Listing
1. Create the game draft on the portal dashboard to get its ID(s).
2. Paste the ID(s) into `games/<slug>/portals.json`:
   ```json
   {
     "gamedistribution": { "gameId": "YOUR_GD_GAME_ID" },
     "lagged": { "devId": "YOUR_DEV_ID", "publisherId": "YOUR_PUB_ID" },
     "y8": { "appId": "YOUR_Y8_APP_ID", "gameId": "YOUR_Y8_GAME_ID" },
     "gamemonetize": { "gameId": "YOUR_GM_GAME_ID" }
   }
   ```
3. Run:
   ```powershell
   node ../../scripts/package-game.mjs --portal gamedistribution
   node ../../scripts/package-game.mjs --portal lagged
   node ../../scripts/package-game.mjs --portal y8
   node ../../scripts/package-game.mjs --portal gamemonetize
   ```
   *(Running `npm run package:all` automatically builds any of these whose IDs are filled in `portals.json` and skips the ones still blank.)*

---

## 7. Sources
- CrazyGames FAQ & requirements: https://docs.crazygames.com/faq/ , https://docs.crazygames.com/requirements/intro/ , https://docs.crazygames.com/requirements/quality/
- Poki quality guidelines & SDK: https://sdk.poki.com/poki-quality-guidelines , https://sdk.poki.com/requirements
- Playgama Bridge SDK v2 docs: https://wiki.playgama.com/playgama/bridge-sdk , https://github.com/Playgama/bridge
- GameDistribution HTML5 SDK: https://github.com/GameDistribution/GD-HTML5
- GamePix SDK v3: https://docs.gamepix.com/
- Lagged HTML5 SDK: https://lagged.dev/
- Y8 Minimal SDK 2.0 & upload: https://www.y8.com/upload , https://cdn.y8.com/minimal-sdk/2-0/y8.min.js
- GameMonetize HTML5 SDK: https://github.com/GameMonetize/SDK-HTML5
- Fortnite UEFN Creator Economy: https://create.fortnite.com/
- Microsoft Store free individual registration & PWA: https://blogs.windows.com/windowsdeveloper/2025/09/10/free-developer-registration-for-individual-developers-on-microsoft-store/ , https://learn.microsoft.com/en-us/microsoft-edge/progressive-web-apps/how-to/microsoft-store
- Google Play spam / repetitive content: https://support.google.com/googleplay/android-developer/answer/9899034
- Apple Developer Program fee: https://developer.apple.com/support/fee-waiver
