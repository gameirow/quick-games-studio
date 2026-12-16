"""Royal Flush, the sixth gun of art/src/guns.jpeg: a golden toilet with a crown; the lid flaps on the shot and the lever pulls on the launch. sh art/make.sh gun-flush
Space as Old Red: the barrel lies on the z axis and points forward (+z), its middle at the origin. Picture units are the sheet's 2576-wide ones."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gun-red.py')).read().split('turned([(370')[0].replace("{'cuts': [850], 'side': 590, 'front': 590, 'back': 590}", "{'cuts': [1740], 'side': 2212, 'front': 2212, 'back': 2212}").replace('AXIS = .0015, 355', 'AXIS = .0015, 1072'))
T = lambda rows, n=20, bone='gun', steps=8: add(tube([(*sheet.at(a, y, s), r * K, w * K) for a, y, s, r, w in rows], n, steps=steps), bone)
turned([(1984, 24), (1987, 34), (1992, 37), (2020, 37), (2026, 30), (2032, 26)], 40)  # gold collar the plunger sits in
T([(a, y, 0, r, w) for a, y, r, w in [(1972, 1062, 22, 30), (1978, 1070, 40, 70), (1995, 1080, 52, 95), (2020, 1088, 58, 108), (2060, 1092, 60, 115), (2110, 1092, 60, 116), (2160, 1090, 58, 110), (2200, 1080, 50, 98), (2235, 1062, 35, 75), (2252, 1045, 14, 40)]], 40)  # the bowl
T([(2110, y, 0, r, r) for y, r in [(1140, 56), (1170, 46), (1192, 50), (1205, 78), (1225, 90), (1245, 88), (1250, 60)]], 40, steps=2)  # pedestal and foot
add(tube([(*sheet.at(2115 + 132 * math.cos(a), 1022, 102 * math.sin(a)), 15 * K, 15 * K) for a in np.linspace(0, 2 * math.pi, 65)], 18, cap=False, steps=1))  # the red seat
cut([[(2150, 784), (2440, 784), (2446, 818), (2150, 820)]], 92)  # cistern lid
cut([[(2162, 818), (2432, 818), (2430, 1000), (2400, 1012), (2190, 1010), (2165, 995)]], 84)  # cistern
cut([[(2235, 1005), (2360, 1005), (2350, 1040), (2245, 1040)]], 50)  # its neck down to the bowl
T([(a, 882, 0, 118, 92) for a in (2166, 2182)], 40, 'lid', 1)  # the seat lid, up on its hinge
cut([[(2230, 1030), (2362, 1030), (2382, 1100), (2360, 1122), (2290, 1128), (2250, 1168), (2212, 1150)]], 34)  # gold scrollwork down to the grip
cut([[(2280, 1119), (2360, 1114), (2400, 1199), (2405, 1259), (2390, 1294), (2320, 1304), (2285, 1209)]], 26)  # grip
cut([[(2190, 1140), (2290, 1140), (2290, 1188), (2240, 1200), (2200, 1194), (2190, 1166)], [(2206, 1150), (2276, 1150), (2272, 1182), (2212, 1186)]], 7)  # trigger guard
cut([[(2232, 1144), (2254, 1144), (2250, 1182), (2238, 1196), (2228, 1184)]], 5, 2, 'trigger')
for s in (1, -1): T([(2368, 879, s * o, 15, 15) for o in (82, 90, 93)], 20, steps=1)  # lever's round boss on the cistern
cut([[(2366, 870), (2440, 866), (2454, 880), (2440, 894), (2366, 889)]], 6, 2, 'lever'); parts[-1]['mesh'][0][:, 0] += 96 * K  # the flush lever on the cistern's side
x = Extras(); v, f = tube([(*sheet.at(1982, AXIS), 26 * K, 26 * K), (*sheet.at(1985, AXIS), 26 * K, 26 * K)], 20); x.add(v, f, lin(0x1c1a1c), {'gun': 1}, False)
build('gun-flush', sheet, parts, {'gun': (None, (0, 0, 0)), 'trigger': ('gun', sheet.at(2243, 1144)), 'lid': ('gun', sheet.at(2174, 1000)), 'lever': ('gun', sheet.at(2368, 879, 96))}, x, size=1024, ao=(.12, .5), unit=.3)
