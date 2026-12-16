# Yeet & Upgrade: CrazyGames launch guide

Written 2026-12-11 from the official docs at docs.crazygames.com and the CrazyGames Developer Terms (dated 18 Aug 2025). Every rule was checked against the code.

**How CrazyGames launches a game, in short:**
1. You submit the game. A person reviews it.
2. If it's accepted, it goes into **Basic Launch**: it's live for 7–21 days with **ads switched off and no money paid**, and CrazyGames measures how players respond.
3. If the numbers are good, CrazyGames invites you to **Full Launch**. Ads switch on and you start earning.

**The two zips** (in this folder):

| Zip | Upload it for | What's different |
|---|---|---|
| `yeet-and-upgrade-crazygames-basic.zip` | **Basic Launch** (your first submission) | No ▶ AD buttons and no ad requests, because ads are off in Basic Launch. Super Coffee is sold for cash only. |
| `yeet-and-upgrade-crazygames.zip` | **Full Launch** (after the invite) | Rewarded and midgame ads on. |

Rebuild them with `VITE_ADS=off npm run package` (Basic) and `npm run package` (Full).

---

## 1. Compliance check

**Status key:**
- ✅ **Pass**: the code already does it.
- 🔧 **Fixed today**: the code didn't do it; it does now.
- ⚠️ **Gap**: still missing, and you decide.
- 👤 **Needs a human**: something only you can do or check (a device test, a form, art).

**Sources:** [intro](https://docs.crazygames.com/requirements/intro/), [technical](https://docs.crazygames.com/requirements/technical/), [gameplay](https://docs.crazygames.com/requirements/gameplay/), [ads](https://docs.crazygames.com/requirements/ads/), [account integration](https://docs.crazygames.com/requirements/account-integration/), [game covers](https://docs.crazygames.com/requirements/game-covers/), [quality](https://docs.crazygames.com/requirements/quality/), SDK [game](https://docs.crazygames.com/sdk/game/), [user](https://docs.crazygames.com/sdk/user/), [data](https://docs.crazygames.com/sdk/data/) and [video ads](https://docs.crazygames.com/sdk/video-ads/).

### 1a. Basic Launch: needed for the first submission

| # | Rule | Status | Notes |
|---|---|---|---|
| B1 | Total size ≤ 250 MB, ≤ 1,500 files, initial download ≤ 50 MB | ✅ | 675 KB in 10 files; the zip is 397 KB |
| B2 | Initial download ≤ 20 MB, to be allowed on the mobile homepage | ✅ | About 140 KB gzipped, plus 182 KB of skyline art fetched after boot |
| B3 | Relative paths only | ✅ | `base: './'`; `package.mjs` fails the build on an absolute path |
| B4 | If the SDK is in the game: send `gameplayStart` when the player can first play (it measures the initial download) | ✅ | Sent on the first launch. Nothing heavy loads before it |
| B5 | Works on Chrome and Edge. A game that runs badly on Safari gets switched off there | ✅ Chrome · 👤 Safari | Not tested on Safari or an iPhone yet |
| B6 | Runs smoothly on a 4 GB Chromebook, or it's switched off on ChromeOS | 👤 | Auto low-detail mode exists; no real-device test yet |
| B7 | Mouse, keyboard and touch all work (touch only if mobile is supported) | ✅ | Pointer events plus full keyboard controls |
| B8 | Playable in landscape on desktop | ✅ | |
| B9 | Mobile-only UI uses the SDK's device info, not touch detection | ✅ | The rotate card uses `systemInfo.device.type` |
| B10 | `user-select: none` on the body | ✅ | In `index.html` |
| B11 | iOS: resume the AudioContext on `touchend`/`click` | ✅ code · 👤 device | Listeners on the whole page. Check on a real iPhone |
| B12 | Works well in the CrazyGames app (full screen, safe areas) | 👤 | `viewport-fit=cover` is set; check the HUD corners on a notched phone in the QA tool |
| B13 | Readable at DPR 1 at every listed iframe size (821×462 up to 1920×1080, mobile 800×450, tablet 1080×607) | ✅ | Checked at 800×450 (the smallest) and 1280×720. Look at 821×462 and 907×510 once in the QA tool |
| B14 | Same physics at any refresh rate (144 Hz, 165 Hz) | ✅ | Fixed 120 Hz physics step |
| B15 | English is included; use the SDK `locale`, falling back to English | ✅ | en/es/pt/fr/de; language order: `?lang` → your pick → SDK locale → browser |
| B16 | No custom fullscreen button | ✅ | None |
| B17 | No cross-promotion, external links or app-store links | ✅ | None |
| B18 | Suitable for PEGI 12 (CrazyGames is for ages 13+) | ✅ · 👤 | Cartoon slapstick with no blood. You answer any age questions in the form |
| B19 | Original name, art and content | ✅ | All art is drawn in code or our own painted strips. The name isn't a generic word |
| B20 | No external ads; only CrazyGames SDK ads | ✅ | |
| B21 | With ads off (Basic Launch), the game must not freeze and must have **no ad buttons that do nothing** | 🔧 | Before: ▶ AD buttons showed until the first click failed, then hid. **Now** the Basic Launch zip has no ad buttons and makes no ad calls. The Full zip still hides them on `adsDisabled`/`adblock` |
| B22 | No external logins; guests and CrazyGames users both play as guests | ✅ | There are no accounts at all |
| B23 | Chat or user content needs moderation | ✅ n/a | None |
| B24 | Submit a description, controls, 3 cover images and preview videos | 👤 | Done: drafts in §2, covers and videos in `crazygames-upload` |
| B25 | Progress Save: pick "Yes, using the Data Module" in the form | 👤 | Without it, the Data module is off and saves fall back to local storage (still works, but they aren't linked to the account) |

### 1b. Full Launch: needed after the invite

| # | Rule | Status | Notes |
|---|---|---|---|
| F1 | SDK integrated; `gameplayStart`/`gameplayStop` on every start and break | ✅ | Start = launch; stop = run summary. The aim screen and shop count as a break between runs. If QA wants the aim screen counted as play, that's a small change |
| F2 | `loadingStart`/`loadingStop` (optional) | ✅ | |
| F3 | **Respect the SDK's `muteAudio` setting**, at start and when it changes; the in-game sound button can't override it | 🔧 | It was missing. Now read at boot, with a settings-change listener. It wins over the in-game sound button. Tested with the mock (`?cgmock=1&muteAudio=true`, `__cgMute()`) |
| F4 | `happytime()` only for real achievements, used sparingly | 🔧 | Before, it fired on almost every early run (each new record), sometimes 2–3 times per run. Now: at most once per run and once every 2 minutes. A promotion always gets it |
| F5 | New players land in gameplay at once (1 click at most) | ✅ | The first launch is the 10-second dream flight from the slingshot |
| F6 | Full visual QA | 👤 | In the QA tool |
| F7 | Midgame ads only at natural breaks, never on a navigation button (menu, settings, shop) | ✅ | Only after CLAIM on the run summary (a round transition); never from the shop |
| F8 | No ads before a reasonable amount of play | ✅ | First midgame ad needs 3+ runs, 3+ min and 150 s since the last ad |
| F9 | Pause and block input while an ad is requested or shown, until `adFinished`/`adError` | ✅ | `adBusy` blocks input; the loop pauses on `adStarted` |
| F10 | Mute when the ad **starts**, not when it's requested; unmute after | ✅ | |
| F11 | Handle `adError` (`unfilled`, `adCooldown`…) and carry on | ✅ | "No ad available right now" toast |
| F12 | Never chain ads | ✅ | A midgame ad never follows a rewarded ad within 150 s; the SDK has its own safeguards |
| F13 | Rewarded ads are optional; no level needs one | ✅ | |
| F14 | Rewarded ads not offered too often: use a timer, or hide the button | ✅ crate · ⚠️ 2× | The crate has a 3-minute cooldown. Super Coffee is once per run. **2× payout is offered on every summary of $25 or more.** CrazyGames' own guides recommend "double your coins" at the end of a round, but "too often" is QA's call. If they flag it, offer 2× at most every 3rd run |
| F15 | Ad button isn't misleading; "continue without the ad" is the same size and font | ✅ | CLAIM and 2× are the same size and font; CLAIM is the main colour |
| F16 | It's clear an ad will play | ✅ | "▶ AD" tag on every ad button |
| F17 | **An alternative to every ad reward** (e.g. buy it with coins) | ✅ coffee · ⚠️ crate | Super Coffee can be bought with cash. 2× has CLAIM as the no-ad choice. **The Mystery Crate has no cash option.** Selling a random-cash crate for cash would be gambling-like, so it's left for you to decide (see §2, step 12) |
| F18 | Show clearly that the reward was given; no reward on `adError` | ✅ | Toast or the crate reveal; `rewardedFailed()` gives nothing |
| F19 | Ad-blocked players play normally; a notice (not a popup) says what's off; no dead buttons | ✅ | `hasAdblock()` at boot hides the AD buttons, with a one-line notice |
| F20 | Banner rules | ✅ n/a | No banners |
| F21 | Progress linked to the CrazyGames account (the Data module is preferred) | ✅ code · 👤 form toggle | `src/save.ts`; old local saves are moved over once. Signing in reloads the game (the platform does this) |
| F22 | CrazyGames username/avatar; automatic login; no logout or external login | ✅ n/a | No in-game accounts. The leaderboard shows CrazyGames usernames when it's on |
| F23 | Privacy notice if you collect personal data beyond the SDK's | ✅ now · 👤 later | The leaderboard is off in both zips. **Before switching it on** (it sends the username and a user token to the studio server), add a one-line privacy notice and a privacy-policy link |
| F24 | Quality guideline: avoid keys the browser uses (Esc leaves fullscreen) | ✅ | Esc only closes the shop; U and Enter do the same |
| F25 | `reportGameCompletedPercentage` (optional SDK call) | – | Not used; not required |
| F26 | In-game purchases (Xsolla, invite only) | n/a | |

**What blocks submission now:** only the human items: the covers, the two videos, the form, and the device tests (B5, B6, B11, B12).

---

## 2. Publishing checklist

👤 = only you can do it (accounts, tax, payout, legal acceptance). 🤖 = I can do it or prepare it.

### Before you start
1. 👤 **Decide about exclusivity.** The Developer Terms (§5.5) give **+50% pay for the first 2 months after Full Launch** if the game is on no other *browser* game site in that time and is hosted by CrazyGames. Steam and the app stores don't count. This clashes with our "publish everywhere" plan. You can still publish everywhere *after* the 2 months.
   - **My recommendation: take it.**
     - **It costs nothing until Full Launch.** If Basic Launch fails, you're free at once.
     - **It lands on the best months.** A new game's traffic is highest in its first weeks (new games get an initial boost and a spot in the new-games carousel), so +50% applies to the months most likely to earn the most.
     - **Steam and the app stores aren't affected.**
     - **It fits the hedge.** Our hedge is several games on several portals. It was never one game everywhere on day one. Other studio games can go to other portals meanwhile.
   - **What it costs:** Yeet stays off other browser portals (itch.io, Poki, GameDistribution…) from now until 2 months after Full Launch. Don't upload `yeet-and-upgrade-web.zip` anywhere until then.
2. 👤 **Read the Developer Terms** before accepting them: [developer_terms_20250818.pdf](https://files.crazygames.com/documents/developer_terms_20250818.pdf).
   - **Pay** is worked out each month from the game's traffic and ad performance (§5.4). **No fixed revenue-share percentage is published.** A third-party guide quotes 60% for ads, but that figure was from a CrazyGames game-jam's terms, so don't rely on it.
   - You keep 100% ownership.
   - CrazyGames may use the game in its own promotion and may remove it at any time.

### Account and payouts (all 👤)
3. **Create the developer account** at [developer.crazygames.com](https://developer.crazygames.com/). The sign-up form isn't public, so I can't list its fields, and I didn't sign up for you.
4. **Billing** (Account → Billing; [payouts page](https://docs.crazygames.com/payouts/)). Four short steps that save as you go: Address, Tax details, Payment info.
   - **Who handles it:** payments go through **Tipalti**. Its wizard picks the right tax form for your country and for whether you're an individual or a company.
   - **Payment methods:** wire transfer, ACH, eCheck or PayPal (PayPal pays in USD), depending on your country.
   - **When it's needed:** you can choose "Hold payments" and finish it later. The FAQ also says payment setup must be done before submitting, so do it at the start.
   - **When money arrives:** you're paid monthly once the balance reaches **€100**; smaller amounts roll over to the next month.
     - The payouts page says NET 60, "typically by the 10th of the following month".
     - The Terms say invoices are due 30 days after they're issued, and advertisers pay CrazyGames 30–90 days after the month ends.
     - So expect the first money about 2–3 months after Full Launch.
   - **Taxes:** amounts include VAT where it applies, and each side pays its own taxes.

### Art and text for the submission
5. 👤🤖 **Three cover images** ([rules](https://docs.crazygames.com/requirements/game-covers/)).
   - **Sizes:** landscape 1920×1080 (16:9), portrait 800×1200 (2:3), square 800×800 (1:1).
   - **Look:** the three must look alike.
   - **Text:** only the game's title, in a bold stylised font. No "New", "Play" or other words.
   - **Not allowed:** borders, icons, store logos, blurry or pixelated images.
   - **Format and file size:** not stated on the page; PNG or high-quality JPG is safe.
   - **How:** use the README's Nano Banana prompt, then add the title "Yeet & Upgrade" in the Lilita One font. You generate the art in the Gemini app; I can crop it to the three sizes and add the title.
6. 👤🤖 **Two preview videos.**
   - **Length and size:** 15–20 s (longer is cut at 20 s), at most 50 MB each.
   - **Shapes:** both are required, landscape 1080p 16:9 and portrait 1080p 2:3. The page gives no pixel size for the portrait one; I'd read it as 1080×1620.
   - **Rules:** no sound, no fast-forward, no black bars, no mouse cursor, no "Play now" text, no logos.
   - **Opening:** start on the cover image.
   - **What to show:** the character improving over the run, e.g. a weak first flight, then upgrades, then a big flight into the Weekend.
   - **Tools:** Yeet has no hidden clip mode yet (other studio games do). I can add one (no UI, any aspect ratio) so you can screen-record clean footage.
  - **Trailer or gameplay?** A **gameplay highlight reel**, not a cinematic trailer.
    - **Where it plays:** silently, in a loop, when someone hovers over or looks at the thumbnail. It has to show what the game *is* in a few seconds.
    - **What the rules allow:** an animated video is fine only "as long as it represents the gameplay and is not misleading". The cover A/B guide also warns that a cover promising more than the game delivers draws the wrong players.
    - **What most web games do:** 6–10 quick cuts of real play, edited tightly, with no text, no menus and no cursor.
    - **Suggested cut for Yeet (about 18 s):**
      - 0–1 s: the cover image;
      - 1–3 s: drag back, the band stretches, his face panics;
      - 3–6 s: launch, rocket, smash through crates;
      - 6–9 s: a surprise (geese carry him, or the UFO);
      - 9–12 s: a PERFECT BOUNCE off a trampoline;
      - 12–16 s: a maxed-out flight soaring over Friday into the Weekend;
      - 16–18 s: the big crash and ragdoll tumble.

      That shows the "weak → strong" growth CrazyGames asks progression games to show.
7. 🤖 **Form text** (draft; edit freely):
   - **Title:** Yeet & Upgrade
   - **Description:** "Slingshot an office worker in a swivel chair out of Monday! Every flight earns cash. Spend it on a stronger rubber band, a rocket, tie wings and coffee, then fly further each time: past Tuesday, through the city, all the way to THE WEEKEND. Get promoted, start again on Monday, and fly on to the Airport, Holiday Island and finally Out of Office. Smash things, bounce on trampolines, ride geese and collect silly hats along the way."
   - **Controls:**
     - Mouse/touch: drag back and let go to launch; hold to fire the rocket; tap in the air for a Coffee Burst; hold for the parachute.
     - Keyboard: ↑/↓ to aim, hold Space to charge and release to launch, hold Space for the rocket; U for upgrades, M for mute.
   - **Orientation:** landscape. **Devices:** desktop and mobile.
   - **Languages:** English, Spanish, Portuguese, French, German.
   - **Multiplayer:** no.
   - **Progress Save:** **"Yes, using the Data Module from the CrazyGames SDK"**.
   - **Tags/categories:** choose from the portal's own list. Likely matches: Casual, Upgrade, Launch, Physics, Funny, Idle/Clicker. The docs publish no tag list or tag guide.
   - **Age:** fits PEGI 12.

### Upload, test and submit
8. 👤 The form takes no zip: drag in everything inside `crazygames-upload/game-files-v6` (the Basic zip, unzipped; refresh it after each rebuild) (Submit a game → developer.crazygames.com/games). The full list of form fields is behind the login; it wasn't checked.
9. 👤 **Test in the QA / Preview tool.** It runs the game exactly as on CrazyGames, checks the requirements and lets you try SDK features. Check:
   - **Saves:** save, reload, the progress is still there.
   - **Sign-in:** signing in reloads the game and keeps your progress.
   - **Sound:** CrazyGames' mute setting silences the game.
   - **Mobile:** the rotate card appears on a phone.
   - **Readability:** text reads well at 821×462 and on a notched phone.
   - **Console:** no errors.
10. 👤 **Submit.** Every game is reviewed by hand; no review time is published, and you get the answer by email.

### Basic Launch (7–21 days)
11. It ends when the game has been live **7+ days and has 500+ plays**, or after 21 days if it never reaches 500 plays. ([Basic Launch metrics](https://docs.crazygames.com/resources/basic-launch-metrics/))
   - **Scored on 4 numbers** (CTR was added for games starting on or after 23 Nov 2026):
     - average playtime: 10+ min is good;
     - Day-1 retention: 10–15% is strong;
     - conversion (a visit turning into 1+ min of play): 80%+ for top games;
     - click-through rate on the thumbnail: top 20% of Basic Launch games in the category.
   - **Dashboard:** updates daily; D1 retention appears a day later.
   - **Updates:** go live straight away, auto-approved.
   - **Restart:** you can restart Basic Launch **once**, within the first 7 days. Only the numbers after the restart count, so use it if a big fix lands early.
   - **Outcomes:**
     - all 4 numbers good: invited to Full Launch;
     - some good: you may be asked to improve and rerun;
     - most poor: you can only resubmit as a new game with big improvements.

### Full Launch
12. 👤 **Before uploading `yeet-and-upgrade-crazygames.zip`**, decide F14 and F17. My suggestion:
   - **2× payout (F14):** keep it on every summary; change it only if QA asks.
   - **Mystery Crate (F17):** keep it as an ad-only extra, since cash is earned just by playing. If QA rejects it, switch to a fixed, non-random reward that can be bought with cash.
13. 👤 Upload the Full zip and go through the full QA review. Ads and revenue start at Full Launch.
14. After Full Launch, A/B test covers in the Experiments tab ([guide](https://docs.crazygames.com/resources/artwork-experiments/)).
   - **Limits:** one test at a time, at most 2 starts a month, up to 14 days each.
   - **Duration:** run each test at least 7 days.
   - **Review:** CrazyGames takes up to 5 business days to approve the winner.
15. 👤 Payouts: see step 4.

---

## 3. Tips to do well (most important first)

**1. Covers decide the new 4th metric (CTR).**
- **Advice:** CrazyGames ([metrics](https://docs.crazygames.com/resources/basic-launch-metrics/), [covers](https://docs.crazygames.com/requirements/game-covers/)) asks for:
  - one clear focal point (the main character);
  - the title in a bold stylised font;
  - a genre you can read at a glance;
  - something more creative than a screenshot;
  - a cover that never promises what the game lacks.
- **Yeet today:** the README thumbnail prompt has the screaming intern flying above a snapped slingshot (good), but **no title**.
- **Change:**
  - Add "Yeet & Upgrade" in big Lilita One.
  - Check it still reads at about 320×180.
  - Make a second version (e.g. the intern on a rocket vs. riding geese) ready for the first A/B test after Full Launch ([experiments](https://docs.crazygames.com/resources/artwork-experiments/): change one big thing; a cover with higher CTR but worse playtime is attracting the wrong players).

**2. Playtime: get each visit past 10 minutes.**
- **Benchmarks:** 10+ min per play for successful games; the top hypercasual games average 8.6 min, the top clickers 15 min ([hypercasual](https://docs.crazygames.com/resources/monetizing-hypercasual-io/), [clicker](https://docs.crazygames.com/resources/monetizing-clicker/)).
- **Yeet today:** `npm run tune` reaches Wednesday at about 2.8 min, Thursday at 6.4, Friday at 14 and the Weekend at about 20–22 min. There are about 50 minutes up to CEO.
- **Risk:** the Thursday → Friday stretch takes about 8 minutes, right where a 10-minute session would end.
- **Done (2026-12-11):** added a **$400 Bonus milestone at 2,150 m** and moved the $1.2K Bonus from 2,500 to 2,600 m.
  - **Result:** the sim now has goals at 6.4 → 8.2 → 11.2 → 14.0 minutes (the longest wait in that stretch is 3 minutes, down from 4.8). The time to the Weekend is unchanged (21.9 min).
  - **Old saves:** fixed once on load (`msV`), so no one gets a milestone twice.
- **Still to do:** watch the dashboard's 1/3/5/10-minute funnel to see where real players actually stop.

**3. Day-1 retention (10–15% is strong; clickers average 6.6%).**
- **Advice:** meaningful progression, daily hooks, saved progress, no bugs ([metrics](https://docs.crazygames.com/resources/basic-launch-metrics/)).
- **Yeet today:**
  - Daily Paycheck with a 7-day calendar and Sick Days;
  - challenges with exclusive hats;
  - weekly leaderboard (off for now);
  - Data-module save;
  - zone-email teasers.
- **Done (2026-12-11):** once a session, from the 5th run on, the summary shows "📅 Come back tomorrow: Day N Paycheck, $X!".
  - This matters most for brand-new players. They get no paycheck on day one, so before this they never learned one was waiting; now they're told "Come back tomorrow for your first Paycheck".
  - Translated into all 4 languages.
- **Still to do:** switch on the leaderboard once it's deployed (with the privacy notice from F23).

**4. Conversion (target 80%+): already strong; protect it.**
- **Advice:** load in under 10 s, keep the build under 20 MB, playing within seconds ([metrics](https://docs.crazygames.com/resources/basic-launch-metrics/), [loading](https://docs.crazygames.com/resources/getting-to-the-first-frame/)). CrazyGames' marketing VP also says a small initial download matters most on the web ([Unity, Jul 2025](https://unity.com/resources/fundamentals-for-launching-and-operating-web-games)).
- **Yeet today:** about 140 KB gzipped, lands on the slingshot, 10-second dream intro, starter course.
- **Change:**
  - Don't add heavy art to the startup load. More painted zones are fine, since they load lazily.
  - Make sure the "drag back" hint shows within 2 seconds on a first visit.

**5. Use Basic Launch to iterate fast.**
- **How it works:** updates go live straight away, and you get one restart within the first 7 days ([FAQ](https://docs.crazygames.com/faq/), [metrics](https://docs.crazygames.com/resources/basic-launch-metrics/)). The same Unity piece advises frequent small updates and testing the core loop before adding ads ([Unity](https://unity.com/resources/fundamentals-for-launching-and-operating-web-games)).
- **Change:** check the dashboard daily. Ship fixes in the first 3–4 days. Restart only after a clear, big improvement.

**6. Ads after Full Launch: placement over volume.**
- **Advice:** ([ad guide](https://docs.crazygames.com/resources/ad-monetization-guide/), [rewarded](https://docs.crazygames.com/resources/rewarded-ads-deep-dive/), [midgame pacing](https://docs.crazygames.com/resources/midgame-ads-pacing/))
  - Midgame ads bring 40–60% of earnings in casual games.
  - The SDK already limits midgame ads to one every 3 minutes, so you can request one at every natural break.
  - Hold the first one until 3–5 minutes of play.
  - Rewarded ads should name the reward, scale with progress, and sit where players look (game over, shop, a menu button that lights up).
- **Yeet today:**
  - 2× payout on the summary;
  - a crate scaled to 60% of the cheapest upgrade;
  - Super Coffee;
  - midgame only after 3 runs, 3 min and a 150-second gap (stricter than needed).
- **Changes:**
  - **a) Midgame timing: no change needed.** On a closer look, the SDK already counts rewarded ads toward its 3-minute midgame pause, so our 150-second gate never blocks an ad the SDK would have shown. Removing it would change nothing.
  - **b) "Out of cash" moment: done (2026-12-11, Full zip only).**
    - **What:** when an upgrade is just out of reach and the crate is ready, the shop says "👛 Only $11 short of Coin Purse! Any crate covers it."
    - **When:** only when the crate's *smallest* prize covers the gap, so the line is always true.
    - **Why not a second ad button:** two ad buttons in the shop could look "too aggressive" to QA, so this points at the existing crate (same 3-minute cooldown) instead.
  - **c) Not done yet:** a once-a-day "Daily free crate" button that lights up on the aim screen. The clicker page calls welcome-back bonuses one of the best-converting placements. Try it after Full Launch.
  - **Watch:** retention at the run where the first midgame ad appears. If it drops, move the ad rather than cut ads.

**7. Name, tags, description.**
- **Advice:** the name and images must match the game; avoid generic names; don't change the genre after submitting ([quality](https://docs.crazygames.com/requirements/quality/)). There is no official tag or description guide.
- **Yeet today:** a distinctive name.
- **Change:** put the game loop in the description's first sentence ("slingshot, earn, upgrade, fly further"). Choose upgrade/launch-style tags so it shows up next to similar games.

**8. Seasonal timing and cover refreshes.**
- **Advice:** updating an older game's cover gives traffic spikes; tie updates to new content or seasons, and don't update too often ([covers](https://docs.crazygames.com/requirements/game-covers/)).
- **Yeet today:** the December theme runs until Jan 6.
- **Change:**
  - If Basic Launch starts in December, the snow and Santa hat help.
  - After Full Launch, plan one cover or content refresh per new zone painting or season, roughly monthly. That cadence is my suggestion; CrazyGames gives no number.

**About outside sources:** I found no developer postmortem with real CrazyGames Basic Launch numbers. The only reputable outside piece was Unity's [5 fundamentals for launching and operating web games](https://unity.com/resources/fundamentals-for-launching-and-operating-web-games) (July 2025, quoting CrazyGames' VP of marketing). The rest of this section comes from CrazyGames' own guides.

---

## Summary

**Blocks Basic Launch (all yours):**
1. the developer account and billing;
2. the 3 covers with the title;
3. the 2 preview videos (16:9 and 2:3, 15–20 s, silent);
4. the form, with Progress Save = Data Module;
5. a quick device check (Safari/iPhone, a 4 GB Chromebook or a weak laptop, a notched phone) in the QA tool.

The code is ready; the Basic zip has no ad buttons.

**Blocks Full Launch:**
1. good Basic Launch numbers and CrazyGames' invite;
2. your call on the 2× frequency (F14) and the crate's cash alternative (F17);
3. the privacy notice before the leaderboard goes on (F23);
4. the full QA review of the Full zip.

**Top 5 tips:**
1. Put the title on a bold, single-subject cover (CTR now counts).
2. ✅ Smoothed the Thursday → Friday stretch with a mid-goal; now watch minutes 6–10 in the dashboard.
3. ✅ Tomorrow's paycheck is teased on the summary; still to do: switch on the weekly leaderboard.
4. Ship fixes in the first days of Basic Launch and keep the one restart for a big fix.
5. ✅ Shop "only $X short, a crate covers it" prompt (Full zip). Midgame pacing needed no change.
