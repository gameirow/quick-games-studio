# Yeet & Upgrade: Escape Monday

Slingshot an office worker in a swivel chair out of Monday, and keep upgrading until he crash-lands in THE WEEKEND (5,000 m). Then get promoted, go back to Monday, and fly on to the Airport, Holiday Island and finally Out of Office (space). Design notes and scorecard: [GDD.md](GDD.md).

## Commands
| Command | What it does |
|---|---|
| `npm run dev` | Local dev server (from the studio root, the `yeet-dev` launch config uses port 5174) |
| `npm run tune` | Headless balance sim: distance per upgrade level + simulated career through every promotion lap (minutes and runs per lap) |
| `npm run maxdist` | Best flight a maxed CEO can make (sets the leaderboard's score cap) |
| `npm run package` | `tsc --noEmit` → `vite build` → size/path checks → enables the CrazyGames SDK tag → `yeet-and-upgrade-crazygames.zip` |
| `VITE_ADS=off npm run package` | The **Basic Launch** build → `yeet-and-upgrade-crazygames-basic.zip`: no ▶ AD buttons and no ad requests (ads are off in Basic Launch). Full launch guide: [CRAZYGAMES-LAUNCH.md](CRAZYGAMES-LAUNCH.md) |
| `PORTAL=none npm run package` | Same, without the SDK tag → `yeet-and-upgrade-web.zip` (itch.io etc.) |

## Controls
- **Mouse / touch:** drag back from anywhere and let go to launch; hold to fire the rocket.
- **Keyboard:** ↑/↓ aim, hold Space to charge and release to launch, hold Space/↑ for the rocket, Space/Enter/R to claim and retry, U opens upgrades, M mutes.
- **Water-Cooler Cannon:** dragging only aims; hold and the power swings on its own, so release in the green band for a +25% PERFECT.
- **Sound button** cycles: music and sound on → music off (🔈) → all off (🔇).
- **Ambient life** (`src/renderAmbient.ts`, decorative, never collides): every zone has its own sky traffic (banner planes, helicopters, kites, lost balloons, vultures, jets taking off, parrots, fireworks, searchlights, blimps, a UFO and a comet), people and animals walking along the background (commuters, cyclists, dog walkers, joggers, surfers, dancers with glowsticks, travellers, bouncing astronauts, tumbleweeds, beach balls), and cars, taxis, buses and pizza vans driving on the Monday and Friday roads (headlights at night, the odd HONK!). Measured cost: 0.1–0.55 ms per frame at 1280×720 on a desktop; counts halve in low detail.
- **First launches:** a brand-new player's first 3 launches get a hand-made starter course (coins off the slingshot, trampolines where weak first drags land, crates, a coworker, pigeons; a golden 10× printer on the very first one). A weak first drag went from 19 m / $10 to 78 m / $59 plus the Party Hat, so the first two upgrades are affordable at once. The tuner models it too.
- **December theme** (Dec 1 – Jan 6; `?xmas=1` / `?xmas=0` force it on/off): snowfall (22 flakes in low detail, 55 otherwise), snow along the ground, snowmen among the smashables, and a free Santa Hat gift with a toast on the first visit in season (kept afterwards).
- **Phones:** landscape is the intended way to play. Held upright on a phone or tablet (the CrazyGames SDK's device type; a coarse pointer elsewhere), the launch screen shows a skippable "Turn your phone sideways!" card (skipping lasts for the session), and the portrait camera keeps at least 12 m of world across, leading further ahead in flight. Submit to CrazyGames as a landscape game.
- **After the rocket runs dry, the same button does more** (once those upgrades are bought):
  - **tap** in the air (above 4 m) = ☕ Coffee Burst;
  - **press and hold** = 🪂 Golden Parachute;
  - **press just before landing** = PERFECT BOUNCE (💥 Bubble Wrap makes it explode).

## Game-feel layer
- **Aim:** limbs strain away from the pull, rising tension chimes every 12.5 % power, the band thins as it stretches, and his face panics past 75 %.
- **Launch:** whoosh + band twang wobble, limbs whip back from the launch impulse.
- **Flight:** rocket rumble loop tied exactly to thrust, speed streaks above 22 m/s, the distance counter punches up every 100 m, and trampolines/umbrellas spring and settle when hit.
- **Record chase:** a waving BEST flag at your record distance; passing it fires NEW RECORD! with confetti.
- **Crash:** skid dust, then the camera punches in on the KO'd ragdoll; Space/tap skips straight to the summary.
- **Summary:** a near-miss line ("So close! Only 12 m to TUESDAY") when the next unlock or your best is within reach, a 1–5 star flight rating (distance vs your best, +1 star for 4+ skill moves), and "Almost yours" when an exclusive costume is 60%+ done.
- **Compliments** (`src/praise.ts`): skill moves fill a hype meter that slowly drains, and each tier crossed in one flight pops a bigger banner (NICE! → AWESOME! → INCREDIBLE! → LEGENDARY!) with an office-joke subtitle. Height (40/80/150 m) and speed (70 m/s) get their own. Praise is always earned, never random.
- **Slapstick reactions** (cosmetic): smashes fling the limbs, trampolines backflip him, perfect bounces front-flip him, gulls and hard landings leave him dizzy (spiral eyes, circling stars), balloons make him happy.
- **Music** (`office-funk` theme in `shared/audioJuice.ts`, procedural, 0 KB): slap bass and e-piano on the launch screen, muffled; it opens up on launch, and drums, a clav riff and a brass lead fade in with speed, hype and rocket thrust. Every zone shifts the key and tempo (space is slower and lower). Each launcher has its own launch sound.

## Chaos & customisation
- **Destructibles** per zone (water coolers, printers, gnomes, mailboxes, hay, sandcastles, vending machines, cakes, suitcases, check-in kiosks, beach bars, pool flamingos, satellites, supply crates, crate pyramids) shatter into tumbling debris and pay cash that joins the coin combo. About 7% are **golden** (10× JACKPOT).
- **TNT rows** from 100 m: a blast launches you, smashes props nearby and lights neighbouring TNT, so chains roll forward with you (3+ = slow-mo). Blasts and hard landings cartwheel the ragdoll and can knock the hat off.
- **World:** per-zone sun/moon, birds, hazy ridges, vertical parallax, a sky that darkens toward space with altitude, world-space clouds you fly through, textured floors (sidewalk, grass and soil, dunes, shells and starfish, road lanes, party turf), and dark foreground silhouettes.
- **Looks** (shop tab): 7 outfits bought with cash, free skin and hair colours, milestone hats with "Reach X m" hints. **Try before you buy:** the first tap on anything you don't own puts it on the live preview (which stays in view while scrolling), and a second tap buys it. Locked hats and costumes can be previewed too.
- **Exclusive costumes**, earned only by feats (never sold, never behind ads): Chicken Pajamas (50 perfect bounces), Banana Suit (750 smashes), Dino Onesie (5-day paycheck streak), Hot Dog Suit (150 TNT explosions), Shark Onesie (one 10,000 m flight), GOLDEN CHICKEN (become CEO). Each has a hood, a tail and its own details, and hides the hat.
- **Characters** (Looks tab, try before you buy), each with a small perk: Dave the Intern (none), Barb from Accounting (+10% coin cash), Big Ron from Sales (+15% smash cash), Grandma Gertie (bouncier), Bring-Your-Kid Day (8% less drag), Printer-Bot 3000 (Director+, rockets 10% stronger). Perks are small on purpose: flavour, not pay-to-win.
- **Ground items per zone:** kicker ramps everywhere early; Monday wet floors (no friction) and boss meetings (crash them for cash: "THIS COULD HAVE BEEN AN EMAIL!"); Tuesday/Thursday/Weekend sprinklers (pop up); Tuesday/Wednesday hedges (slow you); Friday/Weekend bouncy castles (reusable big bounce); Airport jet blast (shove); Holiday Island bent palms (fling); space rocks to bounce on in Out of Office.
- **People and animals** to bump into, slapstick only: coworkers, joggers, dancers and tourists topple over with dizzy eyes and get back up; pigeons flap away; the dog, the cow and the alien happily bounce you on; the crab pinches you forward. Nobody is hurt.
- **Richer Monday/Tuesday:** coffee shop with steam, lit office blocks, joke billboards, bus stops, street lamps and a rooftop crane; Tuesday adds swing sets, an ice cream van, mailboxes, flower boxes and a hot-air balloon.
- **Gear** (shop tab, kept through promotions):

  | Launcher | Cost | Effect |
  |---|---|---|
  | Slingshot | free | drag to aim and power |
  | Water-Cooler Cannon | $2.5K | +5% speed, power meter, PERFECT ×1.25 (instead of ×1.1) |
  | Desk Catapult | $6K | +15% speed at 30–60°, +1 Coffee Burst charge |
  | Office Trebuchet | $12K | +20% speed, 50–75° only |
  | Mega Desk Spring | $20K | +10% speed, +0.06 bounciness |
  | Stair Ramp | $40K | +25% speed, 10–28° only |
  | Balloon Bundle | $60K | +5% speed, +0.06 glide lift |
  | Confetti Cannon | $90K | +10% speed, coins ×3 for the first 300 m |
  | Rocket Elevator | $250K, Director | +30% speed at 60–80°, +1 s rocket |
  | Pneumatic Mail Tube | $500K, Vice President | +38% speed, 40–50° only |

  | Ride | Cost | Effect while it stays on |
  |---|---|---|
  | Swivel Chair | free | none; knocked off above 13 m/s impact |
  | Shopping Cart | $800 | −25% ground friction |
  | Bathtub | $3K | mud-proof, −10% friction, very sturdy |
  | Pool Duck | $12K | trampolines and umbrellas +30% |
  | Skateboard | $30K | −35% friction, +5 m/s kickflip on PERFECT bounces |
  | Cardboard Sled | $80K | −45% friction |
  | Bumper Car | $160K, Director | smashes props without slowing, mud-proof |
  | Rocket Skates | $320K, Vice President | +9 m/s² push along the ground for 3 s, −40% friction |

  A ride falls off on a landing harder than its limit (13–45 m/s); PERFECT bounces never knock it off. In the tuner, a sled and trebuchet from the start cut the career to CEO from 48.9 to 42.6 min (about 13% faster).
- **Leaderboard:** a 🏆 button in the top bar shows your weekly rank once known (it wiggles when you're on the board) and opens the board; the summary card gets a big "#N this week · SEE BOARD" banner after a weekly best.
- Destruction is ~15-20% of income.

## Promotions (prestige loop)
Each job title is a lap with its own goal zone. Reaching it shows **GET PROMOTED** on the summary and aim screen; promotion is optional, so you can keep flying first.

| Title | Lap goal | Salary (cash ×) | Air drag ("Company Jet") |
|---|---|---|---|
| 📎 Intern | THE WEEKEND, 5,000 m | ×1 | 100% |
| 👔 Manager | THE AIRPORT, 7,500 m | ×2 | 82% |
| 💼 Director | HOLIDAY ISLAND, 10,000 m | ×3 | 67% |
| 🏅 Vice President | OUT OF OFFICE, 12,500 m | ×4.5 | 55% |
| 👑 CEO | top title: leaderboard and cosmetics | ×6 | 45% |

- **Resets:** cash, upgrade levels, and milestone progress. Milestone bonuses are paid again each lap at the new salary, so the weekdays fly by and still pay.
- **Keeps:** hats, outfits, rides, skin and hair, perks, all-time best (leaderboard), daily streak, and the run count (upgrade unlocks stay open). Perks are one-time choices per zone, so asking again every lap would be a repeated modal.
- **Title** shows in a pill next to the cash (under it on phones), and the HUD chip shows "% to <goal>".
- **Air drag** is the lever, not launch power: drag is what limits distance (+30% launch and rocket only added about 20% distance in the sim).
- Data: `RANKS` and `RANK_DRAG` in `config.ts`.

## Zones past the Weekend
| Zone | Starts | Look | New smashables | Hat |
|---|---|---|---|---|
| THE AIRPORT | 7,500 m | runway lines and edge lights, terminal, control tower, planes | suitcase stack, check-in kiosk | Pilot Cap |
| HOLIDAY ISLAND | 10,000 m | sunset sky, volcano horizon, palms, torches | beach bar, pool flamingo | Straw Hat |
| OUT OF OFFICE | 12,500 m | starfield, Earth in the sky, cratered moon ground, no clouds, **gravity ×0.7** | satellite, supply crate | Space Helmet |

- Each has a milestone, a zone email and (for the Weekend, Airport and Island) a new perk pair: Double Shot / Expense Account, Frequent Flyer / Duty Free, Hammock / Sun Lotion.
- Cash milestones in between: $8K at 6,200 m, $16K at 8,700 m, $35K at 11,200 m (× salary).
- The new art costs about the same as the old zones, and low-detail mode drops it the same way.

## Mid-air upgrades
| Upgrade | Unlocks | Effect (level 1 → 10) |
|---|---|---|
| ☕ Coffee Burst | after 12 runs | tap mid-air for a 30° kick of 8.4 → 30 m/s; 1/2/3 charges at levels 1/4/8. At the top of the arc (|vy| < 4) it is a PERFECT BURST: ×1.4 and bonus cash |
| 🧲 Fridge Magnet | after 16 runs | coins are picked up from 2.4 → 7.8 m further away |
| 💥 Bubble Wrap | after 24 runs | a PERFECT BOUNCE pops: smashes props within 5.3 → 8 m, lights TNT, +4.5 → 18 m/s forward |
| 🪂 Golden Parachute | at Manager | hold while falling: slow drop (max 3.5 m/s) and a forward sail for 1.55 → 4.7 s per run |

## Money and bounce upgrades
| Upgrade | Unlocks | Effect (per level, up to 10) |
|---|---|---|
| 👛 Coin Purse | after 8 runs | +25% coin cash |
| 🥾 Steel-Toe Boots | after 12 runs | +30% smash cash (smashables, meetings, bystanders) |
| 🍀 Lucky Stapler | after 18 runs | golden (10×) smashables 7% → 19% |
| 👟 Spring Shoes | after 22 runs | trampolines, umbrellas, bouncy castles and space rocks launch 5% → 50% higher |

They are priced so the greedy tuner still reaches CEO in about 50 min (48.4 without them): cheaper or weaker versions made it buy them instead of distance and slowed the game to 55+ min.

- A press that started while the rocket still had fuel never opens the parachute, so holding the rocket from launch can't trigger it by accident.
- The flight HUD shows coffees and parachute time left.
- Glide lift is capped at 0.9× gravity so stacked glide perks can't float forever.

## Engagement layer (CLAUDE_BRIEF §3 checklist)
- **Gradual unlocks:** Rubber Band and Butt Cushion at the start; Payday, Rocket Fuel, Tie Wings and Hair Gel appear after 2, 3, 5 and 7 launches, then Coffee Burst, Fridge Magnet and Bubble Wrap after 12, 16 and 24; Golden Parachute at Manager (locked cards say when).
- **Goal:** the HUD shows the next milestone plus "% to" this lap's goal zone. A $400 Bonus at 2,150 m (and the $1.2K Bonus moved to 2,600 m) splits the long Thursday → Friday stretch: goals at about 6.4 → 8.2 → 11.2 → 14.0 min in the sim. Old saves are migrated once (`msV` in the save).
- **Perks:** the first visit to each of Tuesday–Holiday Island offers 1 of 2 permanent perks (`PERKS` in `config.ts`).
- **Story:** a one-line email per new zone on the summary, with a teaser for the next zone (`ZONE_EMAILS`).
- **Mystery crate:** shake, pop and count-up reveal; 70% common, 24% rare, 6% jackpot (5×). When the crate is ready and an upgrade is short by no more than the crate's smallest prize, the shop says "Only $11 short of Coin Purse! Any crate covers it." (not in the Basic Launch build, which has no ads).
- **Daily Paycheck:** one per calendar day for returning players, shown as a 7-day calendar. Item days: day 3 adds a free Super Coffee, day 5 a challenge star, day 7 doubles the pay and adds a Sick Day (bank up to 3). A Sick Day covers a missed day, so one busy day never wipes a streak. No energy limits. Once a session, from the 5th run, the summary teases tomorrow: "📅 Come back tomorrow: Day N Paycheck, $X!" (brand-new players: "your first Paycheck").
- **Challenges** (from the third launch): three open goals on the aim screen, each done inside one flight (fly N m, get N m high, smash, trampolines, bump into people, meet animals, crash a meeting, TNT, PERFECT bounce/launch, coin combo, coins, Coffee Bursts, wet floor). Targets scale with your records and only use things that spawn where you already fly. A finished challenge is cheered mid-flight, pays about 1.2 crates on the summary and gives a star; a new one replaces it. One free swap a day. Stars unlock exclusive hats that are never sold: Chef (3), Cowboy (6), Wizard (10), Headphones (15), Unicorn Horn (20), Golden Halo (30).
- **Dream intro ("taste of power"):** the very first launch is a 10 s dream with every upgrade maxed and an autopilot that flies Monday to The Weekend, then a "BEEP BEEP! WAKE UP!" alarm card drops the player back on Monday with nothing (the save only records `dreamed`). SKIP ⏭ ends it early. Players who already have runs never see it; `?dream=1` replays it for testing.
- **Mid-flight surprises:** rare moments that always help: GOOSE EXPRESS (a flock carries you ~3 s), ABDUCTED (a UFO beams you up, then flings you), JACKPOT CLOUD (coins rain onto your path) and COFFEE DELIVERY (a drone refills the rocket and a Coffee Burst). Never in the first 3 launches; the first one is guaranteed soon after, then about 1 run in 7, rising after dry spells (`surpriseMiss`), unseen ones first. It waits until the player is past a point in the first half of a typical flight and falling. Logic in `sim.ts` (`Run.surprise`), art in `src/renderSurprise.ts`; `?surprise=geese|ufo|jackpot|drone` forces one.
- **Mystery Gifts (cosmetics only):** a purple "?" gift box floats on the path in some runs (from the 5th launch: the first one for sure, then about 1 run in 5); fly into it to keep it. Day 4 of the paycheck calendar also gives one. Gifts open on the summary (or with OPEN GIFT in the Looks tab) with a shake-and-pop reveal. They hold 18 cosmetics: 4 hats, 5 outfits and 9 flight trails (`GIFT_POOL` in `config.ts`), never upgrades or cash-for-power. Odds are shown in the Looks tab (Common 65%, Rare 27%, Legendary 8%), a gift never repeats an item you own (if a rarity is complete it gives another unowned item), and once you own everything a gift pays cash. Never sold, never behind an ad. Unowned items can be previewed. `?gift=1` forces a gift.
- **"What's this?" cards:** the first time a non-obvious thing (TNT, mud, fans, bouncy castles, jets…; the `THINGS` table in `config.ts`) comes into view ahead, a corner card explains it in one line and the game slows for ~1 s. It never pauses play, shows each thing once (`seenThings` in the save), and waits 4 s between cards. Saves from before the cards count everything up to their best zone as seen.
- **Languages:** English, Spanish, Portuguese (Brazil), French and German (`src/i18n.ts`, dictionaries in `src/lang/`). English text is the key; `tr()` looks it up and falls back to English, `tf()` fills `{placeholders}`. The language comes from `?lang=xx`, then the player's pick from the 🌐 button (saved as `yeet-and-upgrade:lang`; picking reloads the page so every text is rebuilt), then the CrazyGames SDK locale, then the browser. The brand name stays English. All four dictionaries carry the same 610 keys and placeholders. In dev, `__i18n.misses()` lists any text drawn without a translation.
- **Skill:** a PERFECT launch band at 86–95% power (+10% speed, shown on the power bar); tapping just before touching down gives a PERFECT BOUNCE (bigger bounce, no speed loss, bonus cash).
- **Balance:** `npm run tune` plays 6 greedy careers through every lap (`PERK_PICK=0|1|9`, `SKILL=1`). Results on 2026-12-10:

  | Lap | Distance perks (default) | Cash perks (`PERK_PICK=1`) | Skilled (`SKILL=1`) |
  |---|---|---|---|
  | 1 Intern → Weekend | 19.5 min / 38 runs | 18.2 min | 15.0 min |
  | 2 Manager → Airport | 11.6 min / 20 runs | 10.1 min | 11.2 min |
  | 3 Director → Island | 9.4 min / 14 runs | 10.7 min | 8.6 min |
  | 4 VP → Out of Office | 8.4 min / 11 runs | 16.0 min | 10.6 min |
  | **Total to CEO** | **~49 min** | ~55 min | ~45 min |

  Before promotions the whole game was the first lap (~18.5 min).
- **Distance pay** is 0.46 $/m (was 0.35) to offset the cash the new upgrades take in lap 1.

## Performance (weak laptops)
- **Auto low-detail mode:** after ~1.5 s at under ~40 fps it:
  - lowers canvas resolution to at most 1 canvas pixel per CSS pixel (capped near 1280 px wide)
  - drops birds, the far cloud band, the zone cross-fade, front clouds, foreground silhouettes and floor details
  - caps particles at 200 and debris at 80
  - stops looping UI animations
- `?q=low` forces low-detail mode and `?q=high` disables the switch. In dev, `__yeet.info()` reports `low` and `frameMs`.
- The UI uses no blur or backdrop filters.

## UI style
Casual-game look from shop and reward-screen references:
- deep indigo beveled panels with ribbon headers
- chunky 3D buttons with a dark lip
- a coin pill and reward tiles
- light rays behind prizes

Font: **Lilita One** (SIL Open Font License 1.1). The Latin subset is `src/fonts/LilitaOne-latin.woff2` (10.7 KB) and the licence ships in the zip as `fonts/OFL-LilitaOne.txt`. The UI and canvas text (popups, HUD) both use it, with Arial Black as the fallback.

**Motion** uses only transform and opacity:
- Title: letters drop in one by one, then ride a wave; the subtitle stamps down.
- HUD: slides in, and slides back in at each new run.
- Modals: pop, then the ribbon drops and cards, tiles and notes rise in a stagger. This plays on open and tab switch, not after a purchase.
- Upgrades: the card you bought punches and its header flashes.
- Primary buttons: breathe and get a shine sweep.
- Cash and shop: the coin flips when cash rises, and the shop button wiggles when you can afford something.
- Rewards: the amount pops when its count-up ends, and the prize icon bobs.

Looping animations play once instead in weak-laptop mode and under `prefers-reduced-motion`.

## Online leaderboard

- **Where it shows:**
  - a 🏆 **Top** tab in the shop (This week / All time, top 10 plus your own row);
  - a gold "You're #37 of 512 this week" note on the summary after a run that beats your weekly best.
- **Backend:** the studio Worker in `server/leaderboard`. Deploy steps and CrazyGames rules are in its README.
- **Builds without `VITE_LEADERBOARD_URL`** hide the leaderboard completely, as the current zip does.
- **Player names:** signed-in CrazyGames players appear under their username; guests get a generated
  nickname. Players never type a name.
- **Offline:** a best run that couldn't be sent is retried with the next run.
- **Cost:** no library, one small request per improved run, nothing in the flight loop.
- **Ranks:** far down a big board, ranks are estimates. The summary shows "top 25%" or
  "you beat 40% of players" rather than a precise-looking number.
- **Score ceiling:** `npm run maxdist` simulates a fully upgraded CEO expert (bursts, parachute,
  perfect bounces) with every ride and launcher (`CHAR=kid npm run maxdist` picks the character). On 2026-12-10,
  after the ground items, characters, new launchers and money upgrades, the best flight was 25,727 m (default character,
  Skateboard + Rocket Elevator; median 17,050 m), so the server's cap is 35,000 m (it was 15,000 m before promotions). Re-run it after changing upgrades,
  titles or physics. Weekly boards reset every Monday, so later titles flying further is fine there.

## Painted backgrounds (Nano Banana)
Everything is procedural except optional painted **skyline strips**, one per zone, that replace the slow "far" parallax layer. The procedural ridge behind it and the street in front of it stay. **Done: all nine zones** (the procedural layer is now only the fallback while a strip loads).
- **What is painted:** only distant scenery with no hitbox or animation. The sky gradient, sun/moon, clouds, street, ground, props, intern, surprises and UI stay procedural. Tuesday's hot-air balloon is still drawn in code, in front of the sky and behind the strip.
- **Style:** flat vector, no outlines, hazy and low contrast, in each zone's palette, so the outlined vector characters still pop.
- **Making one:** prompts in `art-src/PROMPTS.md`, run in the Gemini app (no API key needed). Save the result as `art-src/<zone>.png|jpeg`, then run `python scripts/bg-strips.py <zone>`. It:
  - keys out the flat magenta (or green) sky and removes its tint;
  - crops to the skyline;
  - finds the pair of edges that match best, overlaps them by up to 12% and cuts along the path where they differ least, so the strip tiles without a visible join;
  - writes `public/art/bg-<zone>.webp` (512 px tall) and `bg-<zone>-low.webp` (256 px tall).

  Then add the zone to `FILES` and `HEIGHT` (on-screen height; lower looks farther away) in `src/bgArt.ts`. Use the green sky for zones with neon pink or purple (Friday, the Weekend), because the magenta de-tint is applied to the whole image.
- **Loading:** nothing is in the startup bundle. Once the game is running, `bgArt.ts` fetches the strip for the zone on screen and the next zone, and always keeps Monday (every run starts there). Others are dropped, so at most 3 are held decoded (about 4 MB each at full size). A strip fades in over the procedural layer once decoded. A missing or failed file just leaves the procedural layer.
- **Low detail** (`?q=low` or auto): loads the `-low` files. The zone cross-fades stay off as before.
- **Cost:** a strip is 2–3 `drawImage` calls, about 0.2 ms per frame at 1280×720 (cheaper than the procedural window grids).
- **Sizes:**

  | Strip | Full | Low |
  |---|---|---|
  | Monday | 2014×512, 86 KB | 1007×256, 36 KB |
  | Tuesday | 2921×512, 96 KB | 1460×256, 39 KB |

  The initial download is about 418 KB of code, CSS and font (about 140 KB gzipped): the strips add none, the character restyle adds about 7 KB of code and the hairstyles about 13 KB. Right after boot the game fetches Monday + Tuesday: 182 KB, or 76 KB in low mode. The zip grows from about 133 KB to 391 KB (395 KB with the hairstyles) (WebP doesn't compress further). Each further zone adds about 90 + 38 KB. The Gemini sources in `art-src/` are not shipped.

## Character look (default since 12 December 2026)
The livelier intern is the default; `?look=classic` shows the old one (`gfx.chibi` in `render.ts`). It's all code: 0 KB of assets.
- **Chibi proportions:** the head is 40% bigger, and limbs, body, hands and shoes are 22% chunkier. The head is scaled as a whole, so every hat, hair feature and costume hood follows it. Its outlines are thinned to match the body.
- **Two-tone shading,** with light from the top right: a shadow band and a highlight band inside each limb's outline, a shadow crescent on the head, and shine on the hair and shoes.
- **Faces:** bigger oval eyes with two shines, eyebrows that react (worried, raised, relaxed), blush, a mouth with teeth and tongue when screaming, an open grin when happy, and a sweat drop beside the face. KO and dizzy keep the classic faces. Costume wearers get the new faces too; the robot keeps its own.
- **Hair:** a fuller cap with a fringe swept toward the face, a shine, and a cowlick when no hat or feature covers it.
- **Cost:** drawing the intern goes from about 0.13 to 0.26 ms per frame. Low-detail mode keeps the shapes but skips the shading.
- **Applies to:** the intern in flight, in the slingshot and in the wardrobe preview, plus everyone you can bump into: coworkers, joggers, dancers, tourists, and the boss and coworker at the meeting table (`person()` in `renderProps2.ts`). They get the bigger shaded head, chunkier body and limbs with hands, and the new eyes, brows, blush and smile; knocked over, they get X eyes. The tiny background walkers (`renderAmbient.ts`) are unchanged.

## CrazyGames technical requirements (checked against docs.crazygames.com/requirements/technical, Dec 2026)
| Rule | Limit | Yeet |
|---|---|---|
| Total size / file count | 250 MB / 1,500 files | 675 KB / 10 files (zip 397 KB) |
| Initial download (to the first Gameplay start event) | 50 MB, 20 MB for the mobile homepage | ~418 KB (~140 KB gzipped) + the zone strips fetched after boot (182 KB, 76 KB in low mode) |
| Relative paths only | | `base: './'`; strips load from `art/…` |
| Chrome/Edge; smooth on a 4 GB Chromebook; Safari or it's disabled there | | Auto low-detail mode; 4 GB Chromebook not yet tested on a real device |
| Mobile: `user-select: none` on the body | | in `index.html` |
| Use the SDK's device info, not touch detection, for mobile-only UI | | The rotate card uses `systemInfo.device.type` on CrazyGames, `pointer: coarse` elsewhere |
| iOS: resume a suspended AudioContext on `touchend`/`click` | | Document-wide `touchend` and `click` listeners call `audioJuice.unlock()` |
| SDK: Gameplay start (basic); start/stop, Data, User (full) | | gameplayStart/Stop, loadingStart/Stop, usernames on the leaderboard |
| Progress linked to the CrazyGames account (Data module) | | `src/entry.ts` starts the SDK, then `src/save.ts` saves through `SDK.data` (no localStorage on CrazyGames; an old local save is moved in once, then removed). Elsewhere: localStorage. CrazyGames reloads the game when a guest signs in. **At submission, choose "Yes, using the Data Module"** (Progress Save), or saves fall back to local |
| Rewarded ads: never a button without effect; no reward on adError; an alternative to the ad; ad-blocked players play normally | | On `adsDisabled` (Basic Launch, Kids mode) or `adblock` (also checked at boot with `hasAdblock()`) every ▶ AD button is hidden with a one-line notice; `unfilled`/`adCooldown` show "No ad available right now". Super Coffee can also be bought with cash. The crate and 2× are extras (cash is earned by playing) |
| Midgame ads at natural breaks, game paused and muted only while an ad plays | | After a run's summary, at most every 3 min; pause/mute on adStarted, resume on adFinished/adError |
| Land in gameplay at once (full); no custom fullscreen button; no cross-promotion; English default + SDK locale; same physics at any refresh rate; PEGI 12 | | New players start on the launch screen; none; none; yes; fixed 120 Hz step; cartoon slapstick |
| Readable at 800×450 (mobile) to 1920×1080 at DPR 1 | | Checked at 800×450 |
| Respect the SDK `muteAudio` setting (full) | | Read at boot plus `addSettingsChangeListener`; it wins over the in-game sound button. Dev: `?cgmock=1&muteAudio=true`, then `__cgMute(false)` |
| `happytime()` sparingly | | `celebrate()` in `main.ts`: at most once per run and once every 2 min (a promotion always gets it) |
| Basic Launch: no ad buttons without effect | | Upload the `VITE_ADS=off` zip for Basic Launch: no ▶ AD buttons, no midgame requests |

The package script still enforces 20 MB for the whole build: the mobile-homepage limit, the stricter of the two.

## Hairstyles and Guy/Gal
The wardrobe's Looks tab has a 🙋‍♂️ Guy / 🙋‍♀️ Gal toggle and a grid of 17 hairstyles. All are free and open to everyone, so a guy can have pigtails and a gal a mohawk. Each tile shows the player's own head (skin, hair color, guy/gal) in that style.
- **Styles:** Classic, Buzz Cut, Spiky, Mohawk (shaved sides plus crest), Punk Spikes, Rockabilly (quiff), Mullet, Afro, Curly, Long, Ponytail, Pigtails, Bob, Space Buns, Locs, Emo Fringe (over one eye), Bald. They live in `src/renderHair.ts` as plain paths in three layers: behind the head, on the scalp, and over the face. Long hair, tails and locs sway in flight.
- **Hats and costumes:** under a hat or cap that sits on the head, the tall parts (crest, spikes, quiff, buns) are tucked away and the afro shrinks; the long parts still show. Headphones, the halo and the UFO don't sit on the crown, so crests and spikes stay up under them. Inside the space helmet the hair is clipped to the glass. Costumes hide hair as before. The robot keeps its head. All 17 styles were checked under all 20 hats, with glasses, beard, bun and cap characters, and in costumes.
- **Guy/Gal:** gals get eyelashes (both looks). Switching to Gal with the Classic cut picks Ponytail to start; any style can be chosen after.
- **Hair colors:** 4 punk colors were added (pink, purple, green, white), after the old 6 so old saves keep theirs.
- **Save:** `hairStyle` (default `classic`) and `body` (default `guy`); old saves load unchanged.
- **Bystanders (new look only):** coworkers get one of 10 style/color/guy-gal mixes by their phase; the jogger has a ponytail, the dancer an afro, the tourist is bald, and the boss has a quiff.
- **Cost:** about 4 KB of zip, 0 KB of assets. Drawing the intern with the heaviest style (afro) takes about 0.29 ms per frame in the new look and 0.17 ms in the old.

## Code map
| File | Role |
|---|---|
| `src/config.ts` | Upgrades, stat formulas, zones, milestones, hats, captions (all balance knobs) |
| `src/sim.ts` | Deterministic point-mass physics, props, payout (no DOM, runs in Node) |
| `src/ragdoll.ts` | Cosmetic Verlet ragdoll + detachable chair |
| `src/render.ts` | Procedural Canvas 2D art (the only images are the optional skyline strips) |
| `src/renderHair.ts` | The 17 hairstyles (back/front/over-face layers, hat-aware) for the intern and bystanders |
| `src/entry.ts` | Page entry: starts the portal SDK, picks the save backend, then loads `main.ts`. Dev: `?cgmock=1` (or `off`) fakes the CrazyGames SDK, `&ads=ok/unfilled/disabled/adblock` fakes its video ads |
| `src/save.ts` | Progress save: CrazyGames Data module on CrazyGames, localStorage elsewhere |
| `src/bgArt.ts` | Lazy per-zone loader for the painted skyline strips (procedural fallback) |
| `src/renderSmash.ts` | Destructibles, TNT, debris, blast rings |
| `src/renderGear.ts` | Launcher art (cannon, trebuchet, ramp, confetti cannon, elevator) |
| `src/praise.ts` | Compliment hype meter and summary star rating |
| `src/renderAmbient.ts` | Background life: sky traffic, walkers, road traffic |
| `src/renderSurprise.ts` | Art for the mid-flight surprises (geese, UFO, jackpot cloud, coffee drone) |
| `src/i18n.ts`, `src/lang/*.ts` | Translation lookup (`tr`, `tf`), language detection, es/pt/fr/de dictionaries |
| `src/renderProps2.ts` | Art for the zone ground items and the people/animals you bump into |
| `src/ui.ts`, `src/ui.css` | DOM HUD, summary card, shop |
| `src/main.ts` | Loop (fixed 120 Hz step), input, SDK lifecycle, ads, save (+ migration: old saves load as Intern with all progress), promotions |
| `scripts/package.mjs` | Zero-dependency size check + zip writer |
| `scripts/bg-strips.py` | Turns Gemini skyline images in `art-src/` into tiling WebP strips in `public/art/` (Pillow + numpy) |
| `scripts/bot.ts` | One-button bot shared by `tune.ts` and `maxdist.ts` (rocket, bursts at the apex, parachute, optional perfect bounces) |

## Portal QA checklist (CLAUDE_BRIEF §6)
- [x] `base: './'`, built `index.html` uses `./assets/...` only
- [x] Initial load ~418 KB of code, CSS and font (~140 KB gzipped; the 4 dictionaries add ~25 KB gzipped); zip 397 KB including the two skyline strips (4 WebP files, loaded per zone after boot)
- [ ] Leaderboard: deploy the Worker, set `VITE_LEADERBOARD_URL`, then the CrazyGames game ID (server/leaderboard/README.md)
- [x] Fixed 120 Hz physics step, `dt` clamped to 0.05 s, DPR clamped to 2 (ran at 144 fps in testing)
- [x] Full-viewport canvas, no scrollbars, verified at 1280×720 and 390×844
- [x] Mouse, touch (pointer events) and keyboard parity
- [x] Mute button + pause/mute on tab hide and on ad callbacks
- [x] No external links, logos or third-party scripts besides the portal SDK
- [x] SDK lifecycle: `loadingStart/Finished`, `gameplayStart` on launch, `gameplayStop` on summary, `happyTime` on record / new zone / Weekend
- [x] Rewarded: 2× payout, Super Coffee boost, Free Intern Crate (3 min cooldown)
- [x] Midgame: only between runs, after 3+ runs, 3+ min into the session, 150 s since the last ad
- [ ] Not yet verified: real-device 60 fps on a 4 GB Chromebook / phone, live CrazyGames SDK ad flow (use the CrazyGames QA tool after upload), audio by ear

## Thumbnail prompt (Nano Banana 3, 16:9, also must read at 320×180)
> Bright cartoon game thumbnail, flat vector style with thick dark outlines. A panicked office worker in a white shirt and flapping red tie is flying through a vivid blue sky, eyes huge, mouth wide open screaming, arms and legs flailing. Below him, his blue office swivel chair spins away on its own, one wheel popping off. Behind him, a giant wooden slingshot with a snapped red rubber band; a knocked-over sign reading "MON" lies on the ground. One small rocket strapped to his back sputters orange flame. Single clear subject, high contrast, saturated colors, lots of empty sky around the character, no other text, no logos.

## Update of 12 December 2026
- `src/renderTrails.ts`: trails as real shapes (leaves, paper planes, flames, sweets...), drawn once to sprites, plus ribbons along the flight path.
- `src/powerHud.ts`: power chips under the distance counter and the big key prompts; `save.learned` counts the flights a power was used in, and a prompt stops after 3-4.
- `early-version/`: the first playable version (9 December, 21:36), rebuilt from the session logs; not part of any zip. Run it with the `yeet-early` launch entry (port 5176).
- `scripts/record.py`: records smooth silent clips of either version; results in `clips/compare/`.
- Painted strips for Wednesday to Out of Office (prompts in `art-src/PROMPTS.md`), with redrawn palms, cacti, city shops and airport foreground.

## Preview videos for CrazyGames
`python scripts/preview.py` (game running on port 5174) films seven staged gameplay shots in 16:9 and 2:3, frame by frame at 60 fps, silent, and cuts them behind the cover image. The opening is the cover with its title moved out of the portal's top-left label zone (40% × 20% of the frame in landscape, 40% × 10% in portrait); `python scripts/opening.py --splice` swaps only that opening into the finished videos. Move the results from `clips/` to `crazygames-upload/`. `python scripts/scout.py` searches for busy flights (seed, position, speed) to use as shots. The shots depend on the obstacle layout, so after changing `sim.ts` run the scout again. The older videos are in `clips/old-previews/`.

TNT chains flash the screen once, then only glow faintly (no strobing).

## Screen sizes and phone testing

- **Layout check:** `python scripts/screens.py <output folder> [chromium|webkit]` (dev server on 5174) opens 19 screen sizes, shows every floating message at once, reports overlaps and checks that each window's main button is visible.
- **Short screens** (phone held sideways, under 500 px high): the last block of `src/ui.css` and `compact` in `src/main.ts`. Keep both breakpoints equal.
- **Real phone:** the `yeet-phone` server serves `phone-test/` (an unzipped copy of the Basic zip) on the Wi-Fi, port 4180. Unzip the new zip there after every rebuild. Outside CrazyGames the SDK takes about 7 s to give up, so the first screen stays blue that long.
