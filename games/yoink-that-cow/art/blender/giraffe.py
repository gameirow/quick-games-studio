"""The giraffe, measured on art/src/giraffe.jpeg. blender --background --factory-startup --python art/blender/giraffe.py -- public/art"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from animal import *

K = 5.2 / 1265  # metres a pixel
# painted out of the sheet before it is projected: legs on the far side, and the eyes (they are real balls on the model)
far_front = [(850, 925), (925, 925), (948, 945), (966, 1000), (971, 1060), (970, 1110), (979, 1160), (981, 1230), (972, 1290), (970, 1318), (946, 1338), (936, 1372), (850, 1372)]
far_back = [(1120, 985), (1190, 950), (1222, 1000), (1255, 1042), (1281, 1082), (1296, 1135), (1301, 1200), (1296, 1285), (1290, 1315), (1266, 1336), (1262, 1370), (1120, 1370)]
hind = lambda s: [(372 + s * a, b) for a, b in ((-172, 880), (-118, 900), (-108, 960), (-92, 1020), (-84, 1100), (-82, 1200), (-84, 1290), (-110, 1345), (-172, 1345))]
fore = lambda s: [(1671 + s * a, b) for a, b in ((-62, 1000), (-48, 1080), (-62, 1200), (-62, 1290), (-72, 1340), (-20, 1340), (-20, 985))]
eyes = [(782, 256, 46, 44), (790, 209, 40, 16), (320, 260, 36, 36), (422, 260, 36, 36), (320, 211, 30, 14), (422, 211, 30, 14), (282, 250, 12, 16), (460, 250, 12, 16), (661, 322, 29, 23)]  # the last one: the side view's nostril, the front view has both
far_horn = [(775, 95), (826, 95), (829, 150), (824, 184), (775, 184)]; tail_front = [(340, 972), (398, 972), (404, 1170), (335, 1170)]
sheet = Sheet('giraffe.jpeg', {'cuts': [596, 1440, 1880], 'side': 1110, 'front': 372, 'back': 1671}, [far_front, far_back, hind(1), hind(-1), fore(1), fore(-1), far_horn, tail_front, *eyes], 1373, K)
P = lambda side, y, x=0: sheet.at(side, y, x)
row = lambda side, y, r, w, x=0: (*P(side, y, x), r * K, w * K)

torso = tube([row(864, 832, 12, 20), row(874, 832, 46, 62), row(905, 830, 80, 100), row(950, 815, 114, 126), row(1010, 818, 133, 140), row(1080, 828, 137, 143), row(1150, 837, 125, 141), row(1230, 836, 103, 132), row(1290, 842, 72, 106), row(1318, 850, 42, 66), row(1328, 852, 10, 18)], 32)
NECK = [(1010, 800, 122, 106), (968, 700, 104, 84), (925, 600, 72, 56), (893, 500, 50, 45), (876, 400, 43, 41), (876, 340, 41, 40), (868, 290, 34, 38)]
neck = tube([row(*q) for q in NECK], 26)
head = tube([row(872, 262, 14, 18), row(862, 262, 50, 52), row(836, 264, 78, 78), row(800, 268, 84, 84), row(762, 271, 83, 80), row(728, 288, 66, 66), row(698, 310, 48, 52), row(668, 334, 40, 47), row(643, 346, 34, 44), row(627, 352, 20, 30), row(622, 354, 6, 10)], 28, 2.25)
horns = [tube([row(842, 215, 28, 28, s * 46), row(845, 180, 19, 19, s * 48), row(847, 155, 14, 14, s * 49), row(849, 138, 18, 18, s * 50), row(850, 122, 22, 21, s * 50), row(850, 111, 12, 12, s * 50), row(850, 106, 3, 3, s * 50)], 14) for s in (1, -1)]
def leg(rows, s): return tube([row(a, b, r, w, s * x) for a, b, r, w, x in rows], 18)
FRONT = [(1000, 800, 30, 30, 72), (1000, 850, 56, 48, 84), (1000, 930, 46, 42, 80), (998, 1005, 33, 28, 70), (998, 1060, 26, 23, 64), (999, 1108, 28, 26, 62), (998, 1155, 19, 20, 62), (998, 1235, 17, 18, 62), (998, 1290, 23, 22, 64), (990, 1322, 21, 22, 68), (984, 1336, 29, 29, 72), (978, 1362, 37, 34, 74), (978, 1373, 36, 33, 74)]
BACK = [(1262, 800, 34, 30, 66), (1262, 860, 68, 54, 84), (1268, 940, 60, 50, 90), (1288, 1025, 42, 38, 88), (1312, 1082, 28, 27, 84), (1317, 1140, 20, 22, 82), (1318, 1230, 17, 19, 84), (1318, 1290, 22, 22, 88), (1311, 1322, 21, 23, 92), (1306, 1336, 28, 29, 95), (1300, 1362, 36, 34, 97), (1300, 1373, 35, 33, 97)]
tail = tube([row(1312, 830, 18, 18), row(1336, 880, 14, 14), row(1352, 950, 9, 9), row(1364, 1010, 8, 8), row(1372, 1040, 14, 14), row(1382, 1072, 22, 20), row(1390, 1105, 17, 14), row(1400, 1142, 2, 2)], 8, steps=2)

def ear(s):
    """A leaf, hollow at the front. Points out, a little up and back."""
    n, m, V_, F = 9, 5, [], []; base, tip = np.array(P(846, 238, s * 70)), np.array(P(862, 176, s * 178)); ax = tip - base; L = np.linalg.norm(ax); ax /= L
    up = np.array([0, 1., 0]); up -= ax * ax[1]; up /= np.linalg.norm(up); out = np.cross(ax, up) * s  # towards the front
    for face in (1, 0):
        for i in range(n):
            t = i / (n - 1); w = L * (.085 + .25 * math.sin(math.pi * min(1, t * .98 + .02) ** .8) ** .9) * (1 - t ** 5)
            for j in range(m): u = j / (m - 1) * 2 - 1; V_.append(base + ax * L * t + up * (u * w - .06 * L * math.sin(math.pi * t)) + out * ((u * u - 1) * w * .42 - (0 if face else .028) * (1 - u * u) * (1 - t)))
    for f in (0, 1):
        for i in range(n - 1):
            for j in range(m - 1): a = f * n * m + i * m + j; q = (a, a + m, a + m + 1, a + 1); F.append(q if (f == 0) == (s > 0) else q[::-1])
    return np.array(V_), F

HEAD = P(866, 300); joints = [P(*NECK[1][:2]), P(930, 610), P(893, 500), P(876, 400), HEAD]; EYE = {s: np.array(P(752, 257, s * 60)) for s in (1, -1)}; ER = 37 * K
bones = {'root': (None, (0, 0, 0)), 'body': ('root', P(1090, 830)), 'neck1': ('body', joints[0]), 'neck2': ('neck1', joints[1]), 'neck3': ('neck2', joints[2]), 'neck4': ('neck3', joints[3]), 'head': ('neck4', HEAD), 'jaw': ('head', P(788, 326)),
         'tail1': ('body', P(1318, 840)), 'tail2': ('tail1', P(1360, 990))}
def along(rows, y, s):
    for (a, b, _, _, x), (c, d, _, _, z) in zip(rows, rows[1:]):
        if b <= y <= d: t = (y - b) / (d - b); return P(a + (c - a) * t, y, s * (x + (z - x) * t))
for s, n in ((1, 'L'), (-1, 'R')):
    bones[f'ear{n}'] = ('head', P(846, 238, s * 66)); bones[f'eye{n}'] = bones[f'lid{n}'] = ('head', tuple(EYE[s])); bones[f'brow{n}'] = ('head', P(746, 206, s * 56))
    for k, rows, hip, knee in (('F', FRONT, 860, 1108), ('B', BACK, 870, 1082)): bones[f'{k}{n}1'] = ('body', along(rows, hip, s)); bones[f'{k}{n}2'] = (f'{k}{n}1', along(rows, knee, s))

all_of = lambda b: lambda p: {b: np.ones(len(p))}; below = lambda y0, y1: lambda p: np.clip(((sheet.ground - p[:, 1] / K) - y0) / (y1 - y0), 0, 1)
def legw(n):
    a, b = bones[f'{n}1'][1], bones[f'{n}2'][1]
    def w(p): c = chain(p, [a, b, (b[0], 0, b[2])], [f'{n}1', f'{n}2']); up = np.clip((p[:, 1] - a[1]) / .45 + .5, 0, 1); return {'body': up, **{k: q * (1 - up) for k, q in c.items()}}
    return w
neckw = lambda p: chain(p, [P(1040, 830), *joints, P(800, 270)], ['body', 'neck1', 'neck2', 'neck3', 'neck4', 'head'])
# the lower lip and jaw: a part of its own, so the mouth can open wide
jaw = tube([row(800, 326, 14, 40), row(770, 332, 24, 56), row(735, 345, 22, 52), row(706, 362, 24, 48), row(682, 373, 20, 45), row(656, 373, 15, 40), row(638, 372, 10, 30), row(632, 372, 3, 10)], 14, 2.3, steps=2)
parts = [dict(mesh=torso, weight=all_of('body')), dict(mesh=neck, weight=neckw, front=below(405, 450)), dict(mesh=head, weight=all_of('head')), *[dict(mesh=h, weight=all_of('head')) for h in horns],
         dict(mesh=tail, weight=lambda p: chain(p, [P(1318, 840), P(1360, 990), P(1400, 1142)], ['tail1', 'tail2']), front=False, back=False, fuse=False), dict(mesh=jaw, weight=all_of('jaw'), fuse=False, back=False)]
for s, n in ((1, 'L'), (-1, 'R')): parts += [dict(mesh=leg(FRONT, s), weight=legw('F' + n), back=False), dict(mesh=leg(BACK, s), weight=legw('B' + n), front=False), dict(mesh=ear(s), weight=all_of('ear' + n), side=.001, fuse=False)]

x = Extras(); BLACK, WHITE, IRIS, SKIN, DARK, RED = lin(0x160c08), lin(0xfffdf8), lin(0x8a4f1c), lin(0xf0cd93), lin(0x4a2716), lin(0x6b1f22)
for s, n in ((1, 'L'), (-1, 'R')):
    look = np.array((s * .62, -.02, .80)); v, f, c = ball(EYE[s], ER, look, [(.01, BLACK), (13, BLACK), (13.1, IRIS), (23, IRIS * .8), (24, DARK), (26, DARK), (26.1, WHITE), (45, WHITE), (65, WHITE), (90, WHITE), (115, WHITE * .9)], 14); x.add(v, f, c, {f'eye{n}': 1}, False)
    g = look * ER + np.array([s * -.1, .26, .08]) * ER; v, f, c = ball(EYE[s] + g * .97, ER * .11, g, [(.01, WHITE), (90, WHITE)], 8); x.add(v, f, c, {f'eye{n}': 1}, False)  # glint
    v, f, c = ball(EYE[s], ER * 1.07, (s * .30, .78, -.55), [(a, SKIN * k) for a, k in ((.01, 1), (25, 1), (50, 1), (72, .97), (88, .86), (90, .3), (91, .25))], 14); x.add(v, f, c, {f'lid{n}': 1}, False)  # half a shell over the eye
    b = tube([(*(np.array(P(746, 206, s * 56)) + np.array(o) * K), r * K, 4 * K) for o, r in (((s * -26, -3, 18), 1.5), ((s * -14, 4, 15), 5), ((s * 4, 8, 8), 6), ((s * 20, 4, -4), 5), ((s * 30, -6, -14), 1.5))], 8, steps=2); x.add(*b, DARK, {f'brow{n}': 1}, False)
# mane: ragged tufts down the back of the neck
ridge = np.array([P(*q) for q in [(846, 190), (880, 222), (906, 290), (922, 360), (936, 430), (951, 500), (972, 560), (1010, 612), (1062, 660), (1090, 684)]]); run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(ridge, axis=0), axis=1))]; rng = np.random.default_rng(4)
at = lambda t: np.array([np.interp(min(1, t) * run[-1], run, ridge[:, k]) for k in range(3)]); N = 34
for i in range(N):
    t = i / N; a, b = at(t), at((i + 1.5) / N); d = b - a; d /= np.linalg.norm(d); o = np.array([0, -d[2], d[1]]); o = o if o[2] < 0 else -o
    big = math.sin(math.pi * (.12 + .86 * t)) ** .6; h = (30 + rng.random() * 12) * K * big; w = np.array([11 * K * (.6 + .5 * big), 0, 0]); tone = .8 + rng.random() * .45
    wa, wb = [{'head': 1} if u < .12 else {k: float(q[0]) for k, q in neckw(p[None]).items() if q[0] > .02} for p, u in ((a, t), (b, (i + 1.5) / N))]
    x.add([a - o * .06 + w, a - o * .06 - w, b - o * .06 - w, b - o * .06 + w, a + o * h * .62 + d * .01, b + o * h + d * .05], [(0, 3, 5, 4), (1, 4, 5, 2), (0, 4, 1), (3, 2, 5)], [DARK * .7 * tone] * 4 + [DARK * 1.5 * tone, DARK * 1.9 * tone], [wa, wa, wb, wb, wa, wb])
# inside the mouth: dark roof and floor, a dark lining at the back that stretches as the jaw drops, a tongue and teeth
U = [(738, 44), (706, 43), (682, 41), (660, 37), (645, 29), (638, 14)]; line = U + [(p, -w) for p, w in reversed(U)]; m = len(line); both = lambda fs: fs + [q[::-1] for q in fs]; fan = [(0, i, i + 1) for i in range(1, m - 1)]
lip = lambda p: np.interp(p, [630, 660, 700, 725], [374, 372, 356, 348]); rim = lambda p: np.interp(p, [638, 656, 682, 706, 735], [361, 357, 352, 337, 322])
x.add([P(p, lip(p) + 2, w * .94) for p, w in line], both(fan), RED * .5, {'head': 1}, False); x.add([P(p, rim(p) - 1, w * .9) for p, w in line], both(fan), RED * .7, {'jaw': 1}, False)
back = [line[1], line[0], line[-1], line[-2]]; x.add([P(p, lip(p) - 8, w * .98) for p, w in back] + [P(p, rim(p) + 6, w * .98) for p, w in back], both([(i, i + 1, i + 5, i + 4) for i in range(3)]), RED * .6, [{'head': 1}] * 4 + [{'jaw': 1}] * 4, False)
x.add(*tube([row(725, 322, 5, 16), row(706, 331, 9, 25), row(682, 344, 9, 25), row(662, 351, 6, 19), row(652, 354, 2, 7)], 10, steps=2), lin(0xd9717a), {'jaw': 1}, False)
for w in (-27, -16.5, -5.6, 5.6, 16.5, 27): px = 643 + abs(w) * .45; x.add(*tube([row(px, 364, 3.4, 5.2, w), row(px - 1, 350, 3.6, 5.2, w), row(px - 1, 346, 1, 3, w)], 6, steps=1), lin(0xfff6df), {'jaw': 1}, False)
build('giraffe', sheet, parts, bones, x, tris=4300)
