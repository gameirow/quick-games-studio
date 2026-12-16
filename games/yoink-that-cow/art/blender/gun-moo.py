"""Moo-zooka, the second gun of art/src/guns.jpeg: a dented milk can with cow spots, a brass grip and a cowbell that swings on every tug. sh art/make.sh gun-moo
Space as Old Red: the barrel lies on the z axis and points forward (+z), its middle at the origin. Picture units are the sheet's 2576-wide ones."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gun-red.py')).read().split('turned([(370')[0].replace("{'cuts': [850], 'side': 590, 'front': 590, 'back': 590}", "{'cuts': [880, 1700], 'side': 1360, 'front': 1360, 'back': 1360}").replace('AXIS = .0015, 355', 'AXIS = .0015, 345'))

# the can, front to back: mouth rim, neck, shoulder, body, the riveted back rim
turned([(1121, 66), (1123, 86), (1138, 90), (1150, 80), (1228, 78), (1262, 98), (1296, 138), (1312, 143), (1556, 143), (1562, 149), (1596, 149), (1601, 136), (1603, 50)], 28)
turned([(1180, 79), (1182, 85), (1196, 85), (1198, 79)], 24)  # a dent ring round the neck
cut([[(1292, 170), (1305, 158), (1455, 160), (1464, 176), (1454, 196), (1300, 196)]], 16)  # the wooden carry handle
cut([[(1352, 214), (1404, 170), (1426, 183), (1378, 216)]], 8)  # its brass arm
cut([[(1438, 178), (1460, 178), (1460, 214), (1438, 214)]], 10)  # and the back bracket
cut([[(1440, 450), (1530, 448), (1545, 495), (1555, 550), (1563, 612), (1548, 640), (1478, 642), (1460, 610), (1462, 560), (1445, 515), (1430, 480)]], 24)  # brass grip
cut([[(1335, 470), (1442, 470), (1442, 522), (1400, 537), (1360, 532), (1335, 500)], [(1356, 482), (1426, 482), (1421, 514), (1366, 516)]], 7)  # trigger guard
cut([[(1394, 478), (1418, 478), (1415, 510), (1402, 530), (1392, 526), (1402, 505)]], 4, 2, 'trigger')
cut([[(1254, 455), (1272, 455), (1274, 496), (1252, 496)]], 5, 2, 'bell')  # the bell's strap
add(tube([(*sheet.at(1262, y), r * K, r * K) for y, r in [(486, 12), (494, 22), (518, 29), (544, 37), (561, 49), (567, 52), (572, 47)]], 20, steps=2), 'bell')
x = Extras(); v, f = tube([(*sheet.at(1119, AXIS), 66 * K, 66 * K), (*sheet.at(1124, AXIS), 66 * K, 66 * K)], 20); x.add(v, f, lin(0x1c1a1c), {'gun': 1}, False)
v, f = tube([(*sheet.at(1262, 568), 8 * K, 8 * K), (*sheet.at(1262, 584), 9 * K, 9 * K)], 10); x.add(v, f, lin(0x6b4a1a), {'bell': 1}, False)  # clapper
build('gun-moo', sheet, parts, {'gun': (None, (0, 0, 0)), 'trigger': ('gun', sheet.at(1400, 478)), 'bell': ('gun', sheet.at(1263, 458))}, x, size=512, ao=(.12, .5), unit=.3)
