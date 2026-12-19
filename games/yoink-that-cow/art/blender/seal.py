"""The seal, measured on art/src/seal.jpeg. sh art/make.sh seal
No legs: the front flippers hang on the wing bones (they flap when it screams), the back flippers on the tail bones."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from beast import *

FLIP, CHIN, NOSE = lin(0x45484f), lin(0xb9b4a8), lin(0x1e1f23)
# off the sheet: what is drawn on the face (eyes, nose, smile: built as parts; the seal's crown and muzzle colours stay), and every flipper (built as plain dark parts), so the body under them takes the colours round them
face = [(792, 562, 46, 42), (705, 598, 42, 30), [(700, 612), (760, 615), (815, 598), (832, 630), (770, 655), (700, 648)],  # side: eye with its ring, nose, smile
        (262, 562, 40, 38), (362, 562, 40, 38), (312, 655, 95, 72)]  # front: eyes with their rings, nose, mouth and the chin lines under it
flippers = [[(690, 975), (820, 975), (830, 1060), (690, 1060)], [(850, 880), (940, 880), (1020, 1030), (1015, 1065), (840, 1065)], [(1285, 940), (1500, 940), (1500, 1070), (1285, 1070)],
            [(40, 860), (215, 860), (215, 1070), (40, 1070)], [(410, 860), (690, 860), (690, 1070), (410, 1070)], [(1460, 880), (1600, 880), (1600, 1060), (1460, 1060)], [(1900, 880), (2050, 880), (2050, 1060), (1900, 1060)], [(1600, 1060), (1900, 1060), (1900, 1260), (1600, 1260)]]
b = Beast('seal', 1.9, 498, 1035, {'cuts': [685, 1460, 2045], 'side': 1110, 'front': 312, 'back': 1752, 'seeds': [(312, 1050), (1752, 1150)]}, [*face, *flippers], (960, 900))
b.body([(748, 880, 40, 70), (780, 890, 100, 120), (850, 895, 125, 148), (930, 900, 125, 155), (1020, 895, 130, 155), (1110, 920, 105, 140), (1200, 937, 88, 115), (1260, 952, 62, 80), (1300, 985, 25, 35)],
       [(920, 860, 150, 155), (872, 760, 132, 150), (856, 680, 112, 128), (848, 630, 100, 112)],
       [(935, 585, 20, 40), (905, 572, 76, 96), (862, 568, 75, 100), (822, 572, 66, 92), (782, 582, 54, 78), (745, 592, 42, 64), (714, 598, 30, 50), (694, 600, 20, 34), (683, 600, 8, 14)],
       [(900, 820), (862, 700), (842, 620)], (660, 700))
# front flippers: an arm down the side, then a flat paddle that splays out and forward on the ground
for s, n in ((1, 'L'), (-1, 'R')):
    b.bones[f'wing{n}'] = ('body', b.P(880, 880, s * 130))
    b.x.add(*b.tube([(885, 870, 38, 30, s * 128), (878, 940, 36, 28, s * 148), (868, 995, 30, 24, s * 168), (852, 1020, 14, 30, s * 192), (815, 1029, 8, 38, s * 222), (775, 1032, 6, 34, s * 248), (752, 1033, 2, 18, s * 258)], 10, steps=2), FLIP, {f'wing{n}': 1})
# back flippers: a short tail, then two fans lying on the ground
b.tail([(1270, 960, 40, 55), (1320, 980, 26, 40), (1370, 990, 18, 28), (1395, 995, 8, 14)], (1330, 982), fuse=False)
for s in (1, -1):
    v, f = b.tube([(1345, 988, 12, 18, s * 10), (1400, 996, 8, 30, s * 30), (1450, 1002, 5, 44, s * 52), (1478, 1004, 2, 46, s * 64)], 8, steps=2); w = b.tailw(v)
    b.x.add(v, f, FLIP, [{k: float(a[i]) for k, a in w.items()} for i in range(len(v))])
b.eyes((778, 558, 62), 28, lin(0x3a2418), lin(0x4d5057), look=(.38, .03, .92), brow=lin(0x2a2c30), brow_up=34, brow_size=.75)
b.mouth((770, 626), [(775, 640, 14, 42), (742, 643, 18, 46), (714, 638, 18, 40), (696, 635, 12, 26), (688, 631, 5, 12)], [(742, 622, 626, 26), (720, 621, 625, 24), (702, 620, 624, 18), (694, 619, 623, 10)], plain=CHIN, teeth=[(704, 619, 625, 3, 13, 'head')])
# a small dark nose on the tip of the muzzle, two slit nostrils
b.x.add(*b.tube([(716, 586, 7, 13), (704, 588, 13, 22), (690, 592, 12, 20), (680, 595, 6, 10)], 14, steps=2), NOSE, {'head': 1})
for sgn in (1, -1): b.x.add(*b.tube([(686, 600, 4, 4, sgn * 9), (678, 601, 3, 3, sgn * 10), (675, 601, 1, 1, sgn * 11)], 6, steps=1), lin(0x050505), {'head': 1})
# whiskers: thin pale spikes fanning out of the muzzle
WHISK = lin(0xe8e6e0)
b.tuft([(a, y, s * 34, ta, ty, s * tx, 1.6) for s in (1, -1) for a, y, ta, ty, tx in ((725, 606, 668, 582, 112), (728, 612, 660, 612, 124), (730, 618, 668, 642, 118), (734, 622, 694, 660, 104))], WHISK)
b.build(tris=2800)
