"""Sweet Tooth, the fifth gun of art/src/guns.jpeg: a candy-cane barrel and a gumball tank that jiggles on every shot. sh art/make.sh gun-sweet
Space as Old Red: the barrel lies on the z axis and points forward (+z), its middle at the origin. Picture units are the sheet's 2576-wide ones."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gun-red.py')).read().split('turned([(370')[0].replace("{'cuts': [850], 'side': 590, 'front': 590, 'back': 590}", "{'cuts': [940, 1720], 'side': 1395, 'front': 1395, 'back': 1395}").replace('AXIS = .0015, 355', 'AXIS = .0015, 1057'))
T = lambda rows, n=20, bone='gun', steps=8: add(tube([(*sheet.at(a, y, s), r * K, r * K) for a, y, s, r in rows], n, steps=steps), bone)
turned([(1111, 58), (1114, 80), (1120, 83), (1176, 83), (1180, 75), (1392, 75), (1394, 80), (1410, 80), (1412, 74), (1546, 74), (1548, 81), (1582, 81), (1586, 42), (1608, 16), (1626, 16), (1628, 40), (1636, 47), (1666, 47), (1674, 38), (1678, 12)], 40)  # cane barrel, red body, gold bands, candy knob
T([(1485, y, 0, r) for y, r in [(750, 4), (753, 13), (760, 13), (764, 40), (772, 56), (782, 62), (790, 60), (793, 46), (795, 44), (805, 62), (820, 79), (840, 91), (860, 98), (887, 102), (910, 99), (935, 90), (955, 75), (970, 57), (980, 40)]], 40, 'globe', 2)  # glass gumball globe under its red cap
T([(1485, y, 0, r) for y, r in [(962, 50), (966, 58), (1008, 58), (1012, 50)]], 40, steps=1)  # gold collar
for s in (1, -1):
    T([(1530, 1050, s * 66, 27), (1530, 1050, s * 80, 27), (1530, 1050, s * 83, 17), (1530, 1050, s * 84, 4)], 24, steps=1)  # gold gauge on each side
cut([[(1155, 982), (1162, 952), (1178, 937), (1196, 946), (1220, 976), (1218, 986)]], 8)  # gold sight
cut([[(1245, 988), (1250, 962), (1300, 960), (1306, 988)]], 24)  # sleeve the licorice enters
cut([[(1195, 1108), (1350, 1108), (1352, 1160), (1340, 1168), (1205, 1168), (1193, 1155)]], 44)  # wooden grip under the barrel
cut([[(1465, 1117), (1560, 1107), (1580, 1177), (1586, 1237), (1580, 1287), (1520, 1302), (1495, 1277), (1480, 1217), (1465, 1157)]], 26)  # pistol grip
cut([[(1365, 1120), (1470, 1120), (1478, 1180), (1450, 1194), (1395, 1190), (1372, 1160)], [(1386, 1130), (1460, 1130), (1458, 1174), (1402, 1178), (1388, 1156)]], 7)  # trigger guard
cut([[(1425, 1124), (1448, 1124), (1442, 1170), (1428, 1186), (1420, 1170)]], 5, 2, 'trigger')
on = lambda a, y: math.sqrt(max(0, 84 ** 2 - (y - AXIS) ** 2)) + 6 if 1180 < a < 1590 else 0  # how far out the licorice lies on the barrel's side
x = Extras()
for s in (1, -1):
    for pts in ([(1265, 967), (1275, 937), (1305, 922), (1345, 929), (1380, 967), (1410, 1017), (1450, 1062), (1495, 1082), (1530, 1069), (1550, 1042)], [(1592, 892), (1620, 899), (1638, 927), (1638, 967), (1620, 992), (1588, 997), (1570, 982)]):
        v, f = tube([(*sheet.at(a, y, s * on(a, y)), 11 * K, 11 * K) for a, y in pts], 12, steps=8); x.add(v, f, lin(0x1d1416), {'gun': 1}, False)  # twisted licorice hose
v, f = tube([(*sheet.at(1109, AXIS), 58 * K, 58 * K), (*sheet.at(1113, AXIS), 58 * K, 58 * K)], 24); x.add(v, f, lin(0x1c1a1c), {'gun': 1}, False)
build('gun-sweet', sheet, parts, {'gun': (None, (0, 0, 0)), 'trigger': ('gun', sheet.at(1436, 1124)), 'globe': ('gun', sheet.at(1485, 985))}, x, size=1024, ao=(.12, .5), unit=.3)
