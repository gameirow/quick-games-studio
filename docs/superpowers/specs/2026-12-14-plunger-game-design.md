# Yoink That Cow! Design for the real game

**Status: approved by you on 14 December 2026.** Build plan: [Sunny Farm](../plans/2026-12-14-yoink-sunny-farm.md).
Changed after your comments: a title that tells you what to do, painted backgrounds, a clear split between Nano Banana and Blender, more places, and whole gun designs instead of paint colours.

## Title
**My pick: "Yoink That Cow!"** It is an order, it's funny to say, and it is exactly what you do in the first five seconds. It also becomes the game's catchphrase: "YOINK THAT PIG!", "YOINK THAT PENGUIN!". The hint in the game says "CLICK TO YOINK!".

| Other options | For | Against |
|---|---|---|
| Yoink a Giraffe! | Funniest picture | The giraffe isn't your first catch |
| Yoink & Upgrade | Sister of Yeet & Upgrade | Easy to mix up with it, and says nothing about animals |
| Yank the Zoo! | Fits every place | "Yank" is a duller word, and it starts on a farm |

I found no game called "Yoink That Cow" in a web search or in our list of 4,863 CrazyGames titles. There is a Roblox game called "YOINK!", so we always use the full title. This is a quick check, not a legal one.

## The game in one paragraph
You stand in a wooden lookout with a plunger gun. A board shows which animals are WANTED. You have 60 seconds. You shoot a plunger at a far-off animal, click to yank it, and it flies screaming into your pen. Right animals earn coins and time. Wrong ones cost time and do something nasty and funny. After the round you see your stars and coins, spend them on your gun, and go again.

## Why we are making it
You played the test and said it's funny, and that the skunk's gas was a highlight. The test shows the yank works. It lacks a reason to play a second round, things to grab besides animals, places to go, and good art. This design adds those four and leaves the yank alone.

**It succeeds if** a new player starts a second round without being asked, and buys something in the first five minutes.
**It fails, even if everything works, if** the screen gets so busy that you can't tell a wanted animal from a wrong one, or if players feel robbed rather than laughing when a goat ruins their pen.

**Not in this game:** multiplayer (possible later), story, gambling-style boxes, real-money purchases.

---

## 1. Barn, trees and grass

**Decided: I model them in Blender, at no cost. You saw the first barn and trees and said it looks much better, and asked for better grass too. The grass is now in the proof.**

I tried it rather than guess. This is the test's own scene, light and hills, with only the barn, trees, grass and flowers swapped:

![Before and after](../../../games/plunger-test/art-proof/before-after.jpg)

You can flip between old and new yourself at `http://localhost:5181/art-proof/` while the test is running.

- **Download:** under 0.5 MB for the barn and trees, compressed. The grass adds nothing, because the game draws it itself. The limit is 20 MB.
- **Speed on this computer:** drawing the scene went from about 6.5 to 7.4 thousandths of a second, and from 5.9 to 7.5 zoomed in. Staying at 60 frames a second allows 16.7 for everything, animals included. Nearly all the extra is the grass.
- **Not tested:** a weak laptop or a phone. The old scene could already be slow there, so the real game gets an automatic low-detail mode (see the rules below).
- **Flowers are never pink or white.** From the lookout, pink ones looked like pigs and white ones like chickens. Every place follows this: scenery never uses an animal's colour.
- **Not finished:** leaves are a bit big up close, the grass doesn't sway yet, and the lookout, fence and hay still need the same treatment.

### Who makes what: a mix of Nano Banana and Blender
**Yes, I want to use both.** An image model makes better *pictures* than Blender, but it only makes pictures. The rule:

> **If you can shoot it, or it moves, it is a Blender model. If it is far away or flat, Nano Banana paints it.**

| Nano Banana (you make them, I prepare them) | Blender (I make them) |
|---|---|
| Far background of each place: hills, sky line, distant trees | Barn, near trees, fence, lookout, hay |
| Designs for guns, animals and places, which I then copy in 3D | The guns, the animals, the power-ups |
| Workshop screen background | The gun turning in front of it |
| Surface pictures, such as wood grain and the WANTED board | |
| Game covers and title lettering | |

**The painted background, as in Yeet, is the right call, and it fits even better here.** In this game you stand still and only turn your head, so a painted background never gives itself away. It also makes the game *lighter*: the 64 far-off trees are about a third of everything drawn now, and one picture replaces them. Yeet's pictures are about 100 KB each. The sky stays separate, so it can still turn red in the last ten seconds.

Free downloaded models stay a backup for small props. A paid image-to-3D service (Meshy, about $20 a month) is not needed so far.

**Animals are the harder art job**, because they must stretch and flop. I would try the same Blender route on one giraffe first and show you. Only if that isn't good enough would I ask you about paying for one month of Meshy. No other animal gets made until you like the giraffe.

---

## 2. Reward for performance

The results card adds it up in front of you, line by line:

```
            TIME!          ★ ★ ☆
   Right animals     16        $280
   Orders filled      4        $250
   Wrong animals      1
   Accuracy         94%       x1.25
   Coins grabbed               $60
   ------------------------------
   YOU EARN                   $723

   [ PLAY AGAIN ]    [ Workshop ]
```

**Coins**
- Each right animal pays its price. Harder animals pay more: chicken 10, pig 15, cow 20, giraffe 40.
- A streak of right catches pays up to 50% extra, as in the test.
- Each filled order pays 25 x its number in the round (25, 50, 75...).
- **Accuracy multiplies animal and order money:** no wrong animals x1.5, 90% or better x1.25, 75% or better x1.1, below that x1. You need at least 8 right animals, so one lucky catch isn't a "perfect round".
- Coins grabbed in the field are added after that.

**Stars** (each place keeps your best)
- ★ 8 right animals. ★★ 14 right. ★★★ 20 right with at most 1 wrong.
- The first time you earn a star it pays a prize: $200, $400, $800.
- These numbers come from simulated players: sloppy ones caught 8, average ones 16 to 20, sharp ones 24. Real people will move them. Every place starts with the same numbers.

**Where I disagree with you, a little:** wrong animals should not take coins away. They already cost 5 seconds and wreck something. Losing money too would feel like being punished twice for one mistake, so here a wrong catch costs you the accuracy bonus instead.

---

## 3. Coins and power-ups in the field

You asked for more chaos. I agree, with one limit: **chaos should come from what happens to the animals, not from more icons on screen.** So there is never more than one line of coins and one power-up at a time.

**Coins hang in the air in a line of five.** Your plunger flies through them and keeps going. Line up a cow *behind* the coins and you get both. $4 each, plus $10 for all five. A new line appears about every 10 seconds.

**Power-ups are things you shoot.** They work at once, there is nothing to store, and the plunger comes straight back. The first comes about 10 seconds in, then one every 12 to 18 seconds. Each leaves after 8 seconds.

| Power-up | What you see | What it does | When |
|---|---|---|---|
| **Runaway clock** | An alarm clock sprinting on little legs | +5 seconds. At most 2 per round | First release |
| **Dinner bell** | A bell on a post | Every animal freezes and stares at you for 5 seconds | First release |
| **Hay bomb** | A hay bale with a lit fuse | Boom. Wanted animals nearby rain into your pen and count while the order still needs them. Others just tumble and get up. Nothing here counts as wrong | First release |
| **Golden animal** | A shiny gold version of a wanted animal, about one round in three | Pays 5 times. Never counts as wrong | First release |
| Triple plunger | Three plungers at once, each grabbing something | Great chaos, but it needs three ropes working at once | Later |
| Helium | Animals float up like balloons | | Later |

No power-up comes twice in a row.

---

## 4. Workshop

A button on the results card, never forced on you. Your gun sits large in the middle and changes as you pick.

**Upgrades: make you better** (5 levels each: $300, $600, $1,200, $2,000, $3,500)
- **Spring:** the plunger flies faster, +6% per level.
- **Winch:** the plunger is back in the gun sooner, 10% less waiting per level.
- **Pocket watch:** start with 2 more seconds per level.

**Plunger heads: change how you play.** Each has a downside, so there is no single best one.
- **Classic:** free.
- **Wide Mouth ($1,500):** grabs 60% wider, flies 25% slower.
- **Toffee ($4,000):** every animal needs one yank less (never below one), but a wrong animal takes 3.5 seconds to wriggle free instead of 2.2.

**Gun designs: whole new guns, not paint colours.** You look at your gun the entire game, so this is where extra designs pay off most. A design changes the shape, the plunger, the rope that comes with it **and the yank sounds**. It never makes you stronger, so you can pick the one you find funniest.

| Design | Idea | Yank sounds | Price | When |
|---|---|---|---|---|
| **Old Red** | The gun from your picture | Rubber and rope | Free | First release |
| **Moo-zooka** | Dented milk can with cow spots and a bell | Moos and cowbell | $800 | First release |
| **Cluck Cannon** | A giant rubber chicken; the plunger comes out of its beak | Squeaky toy | $1,500 | First release |
| **Slide Trombone** | Brass band trombone; the slide moves with every yank | Trombone slides | $2,500 | First release |
| **Sweet Tooth** | Candy-cane barrel, gumball tank, licorice rope | Pops and crunches | $4,000 | First release |
| **Royal Flush** | A golden toilet with a crown. It's a plunger gun, after all | Flushing | $6,000 | First release |
| Frostbite | Carved ice with a frozen fish inside | Cracking ice | | With an update |
| Saucer Sucker | Alien ray gun | Wobbly space noises | | With an update |

**Ropes** can be swapped between designs: rope (free), string of sausages, knitted scarf, fairy lights, $400 to $2,000.

**The workshop itself** is a painted barn workbench with your gun turning slowly in front of it:

```
  < Guns    Heads    Ropes    Upgrades >            $1,240
 +--------------------------------------------------------+
 |        (painted workbench, tools on the wall)          |
 |                                                        |
 |                  [ the gun, turning ]                  |
 |                                                        |
 |   [Old Red]  [Moo-zooka]  [Cluck Cannon]  [ ? ]  [ ? ]  |
 +--------------------------------------------------------+
    Moo-zooka   "Moos when you yoink"      [ BUY  $800 ]
                                           [ PLAY AGAIN ]
```
Tapping a gun fires it once, so you hear it before you buy.

**What else should be customizable? My suggestion: hats for the animals.** You never see yourself in this game, so dressing up a character would be wasted. You stare at the animals all the time, and a giraffe in a party hat screaming past your face is hard to beat. Second choice: decorating the lookout and pen. Both wait for the second release, because the gun comes first.

With about $600 for an average round, a first upgrade is affordable after one round, and everything takes roughly 80 rounds, or about two hours.

---

## 5. Places

**My opinion: a new place must change how you play, not only how it looks.** Each one gets one new rule, its own animals, and its own "mess up your screen" animal, because the skunk was your favourite bit.

**First release: four places** (one more than before)

| Place | Look | Wanted | Wrong | New rule |
|---|---|---|---|---|
| **Sunny Farm** | Your picture | Chicken, pig, cow, giraffe | Skunk (gas on screen), goat (knocks one catch out), bull (knocks out all) | None: learn the game |
| **Farm at Night** | Moon, fireflies, warm barn windows | Same | Same | Animals are dark shapes with glowing eyes until your aim lights them up like a torch. Look before you shoot |
| **Frozen Bay** | Ice, snow, northern lights | Penguin, seal, reindeer | Yeti (snowball splats your screen), polar bear (scares every catch out of the pen) | Everything slides, so aim further ahead |
| **Moon Farm** | Grey craters, Earth in the sky, a barn under a glass dome | The farm animals in fishbowl helmets | Skunk, bull, and an alien badly dressed as a cow (green slime on your screen) | Low gravity: animals hop high and slow, and yanked ones sail over in huge arcs |

**Updates: one new place at a time, in this order**

| Place | Wanted | Wrong | New rule |
|---|---|---|---|
| **Savanna** | Zebra, ostrich, elephant | Lion, monkey that steals your plunger | Stampedes cross the field |
| **Dinosaur Valley** | Baby dinosaurs, long-neck | T. rex that bites your rope | The ground shakes and spoils your aim |
| **Runaway City** | Zoo animals on rooftops | Pigeons (guess what hits your screen), an angry zookeeper | Animals hide behind windows and water tanks |
| **Haunted Swamp** | Frogs, crocodiles, bats | Ghost that blacks out your screen | Fog rolls in and out |

**Why not all eight at once?** A painted background makes a *look* cheap, but every new animal still has to be modelled, animated and given a voice. Moon Farm and Farm at Night add two very different places for almost no new animals. After launch, each new place is also a reason for players to come back.

- **Penguins** belly-slide in groups and need 1 yank. **Seals** pop up from holes in the ice and need 2. **Reindeer** stand far off and need 3. They pay 10, 20 and 40.
- The lookout you stand in changes too: wood on the farm, ice blocks in the bay, a moon lander on the moon.
- Each place has its own stars, and the same rising orders as the farm.

**How places open: by how many right animals you have ever caught.** Farm at Night at 40 (about 3 rounds), Frozen Bay at 120 (about 8 rounds), Moon Farm at 250 (about 16 rounds). I chose this over "earn 3 stars to continue" because the total always goes up, so nobody gets stuck. Stars stay a matter of pride and prize money.

---

## Approaches I considered for the whole game

1. **Rush rounds in a few places (my pick).** Every round is the 60-second rush you liked. Coins improve your gun, and catches open new places. Least new code, quickest retry. Trade-off: it leans on good places and upgrades to stay fresh.
2. **Thirty small levels with fixed goals** ("catch 3 cows in 40 seconds"). Clear progress, but each level must be designed and tested, and it breaks up the rush.
3. **Build up a farm**, where catches earn money while you're away. Good for long play, but it turns a funny shooting game into a waiting game and takes the longest to build.

## First release or later

**First release:** Sunny Farm, Farm at Night, Frozen Bay and Moon Farm; results card with stars and accuracy; coin lines, clock, bell, hay bomb and golden animal; three upgrades, three heads, six gun designs and ropes; varied yank sounds; saving.

**Later, in this order:** animal hats, weekly scoreboard (we already have the code), Savanna, two more guns, triple plunger, the other places, lookout decorations, racing another player.

**Order of work, with stops for you:**
1. One giraffe in the new art, standing in the new field with your painted background. **You judge it.**
2. Sunny Farm complete, with rewards and power-ups. **You play it.** If it isn't fun here, we stop and fix it before making more places.
3. Workshop with Old Red and one funny gun. **You judge the gun.** Then the other four.
4. Farm at Night, Moon Farm, then Frozen Bay. **You play the whole thing.**

If time runs short, Frozen Bay becomes the first update. It is the most expensive part: five new animals.

## Rules the game must keep
- New folder under `games/`, with Three.js, TypeScript and Vite like the test. The test's code is not carried over as a base; its feel and numbers are the reference.
- First shot within 3 seconds of loading: no menu first, straight to the last place played. Places and Workshop are reached from the results card.
- Play again in under 0.4 seconds, also with the Space key.
- Equal play with mouse and touch. Phones get a more forgiving aim, also for coins and power-ups.
- At most 20 MB first download (I aim for under 5), and 60 frames a second on weak laptops and phones. If a device can't keep up, the game lowers sharpness, shadows and grass by itself. Tested on a real phone as soon as Sunny Farm is playable, not at the end.
- Messages stay small, rare and varied, and never cover the plunger, the target or the WANTED board. Screen messes clear within about 3 seconds.
- Every stage of a yank has at least 3 different sounds, never the same one twice in a row.
- The clock never goes above 90 seconds, before or after power-ups.
- Progress saves through `shared/storage.ts`; the portal goes through `shared/portalSdk.ts`. No ads at first, as CrazyGames' Basic Launch has none. A "double your coins" ad can come with Full Launch.
- Suitable for PEGI 12. Original name, look and animals. CrazyGames is for ages 13 and up, so the humour is slapstick for everyone, not a toddler's game.

## Left to the builder
Exact positions and timing, animal paths, screen layouts beyond the sketches, how the save is stored, and all tuning. Every number here is a starting point, to be kept in one tuning file.

## What I need from you
1. Yes, or changes, to this design, including the title.
2. Pictures from Nano Banana. The prompts are ready in [the picture prompts](2026-12-14-plunger-game-picture-prompts.md). Start with the first three: farm background, gun designs, giraffe. If a picture is missing I work from `games/plunger-test/reference/look-01.jpg`, and keep the 3D hills from the proof as the background, so nothing has to wait for you.
