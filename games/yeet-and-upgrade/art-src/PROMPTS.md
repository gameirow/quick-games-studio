# Yeet & Upgrade: background skyline strips (Nano Banana, Gemini app)

Each zone gets one wide, distant skyline strip. It replaces the procedural "far" layer (slow parallax, behind
the street and the gameplay). Everything with a hitbox, the intern, the sky gradient, clouds and the near street
stay procedural. If a strip is missing, the game draws the old procedural layer, so nothing breaks.

## How to use
1. Open Gemini, paste **prompt 1 (Monday)**. Regenerate until you like it. If it comes back square, reply
   "make it 21:9, much wider, same picture".
2. For prompt 2, **attach the Monday image you liked** and say "same art style as this image", then paste the prompt.
   That keeps the zones consistent.
3. Save into this folder (`games/yeet-and-upgrade/art-src/`) as `monday.png` and `tuesday.png`
   (jpg/jpeg/webp are fine too).
4. Tell Claude. `python scripts/bg-strips.py` (run by Claude) keys out the magenta sky, blends the left and
   right edges so the strip repeats seamlessly, and writes small WebP files to `public/art/`.

What makes a good strip:
- flat, simple shapes, **no black outlines**, soft and slightly washed out (it is far away; the intern must pop);
- buildings standing on one flat line along the bottom edge, nothing cut off at the top;
- sky a single flat colour (magenta), nothing floating in it (no sun, clouds, birds: the game draws those);
- no people, no text, no logos.

## 1. Monday (office / downtown)
Very wide 21:9 horizontal 2D side-scrolling game background layer, straight side view, no perspective. A distant
downtown business district on a bright Monday morning: a continuous row of plain office towers of varied heights
and widths with neat rows of small windows, a few rooftop water tanks, antennas and one construction crane, a
lower row of hazier towers behind them, small round trees along the base. Flat vector cartoon style, simple
geometric shapes, soft flat shading in two or three tones, no outlines, slightly washed-out hazy look of
something far away. Low-contrast pale blue-grey palette: #a9c4dc, #c4d8ea, #8fa9c2, with a few warm cream
windows. All buildings stand on one flat baseline along the very bottom edge of the image; the skyline runs off
both the left and the right edge. Everything above the buildings is a flat solid pure magenta (#FF00FF)
background. No sun, no clouds, no birds, no people, no text, no logos, no signs.

## 2. Tuesday (suburb)
Same art style as the attached image. Very wide 21:9 horizontal 2D side-scrolling game background layer,
straight side view, no perspective. A distant sunny suburb on gentle rolling green hills: rows of small houses
with pitched roofs in muted peach, cream and soft coral, round puffy trees and hedges between them, a water tower
on a hill, a little church steeple, a few picket fences. Flat vector cartoon style, simple shapes, soft flat
shading in two or three tones, no outlines, slightly washed-out hazy look of something far away. Low-contrast
palette of soft greens #b9dfb0, #9fcf94, #cfe8c6 with muted roofs #e9a98c, #f3d6b8. Everything stands on one
flat baseline along the very bottom edge; the hills and houses run off both the left and the right edge.
Everything above is a flat solid pure magenta (#FF00FF) background. No sun, no clouds, no birds, no people,
no text, no logos.

---

# The other seven days (Nano Banana 3)

For every one: **attach `monday.jpeg` and `tuesday.jpeg`** so the style matches, ask for **21:9**, and save the result here
under the file name in the title. Then tell Claude "Wednesday is in the folder" (one at a time is fine).

Watch the sky colour: some use **green** instead of magenta, because those scenes are pink or purple themselves.
Regenerate if you see: black outlines, text, people, a sun or moon, or anything cut off at the top.

## 3. Wednesday, `wednesday.png` (desert, "hump day")
Same art style as the attached images. Very wide 21:9 horizontal 2D side-scrolling game background layer, straight side
view, no perspective. A distant warm desert: layered flat-topped sandstone mesas and two rock arches, smooth rounded
dunes shaped like camel humps in front, a small adobe village with domes and a round tower, a few tall saguaro cacti,
a tiny oasis with three palm trees, an old wooden water tower and a windmill. Flat vector cartoon style, simple shapes,
soft flat shading in two or three tones, no outlines, slightly washed-out hazy look of something far away. Low-contrast
palette of sand #f2c98a, #e8b673, #fbe3bd, dusty rose rock #d99a78 and muted sage green #9fb58a. Everything stands on one
flat baseline along the very bottom edge and runs off both the left and the right edge. Everything above is a flat solid
pure magenta (#FF00FF) background. No sun, no clouds, no birds, no people, no animals, no text, no logos.

## 4. Thursday, `thursday.png` (beach)
Same art style as the attached images. Very wide 21:9 horizontal 2D side-scrolling game background layer, straight side
view, no perspective. A distant sunny seaside town across a calm bay: a low strip of turquoise sea along the whole bottom
with a few soft white wave lines, behind it a row of pastel beach hotels and striped beach huts, a red-and-white
lighthouse on a rocky headland, a wooden pier with a small ferris wheel, moored white sailboats, palm trees, soft green
cliffs at the back. Flat vector cartoon style, simple shapes, soft flat shading in two or three tones, no outlines,
slightly washed-out hazy look of something far away. Low-contrast palette of aqua #7fd0e0, #a9e2ea, cream #fbeed2, coral
#f2b49c and mint #a8d8bf. The water fills the very bottom edge in one flat turquoise tone; the scene runs off both the
left and the right edge. Everything above is a flat solid pure magenta (#FF00FF) background. No sun, no clouds, no birds,
no people, no text, no logos.

## 5. Friday, `friday.png` (city at night) - GREEN sky
Same art style as the attached images, but at night. Very wide 21:9 horizontal 2D side-scrolling game background layer,
straight side view, no perspective. A distant big-city nightlife skyline: tall dark purple skyscrapers of varied shapes
with many small warm yellow lit windows, an art-deco tower with a lit crown, a round rooftop bar, a theatre front with
glowing pink and cyan neon strips (no letters), a lit suspension bridge, rooftop water tanks and antennas with small red
lights. Flat vector cartoon style, simple shapes, soft flat shading in two or three tones, no outlines, hazy look of
something far away. Palette of deep indigo #3d2d6e, #4c3a85, #2b2054, with accents of warm yellow #ffd86b, neon pink
#ff5fa8 and cyan #59f3ff. All buildings stand on one flat baseline along the very bottom edge and run off both the left
and the right edge. Everything above is a flat solid pure green (#00FF00) background. No green anywhere in the scene. No
moon, no stars, no clouds, no people, no text, no letters, no logos.

## 6. The Weekend, `weekend.png` (festival) - GREEN sky
Same art style as the attached images. Very wide 21:9 horizontal 2D side-scrolling game background layer, straight side
view, no perspective. A distant cheerful summer festival and funfair: a big ferris wheel, a looping roller coaster, striped
circus tents with little flags, a festival stage with round speakers, a carousel, a bouncy castle, strings of bunting
between poles, candy-coloured food stalls, rounded pink trees. Flat vector cartoon style, simple shapes, soft flat
shading in two or three tones, no outlines, slightly washed-out hazy look of something far away. Low-contrast candy palette
of pink #ffb0d6, peach #ffd0a8, soft yellow #fff0a8, sky blue #b5e2ff and lilac #d9c2ff. Everything stands on one flat
baseline along the very bottom edge and runs off both the left and the right edge. Everything above is a flat solid pure
green (#00FF00) background. No green anywhere in the scene. No sun, no clouds, no balloons in the sky, no people, no text,
no logos.

## 7. The Airport, `airport.png`
Same art style as the attached images. Very wide 21:9 horizontal 2D side-scrolling game background layer, straight side
view, no perspective. A distant modern airport: a long glass terminal with a wavy roof, a tall control tower, jet bridges,
parked white passenger planes with plain coloured tails seen from the side, two rounded hangars, a radar dish, a car park
building, low blue hills behind. Flat vector cartoon style, simple shapes, soft flat shading in two or three tones, no
outlines, slightly washed-out hazy look of something far away. Low-contrast palette of cool blue-grey #a7bed6, #c5d6e6,
#8aa3bd, white and small accents of orange #f2a65a and teal #6fb7bd. Everything stands on one flat baseline along the very
bottom edge and runs off both the left and the right edge. Everything above is a flat solid pure magenta (#FF00FF)
background. No sun, no clouds, no planes in the air, no people, no text, no logos.

## 8. Holiday Island, `island.png` (sunset) - GREEN sky
Same art style as the attached images, but at sunset. Very wide 21:9 horizontal 2D side-scrolling game background layer,
straight side view, no perspective. A distant tropical island at sunset: a low strip of purple sea with warm orange
reflections along the whole bottom, behind it a flat-topped volcano, jungle hills with palm tree silhouettes, overwater
bungalows with thatched roofs on stilts joined by a wooden walkway, a small waterfall, two carved stone heads, outrigger
canoes on the beach, tiny warm lanterns. Flat vector cartoon style, simple shapes, soft flat shading in two or three tones,
no outlines, hazy look of something far away. Low-contrast palette of plum #7a3f7a, dusty rose #c0607e, deep violet
#4a2f78, with warm orange #ffb36b light edges. The water fills the very bottom edge in one flat deep violet tone; the scene
runs off both the left and the right edge. Everything above is a flat solid pure green (#00FF00) background. No green
anywhere in the scene (plants are plum and violet). No sun, no clouds, no birds, no people, no text, no logos.

## 9. Out of Office, `space.png` (the moon) - GREEN sky
Same art style as the attached images, but on the moon at night. Very wide 21:9 horizontal 2D side-scrolling game
background layer, straight side view, no perspective. A distant moon base: layered grey-blue crater rims and rounded moon
mountains, glass habitat domes with warm light inside, connecting tubes, a retro rocket standing on a launch pad, a big
satellite dish, solar panels, a parked moon rover, a half-built dome with a small crane. Flat vector cartoon style, simple
shapes, soft flat shading in two or three tones, no outlines, hazy look of something far away. Low-contrast palette of
slate blue #262a50, #3a3f6e, #565c8c, pale grey #9fa4c4, with accents of warm yellow #ffd86b and orange #ff9a5c. Everything
stands on one flat baseline along the very bottom edge and runs off both the left and the right edge. Everything above is a
flat solid pure green (#00FF00) background. No green anywhere in the scene. No planets, no stars, no people, no astronauts,
no flags, no text, no logos.
