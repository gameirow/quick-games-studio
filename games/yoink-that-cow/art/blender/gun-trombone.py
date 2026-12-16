"""Slide Trombone, the fourth gun of art/src/guns.jpeg: a brass band trombone whose top slide moves with every yank. sh art/make.sh gun-trombone
Space as Old Red: the barrel lies on the z axis and points forward (+z), its middle at the origin. Picture units are the sheet's 2576-wide ones."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gun-red.py')).read().split('turned([(370')[0].replace("{'cuts': [850], 'side': 590, 'front': 590, 'back': 590}", "{'cuts': [880], 'side': 500, 'front': 500, 'back': 500}").replace('AXIS = .0015, 355', 'AXIS = .0015, 1016'))
T = lambda rows, n=20, bone='gun', steps=8: add(tube([(*sheet.at(a, y, s), r * K, r * K) for a, y, s, r in rows], n, steps=steps), bone)
P = lambda pts, r, n=20, bone='gun': T([(a, y, 0, r) for a, y in pts], n, bone)
turned([(193, 128), (196, 137), (204, 136), (216, 120), (240, 90), (265, 66), (290, 49), (320, 37), (360, 29), (420, 25), (500, 23), (752, 22), (754, 25), (768, 25), (770, 22), (792, 22)], 40)  # bell and main tube
P([(790, 1016), (826, 1020), (850, 1046), (856, 1094), (846, 1138), (816, 1162), (770, 1166), (634, 1166)], 21)  # the big U bend and its lower run into the third valve
P([(789, 1036), (789, 1150)], 4, 10); T([(778, 1095, -5, 19), (778, 1095, 5, 19)], 24, steps=1)  # brace and water-key wheel
P([(632, 1128), (718, 1128), (740, 1136), (742, 1146)], 10)  # the small slide behind the valves
P([(550, 1156), (420, 1156), (376, 1159), (358, 1173), (362, 1190), (386, 1196), (550, 1196)], 12)  # the lower loop on the left
P([(403, 1036), (403, 1154)], 4, 10)  # its brace
add(tube([(*sheet.at(489 + 13 * math.cos(a), 1121 + 13 * math.sin(a)), 3.5 * K, 3.5 * K) for a in np.linspace(0, 2 * math.pi, 25)], 10, cap=False, steps=1))  # finger ring
for c in (550, 590, 632):
    T([(c, y, 0, r) for y, r in [(944, 4), (946, 16), (956, 16), (958, 6), (975, 6), (977, 18), (1000, 18), (1002, 15), (1234, 15), (1236, 17), (1248, 17), (1250, 6)]], 24, steps=1)  # button, stem, cap, cylinder, bottom cap
for a, b in ((486, 516), (675, 705)):
    m = (a + b) / 2; T([(m, y, 0, r) for y, r in [(893, 4), (895, 15), (934, 15), (938, 8), (1004, 8), (1008, 12)]], 20, steps=1)  # the posts the slide runs through
T([(m, 916, 0, r) for m, r in [(370, 6), (374, 17), (384, 22), (410, 24), (450, 20), (476, 16), (486, 15)]], 24, 'slide')  # left wooden grip
T([(m, 916, 0, r) for m, r in [(486, 8), (700, 8)]], 16, 'slide')  # steel rod
T([(m, 916, 0, r) for m, r in [(700, 15), (712, 16), (750, 21), (776, 23), (788, 18), (794, 6)]], 24, 'slide')  # right wooden grip
x = Extras(); v, f = tube([(*sheet.at(191, AXIS), 24 * K, 24 * K), (*sheet.at(196, AXIS), 24 * K, 24 * K)], 18); x.add(v, f, lin(0x1c1a1c), {'gun': 1}, False)
build('gun-trombone', sheet, parts, {'gun': (None, (0, 0, 0)), 'slide': ('gun', sheet.at(590, 916))}, x, size=1024, ao=(.12, .5), unit=.3)
