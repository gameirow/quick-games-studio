# What keeps players coming back: sound, music, effects, rewards (research notes, 2026-12-10)

Written for Yeet & Upgrade but it applies to every studio game. **Evidence quality:** the peer-reviewed findings are marked **[study]**. Everything else is practitioner advice or industry claims without published data. Treat the latter as ideas to A/B test, not facts.

## 1. Visual effects ("juice")
- **[study] Moderate effects beat none and extreme.** Kao (2020, *Entertainment Computing*, 3,018 players) tested four versions of a game with no, medium, high and extreme effects. Medium and high gave the longest play time, the best player experience and motivation, and the best performance. Both **no** effects and **extreme** effects were significantly worse.
  - **Lesson:** a hit, a landing or a pickup should always get a visible reaction. Don't stack every effect on every event. Big moments (a new zone, a record, a promotion) get the strongest effects; routine events get small ones.
- **[study] Effects work best when they reflect what the player did.** A CHI 2024 follow-up (Kao and others) found that amplified feedback can *reduce* motivation when it blurs the player's sense of control. Players played longer when the feedback varied and matched their success.
  - **Lesson:** a PERFECT launch, bounce or burst should look and sound clearly better than a normal one. Random fireworks that aren't tied to the player's actions don't help.
- **[study] Visual effects alone can be weak.** In a small Breakout study (38 players), more or less visual juice alone made no measurable difference. Feedback that combined senses (in that study, vibration) did.
  - **Lesson:** pair every important visual with a sound, and use phone vibration where the platform allows it.
- **[study] Survey caution:** heavy effects can hide which events actually matter in the game. Keep gameplay-critical things (the trampoline, the mud, the boost pad) readable through the effects.

## 2. Sound effects
- **[study] Avoid repetition fatigue.** Game audio research finds audio immersive when it meets players' expectations and is not intrusively repetitive. The standard fix is small random changes to pitch, timbre and volume on every play.
  - Our `audioJuice` already adds ±1.5% pitch.
  - **Next:** give each event several sound variants, and vary per prop type.
- **Rising pitch rewards streaks** (practitioner consensus, our HIT_PLAYBOOK): combo pickups climb a musical scale in the song's key, so the player feels like they're playing music.
  - Yeet already does this for coins.
  - **Next:** extend it to smashes, bounces and bursts within one flight.
- **Silence before the payoff** (practitioner): a short drop-out or low-pass filter just before a big reward, such as the moment before the summary total lands, makes the reward hit harder.
- **Stated industry figures** (for example "up to 18% higher engagement with music" or "65% return for better sound") could not be traced to primary sources. Don't quote them.

## 3. Music
- **Layers that respond to play** ("vertical remixing") is the usual approach. A base loop always plays, and extra layers fade in with intensity: speed, height, combo.
  - Our shared `audioJuice` already has a zero-KB procedural engine for this (4 layers driven by an intensity curve, a low-pass filter on menus).
  - **Yeet uses no music at all yet.** This is the single biggest audio gap.
- **[no study found]** No controlled study shows layered music raising day-1 or day-7 retention in web games. Practitioners say an unchanging loop stops being noticed within minutes.
  - **Plan:** ship it with a music on/off toggle separate from sound effects. Measure it later if the portal's analytics allow.
- **Web cost:** decoded audio files are heavy (around 40 MB for four one-minute stems). Procedural music costs nothing to download and keeps weak laptops happy.

## 4. Coming back: daily rewards and streaks
- **Daily login rewards are the most common retention tool** (95% of games in one dataset of Korean mobile games). They usually escalate over 7 days.
  - Yeet already has a Daily Paycheck with a 7-day cycle where day 7 is doubled.
- **Streaks with grace** (practitioner): losing a long streak feels like losing earned progress. Recommended: a free "streak saver" and clear communication.
  - **For a young audience:** keep pressure low. Missing a day restarts gently rather than punishing.
- **Mix the reward types:** cash on most days, plus a crate or an item on some days, makes the calendar worth looking at.

## 5. Goals and collections
- **[study] Head-start effect** (Nunes & Drèze 2006, *Journal of Consumer Research*): giving people a head start toward a goal makes them finish faster and more often.
  - **Lesson:** a new collection starts with its first item already filled in, and progress bars are never at 0%.
- **[study] Effort rises near the goal** (Hull's goal gradient; Kivetz, Urminsky & Zheng 2006): people speed up as the goal gets closer. But motivation can dip in the middle (Bonezzi et al. 2011, U-shaped).
  - **Lesson:** use short, stacked goals so there's always one close. "18 m to Tuesday" is better than "% of the whole game".
  - Yeet's near-miss lines and milestone bar already do this.
- **Launch-game conventions** (reviews of the classic launch genre):
  - The hook is the buy → fly further loop.
  - Ground objects that bounce you back up, with **different object types doing different things**, keep each flight varied.
  - Boosters extend flights, and section-by-section challenges invite a personal-best chase.
  - **Our gap:** few ground interactions, and rides that are only cosmetic.

## 6. Limits we keep (much of the CrazyGames audience is young)
The UK ICO Children's Code guidance for game designers points to these. Zagal and others define "dark patterns" as design that works against players' interests.
- No paid or ad-gated random boxes beyond the existing free Intern Crate.
- No countdown pressure or "lose it forever" offers.
- No flood of notifications.
- Streaks have grace.
- Rewarded ads stay optional bonuses, never required to progress.
- Long sessions: consider a gentle "nice flying! take a break?" note after about 45 min. It's cheap and builds goodwill with the platform.

## Sources
- Kao (2020), "The effects of juiciness in an action RPG", *Entertainment Computing*: https://www.x-mol.com/paper/1307980428882448384
- Kao et al. (CHI 2024), "How does juicy game feedback motivate?": https://spiral.imperial.ac.uk/entities/publication/253c32f5-d124-4a23-88b5-9aaaf114608d
- Juicy haptic design (CHI 2021), including the 38-player visual-only result: https://dl.acm.org/doi/fullHtml/10.1145/3411764.3445463
- Designing game feel: a survey: https://arxiv.org/pdf/2011.09201
- Educational game design (audio repetition, variety): https://arxiv.org/pdf/1709.09931
- Adaptive music, vertical layering and web memory cost: https://bugnet.io/blog/adaptive-music-a-beginners-guide , https://www.abratabia.com/web-game-audio/dynamic-game-music.php
- Daily login prevalence (Korean mobile games): https://arxiv.org/pdf/2504.10714
- Streak and daily reward practice: https://recited.io/kb/game-monetization-strategies/player-engagement-and-retention/daily-rewards-and-login-bonuses/ , https://gamedesignskills.com/game-design/player-retention/
- Nunes & Drèze (2006), the endowed progress effect: https://msbfile03.usc.edu/digitalmeasures/jnunes/intellcont/Endowed%20Progress%20Effect-1.pdf
- Kivetz, Urminsky & Zheng (2006), goal gradient: https://business.columbia.edu/insights/chazen-global-insights/goal-gradient-hypothesis-resurrected-purchase-acceleration
- Bonezzi et al. (2011), "Stuck in the middle": https://pubmed.ncbi.nlm.nih.gov/21474842/
- Launch-genre reviews: https://avoision.com/2011/02/20/burrito_bison_silly_and_addict.php , https://francisbass.com/2017/07/14/game-review-burrito-bison-launcha-libre/
- ICO Children's Code, tips for game designers: https://ico.org.uk/for-organisations/childrens-code-hub/top-tips-for-games-designers-how-to-comply-with-the-children-s-code
- CrazyGames quality guidelines: https://docs.crazygames.com/requirements/quality/
