"""The penguin, measured on art/src/penguin.jpeg. sh art/make.sh penguin
Stands upright: the body is an egg on two short legs, the flippers hang on the wing bones (they flap when it screams), the lower beak is the jaw."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from beast import *

FLIP, ORANGE, BEAK, CLAW = lin(0x2e323a), lin(0xf08a30), lin(0x3c4049), lin(0x2a2a2e)
# off the sheet: what is drawn on the face (eyes with their rings, beak and smile: built as parts) and the feet (orange parts of their own)
face = [(927, 420, 36, 34), [(700, 405), (880, 410), (900, 440), (885, 490), (700, 492)],  # side: eye, beak
        (347, 427, 32, 32), (460, 427, 32, 32), (400, 468, 58, 42)]  # front: eyes, beak and smile
feet = [[(780, 1150), (1010, 1150), (1010, 1255), (780, 1255)], [(180, 1135), (345, 1135), (345, 1255), (180, 1255)], [(455, 1135), (625, 1135), (625, 1255), (455, 1255)],
        [(1415, 1140), (1565, 1140), (1565, 1230), (1415, 1230)], [(1700, 1140), (1850, 1140), (1850, 1230), (1700, 1230)]]
b = Beast('penguin', 1.85, 340, 1240, {'cuts': [715, 1310, 1960], 'side': 1000, 'front': 400, 'back': 1635, 'seeds': [(400, 1190), (1635, 1240), (1120, 1200)]}, [*face, *feet], (1000, 900))
b.body([(1030, 1172, 30, 40), (1032, 1140, 120, 110), (1022, 1060, 190, 172), (1004, 950, 196, 197), (985, 800, 185, 190), (975, 680, 160, 165), (975, 610, 140, 140)],
       [(978, 600, 135, 135), (975, 555, 125, 125), (968, 520, 118, 115)],
       [(1098, 452, 22, 34), (1075, 444, 90, 100), (1022, 436, 106, 120), (960, 438, 106, 120), (902, 448, 88, 104), (866, 458, 64, 78), (850, 462, 34, 44), (845, 462, 10, 14)],
       [(980, 640), (975, 560), (975, 470)], (540, 580))
b.leg('B', [(955, 1090, 34, 34, 128), (950, 1140, 26, 26, 132), (945, 1180, 22, 22, 134), (942, 1205, 20, 20, 135)], 1110, 1165)
for s, n in ((1, 'L'), (-1, 'R')):
    # flippers: long flat paddles from the shoulder, splaying out towards the tip
    b.bones[f'wing{n}'] = ('body', b.P(990, 600, s * 145))
    b.x.add(*b.tube([(990, 590, 30, 16, s * 138), (1015, 670, 52, 16, s * 172), (1040, 790, 58, 15, s * 196), (1055, 900, 48, 13, s * 214), (1064, 980, 30, 10, s * 230), (1064, 1030, 6, 5, s * 238)], 10, steps=2), FLIP, {f'wing{n}': 1})
    # webbed orange feet pointing forward, with three dark claws
    foot = {f'B{n}2': 1}
    b.x.add(*b.tube([(965, 1212, 12, 34, s * 135), (915, 1222, 11, 50, s * 135), (865, 1231, 7, 58, s * 135), (840, 1235, 3, 44, s * 135)], 10, steps=2), ORANGE, foot)
    for d in (-40, 0, 40): b.x.add(*b.tube([(848, 1234, 5, 5, s * (135 + d)), (830, 1238, 3, 3, s * (135 + d * 1.1)), (818, 1240, 1, 1, s * (135 + d * 1.15))], 5, steps=1), CLAW, foot)
b.tail([(1160, 1060, 50, 70), (1215, 1105, 32, 46), (1258, 1132, 16, 22), (1290, 1146, 4, 5)], (1215, 1105))
b.eyes((884, 416, 76), 29, lin(0x5a3418), lin(0x30343c), look=(.40, .05, .92), brow=lin(0x16181c), brow_up=36, brow_size=.8, lid_to=(.30, .45, -.84))
# the beak: a grey upper half with a slight hook, the orange lower half opens as the jaw
b.x.add(*b.tube([(885, 440, 24, 32), (845, 443, 19, 25), (795, 446, 14, 17), (750, 450, 9, 11), (726, 455, 5, 6), (716, 461, 1, 2)], 12, steps=2), BEAK, {'head': 1})
b.mouth((880, 456), [(888, 463, 14, 28), (845, 463, 11, 21), (795, 462, 8, 14), (750, 461, 5, 8), (728, 460, 2, 3)], [(862, 452, 456, 18), (822, 452, 456, 14), (785, 453, 457, 9)], plain=ORANGE, n=10)
b.build(tris=2800)
