"""Coins and power-ups: coin, runaway clock, dinner bell, hay bomb. Built big and simple, so they read at 70 m.
blender --background --factory-startup --python art/blender/pickups.py -- public/art   (or: sh art/make.sh pickups)
Front faces -Y (towards the player). Each model's origin is on the ground under it; the coin's is its middle."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
random.seed(11)

def lathe(b, m, prof, cols, n=20):
    """Turns a profile [(radius, height), ...] round local Z, from the bottom middle out and up to the top middle. cols: one colour per segment."""
    for j in range(len(prof) - 1):
        (r0, h0), (r1, h1) = prof[j], prof[j + 1]; nr, nh = h1 - h0, -(r1 - r0); L = math.hypot(nr, nh) or 1; nr, nh = nr / L, nh / L; c = cols[j] if isinstance(cols[j], list) else lin(cols[j])
        for i in range(n):
            a, e = i / n * math.tau, (i + 1) / n * math.tau; P = lambda r, h, t: m @ V((r * math.cos(t), r * math.sin(t), h)); N = lambda t: (m.to_3x3() @ V((nr * math.cos(t), nr * math.sin(t), nh))).normalized()
            if r0 == 0: b.face([P(0, h0, a), P(r1, h1, e), P(r1, h1, a)], [c] * 3, [N(a), N(e), N(a)])
            elif r1 == 0: b.face([P(r0, h0, a), P(r0, h0, e), P(0, h1, a)], [c] * 3, [N(a), N(e), N(a)])
            else: b.face([P(r0, h0, a), P(r0, h0, e), P(r1, h1, e), P(r1, h1, a)], [c] * 4, [N(a), N(e), N(e), N(a)])

FACE = M.Rotation(math.pi / 2, 4, 'X')  # local +Z to -Y: towards the player

def coin():
    b = Build(); G, D, E, L = 0xf2b52a, 0xc98818, 0xa8670f, 0xffe27a
    prof = [(0, -.13), (.58, -.13), (.62, -.09), (.8, -.09), (.92, -.05), (.92, .05), (.8, .09), (.62, .09), (.58, .13), (0, .13)]
    lathe(b, FACE, prof, [L, D, G, E, E, E, G, D, L], 26)
    for s in (-1, 1):  # a star stamped on both sides
        for k in range(5):
            a = k / 5 * math.tau; t = V((math.sin(a) * .34, 0, math.cos(a) * .34)); w = V((math.cos(a), 0, -math.sin(a))) * .11; y = s * .16
            q = [V((0, y, 0)), V((w.x, y, w.z)), V((t.x, y, t.z)), V((-w.x, y, -w.z))]; b.face(q if s < 0 else q[::-1], lin(0xfff3b0))
    return b.finish('coin', ao=.25, reach=.5, floor=False)

def clock():
    b = Build(); RED, DK, FACEC, BRASS, INK = 0xe2412f, 0x9e2418, 0xfff5dc, 0xf1bd3c, 0x2a1d17; H = 2.05
    body = M.Translation((0, 0, H)) @ FACE
    lathe(b, body, [(0, -.34), (.92, -.34), (1.04, -.24), (1.06, 0), (1.04, .24), (.96, .33), (.86, .33), (.86, .28), (0, .28)], [DK, DK, RED, RED, RED, RED, 0xc93526, FACEC], 24)
    for k in range(12):  # hour marks
        a = k / 12 * math.tau; big = k % 3 == 0; b.at(math.sin(a) * .7, -.29, H + math.cos(a) * .7, .07 if big else .05, .03, .17 if big else .09, lin(INK), (0, -a, 0))
    b.at(.2, -.31, H + .14, .08, .03, .55, lin(INK), (0, -.9, 0)); b.at(-.05, -.32, H + .3, .06, .03, .7, lin(INK), (0, .2, 0)); b.at(0, -.33, H, .13, .03, .13, lin(BRASS))
    for s in (-1, 1):  # twin bells and their feet
        m = M.Translation((s * .62, 0, H + .78)) @ M.Rotation(-s * .62, 4, 'Y'); lathe(b, m, [(0, -.02), (.44, 0), (.42, .16), (.32, .32), (.14, .41), (0, .43)], [BRASS, BRASS, 0xf8d266, 0xffe590, 0xffe590], 16)
        b.at(s * .55, 0, H - .95, .12, .12, .3, lin(BRASS), (0, -s * .5, 0))
    b.at(0, 0, H + 1.18, .1, .1, .32, lin(BRASS)); b.at(0, 0, H + 1.36, .26, .2, .2, lin(BRASS)); b.at(0, 0, H + .95, .42, .07, .07, lin(DK))  # hammer
    ob = b.finish('clock', ao=.45, reach=.8, floor=False)
    for s, n in ((-1, 'clockLegL'), (1, 'clockLegR')):  # little legs, origin at the hip so they can run
        g = Build(); g.at(0, 0, -.42, .13, .13, .84, lin(INK)); g.at(0, -.13, -.9, .34, .5, .2, lin(0xffffff), top=1, low=.8); g.at(0, -.36, -.93, .3, .06, .14, lin(RED))
        leg = g.finish(n); leg.location = (s * .45, 0, H - .95); leg.parent = ob
    return ob

def bell():
    b = Build(); BRASS, WOOD, ROPE = 0xeab23a, 0x6e472b, 0xd9b77a
    for s in (-1, 1): timber(b, (s * 1.05, 0, -.3), (s * 1.05, 0, 3.55), .24, .24, 0x5f3d25, 0xa8744a, 8)
    timber(b, (-1.35, 0, 3.4), (1.35, 0, 3.4), .26, .3, 0x5f3d25, 0xa8744a, 8); b.at(0, 0, 3.6, 2.9, .5, .12, lin(0xb8402c), top=1.1)  # little red roof
    lathe(b, M.Translation((0, 0, 1.75)), [(0, .08), (.88, 0), (.84, .12), (.64, .36), (.54, .75), (.48, 1.05), (.3, 1.2), (0, 1.24)], [0x5a3a12, BRASS, 0xf2c24e, 0xf6cd5e, 0xfadb7a, 0xffe9a0, 0xffe9a0], 22)
    b.at(0, 0, 3.12, .14, .14, .3, lin(0x3b2a20)); lathe(b, M.Translation((0, 0, 1.52)), [(0, 0), (.16, .04), (.18, .16), (0, .3)], [0x5a3a12, 0x6e4a1c, 0x6e4a1c], 10)  # clapper
    for k in range(7): b.at(.02 * math.sin(k), -.02, 1.45 - k * .17, .07, .07, .19, lin(ROPE, .08))
    return b.finish('bell', ao=.5, reach=1.2)

def haybomb():
    b = Build(); A, B = lin(0xc38a32), lin(0xf3cf6d); mix = lambda t: [x + (y - x) * max(0, min(1, t)) for x, y in zip(A, B)]; W, D, Hh = 1.9, 1.15, 1.2
    for i in range(9):  # a square bale: flakes of straw side by side
        x = -W / 2 + (i + .5) * W / 9; b.at(x + (R() - .5) * .03, (R() - .5) * .04, Hh / 2, W / 9 + .02, D + (R() - .5) * .05, Hh + (R() - .5) * .05, mix(.35 + R() * .5), top=1.12, low=.75)
    for x in (-.45, .45):  # twine
        for (y, z, sy, sz) in ((-D / 2 - .025, Hh / 2, .03, Hh + .06), (D / 2 + .025, Hh / 2, .03, Hh + .06), (0, Hh + .025, D + .06, .03)): b.at(x, y, z, .07, sy, sz, lin(0x8a5a2e))
    for k in range(70):  # loose straws
        x, y = (R() - .5) * W, (R() - .5) * D; b.at(x, y, Hh + .02, .5 * R() + .15, .025, .02, mix(.6 + R() * .4), (0, (R() - .5) * .5, R() * math.tau))
    for k, x in enumerate((-.24, 0, .24)):  # three sticks of dynamite strapped on the front
        lathe(b, M.Translation((x, -D / 2 - .17, .15)), [(0, 0), (.13, 0), (.13, .95), (0, .95)], [0xb02a20, 0xd8382a, 0xf0e2c0], 12)
    b.at(0, -D / 2 - .17, .62, .78, .3, .1, lin(0x2a1d17))
    p = V((0, -D / 2 - .17, 1.1))  # the fuse, curling up
    for k in range(9): q = p + V((math.sin(k * .7) * .07, -math.cos(k * .7) * .03, .1)); b.beam(p, q, .05, .05, lin(0x3a2c22)); p = q
    ob = b.finish('haybomb', ao=.5, reach=1)
    s = Build()  # the spark: drawn bright in the game
    for k in range(6): a = k / 6 * math.tau; s.at(0, 0, 0, .34, .06, .06, [1, .85, .3], (0, a, k * .9))
    sp = s.finish('haySpark'); sp.location = p + V((0, 0, .06)); sp.parent = ob
    return ob

clear(); root = bpy.data.objects.new('pickups', None); bpy.context.scene.collection.objects.link(root)
for i, o in enumerate((coin(), clock(), bell(), haybomb())): o.parent = root; o.location.x += i * 4
export(root, 'pickups', **PAINTED)
