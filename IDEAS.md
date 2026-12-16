# Game ideas backlog

## Tower defense: strategy + survival + lots to buy (idea stage, 2026-12-10)

**Pitch:** an original tower defense where waves of squishy enemies march along a path and you place cute defenders to stop them. You earn cash every wave and spend it on more defenders, upgrades and new characters. It is in the same genre as the popular balloon-popping games, but with its own theme, characters and look. **No monkeys, and no balloons.**

### Theme options (kids' favourites)
| Option | Defenders | Enemies | Why it could work |
|---|---|---|---|
| **A. Dino Nest Defense** (recommended) | baby dinosaurs: T-Rex stomper, Triceratops charger, Pterodactyl bomber, Stego spike-thrower, Brachio long-neck sniper | **Gummy slimes** that split into smaller, faster slimes when hit (the "layers" mechanic) | Dinosaurs are a top kids' theme, and they read well as small icons. Gummy splitting is very satisfying to watch. |
| B. Puppy Patrol | puppies with water guns, frisbees and squeaky toys | sock goblins, mud blobs | Cute and warm, but there's a lot of competition in this theme. |
| C. Candy Kingdom | candy critters (gumdrop cannon, lollipop wizard) | sugar bugs, cavity germs | Very colourful, and the shop fits naturally: buy sweets. |
| D. Robot Pets | robo-cats, laser hamsters, drone owls | glitch slimes, rust bugs | Good for "tech" upgrades with clear numbers. |

### Core loop
1. **Place:** tap a defender in the bar, then tap a spot next to the path.
2. **Wave:** enemies walk the path. Defenders auto-attack, and each kill pays cash.
3. **Spend between and during waves:**
   - upgrade a defender, choosing between 2 paths (one is enough per defender to start);
   - sell a defender for 70% back;
   - place more defenders.
4. **Survival:** each enemy that gets through costs lives (the nest has 20 eggs). Lose all of them and the run is over.
5. **Win** a map by surviving 30 waves. **Endless mode** after that: how far can you go? This mode suits the online leaderboard (best wave).

### Lots to buy (permanent meta progression)
- **Gem currency**, earned per map and per star. Spend gems on:
  - new defenders, unlocked one by one (a gradual unlock that doubles as the tutorial);
  - permanent starting bonuses: +starting cash, +1 life, faster first wave;
  - hero characters: one powerful unique defender per run, with an active ability on a cooldown (e.g. a "Meteor" stomp);
  - cosmetics: skins for defenders, nest themes, projectile trails.
- **Power-ups** used mid-run: freeze all, double cash for 30 s, emergency wall. These are a natural fit for rewarded ads.

### Enemy variety (strategy comes from mixing these)
- **basic:** gummy slime (splits into 2 smaller ones);
- **fast:** jelly bean;
- **armoured:** jawbreaker (needs heavy hits);
- **camo:** glass gummy (needs detectors);
- **flying:** gummy bat (needs anti-air);
- **healer:** syrup slime;
- **boss every 10 waves:** giant gummy king that splits into a whole wave.

### Maps
- 4–6 handmade paths at launch: jungle, volcano, beach, ice cave, swamp.
- Each map has 3 difficulties that give stars.
- Later idea: maps with two paths, or paths that cross.

### Portal fit (check against HIT_PLAYBOOK pre-build scorecard before building)
- **First action within 3 s:** the first map starts with one defender already placed and a big "tap to place" hand.
- **Short sessions:** a map takes about 8–12 min, and players can quit between waves.
- **Ads:** rewarded ads for double gems, a revive (+5 eggs) and power-ups; midgame ads only between maps.
- **Weak laptops:** Canvas 2D with pooled enemies and projectiles. Cap them at about 150 enemies and 200 projectiles, and draw in batches. A low-detail mode drops particles. Run targeting on a timer, not every frame.

### Open questions for you
- Which theme: A, B, C, D or something else?
- One hero per run, or none at first?
- Should upgrades show both paths at once (more strategy) or one (simpler for kids)?
