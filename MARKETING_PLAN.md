# Marketing plan: ads and short videos (notes, 2026-12-10)

**Status:** ideas, not started. Building and shipping come first. Marketing comes after (see PUBLISHING_RESEARCH.md for where games ship).

**Evidence quality:** the cost figures are rough industry ranges from general knowledge, not looked up. They vary a lot by country, genre and year. Check current numbers before spending money.

## 1. Paid ads: not yet

**Verdict:** starting is cheap (most platforms allow $5–10/day), but for free web games ads usually lose money. Ads only pay off when a player earns more than they cost to get.

| | Rough cost per player | What a player usually earns |
|---|---|---|
| Mobile install, US/EU | ~$0.50–$3+ | a few cents to ~$0.20 from in-game ads |
| Mobile install, cheaper countries | ~$0.05–$0.30 | less, since ads there pay less too |
| Web click to a portal game | ~$0.05–$1 | a fraction of a cent to a few cents (portal ad share) |

Studios that profit from ads have games people play for weeks, or games with in-app purchases.

**Where we would run them, if ever:**
- **Meta (Facebook/Instagram):** the usual place to test game ads with short gameplay videos.
- **TikTok Ads:** cheap reach; casual and tower defense clips fit.
- **Google Ads app campaigns:** for the Play Store build (spreads ads over Search, YouTube, Play).
- **Apple Search Ads:** for an iOS build; shows in App Store search.
- **AppLovin, Unity Ads, ironSource:** ad networks inside other mobile games. Where most mobile game ad spend goes, but they need bigger budgets.
- **Reddit Ads:** target specific subreddits (tower defense, strategy).

**The one paid test that may be worth it later:** run the same $50–100 on TikTok or Meta for each of the two tower defense games. Compare clicks and how long players stay. Try the free version first (section 3).

**Not the same thing:** showing ads *inside* our games costs nothing. Portals pay through their own SDK. App builds would use something like AdMob or AppLovin MAX.

## 2. Free channels first

1. **Portal featuring.** Being featured on CrazyGames or Poki beats a small ad budget, at no cost.
2. **Short videos.** One studio account posting gameplay clips (section 3).
3. **Player communities.** r/WebGames, r/IndieGaming, itch.io devlogs, Discord servers.

## 3. Short-video account

**Why it works:** TikTok, YouTube Shorts and Instagram Reels show a new account's videos to strangers based on how people react, not on follower count. A zero-follower account can still reach 100k people with one clip.

**The real cost is time:** roughly 3–5 clips a week for 2–3 months before judging. Most clips flop and a few hit, with no way to know which in advance. People quit because making clips by hand gets tedious. Clip mode (section 4) is the fix.

**Setup:**
- **One studio account, not one per game.** Every game adds to the same audience; followers from game 1 see game 2.
- **Post each clip in three places:** TikTok, YouTube Shorts, Instagram Reels.
- **Mix two kinds of video:**
  - Gameplay: "can you beat this wave?", chain explosions, last-second saves.
  - Developer story: "I made a tower defense game in 2 weeks". For indie developers these often beat raw gameplay. No need to show your face.
- **Hook in the first second.** Open on the explosion, then explain.
- **Music:** use each platform's built-in library. Copyrighted songs can get a video muted or removed.

**Start before launch.** Posting while building means an audience on launch day. It also tests the tower defense hedge for free: post clips of both games and see which one people react to more.

## 4. Clip mode: standard feature in every game

Every game gets a hidden clip mode, built in while the game is made (cheap now, annoying to add later):
- **No UI:** menus, buttons and HUD hidden.
- **Vertical 9:16 framing** for TikTok, Shorts and Reels.
- **Scripted dramatic moments:** e.g. a huge enemy rush wiped out in a chain of explosions at the last second.
- Goal: recording a clip takes minutes, not an hour of staging.
- Hidden from players: reached only by a dev flag or URL parameter, and never shown in portal builds' menus.
