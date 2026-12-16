"""Cluck Cannon, the third gun of art/src/guns.jpeg: a rubber chicken; the plunger comes out of its beak, and the lower beak drops open on every shot. sh art/make.sh gun-cluck
Space as Old Red: the barrel lies on the z axis and points forward (+z), its middle at the origin. Picture units are the sheet's 2576-wide ones."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gun-red.py')).read().split('turned([(370')[0].replace("{'cuts': [850], 'side': 590, 'front': 590, 'back': 590}", "{'cuts': [1720], 'side': 2190, 'front': 2190, 'back': 2190}").replace('AXIS = .0015, 355', 'AXIS = .0015, 340'))

def body(rows, n=22): add(tube([(*sheet.at(a, y), r * K, w * K) for a, y, r, w in rows], n, steps=3))
# head and body in one rubbery piece: (along, centre height, half height, half width)
body([(1912, 328, 20, 18), (1930, 318, 48, 42), (1962, 308, 62, 54), (1998, 312, 60, 52), (2034, 330, 56, 52), (2068, 350, 72, 70), (2125, 364, 100, 90), (2205, 370, 104, 95), (2285, 364, 94, 88), (2345, 358, 74, 70), (2392, 354, 44, 40), (2414, 352, 18, 16)])
cut([[(1948, 266), (1952, 228), (1972, 210), (1990, 232), (2004, 206), (2026, 214), (2032, 250), (2012, 272)]], 8)  # comb
cut([[(1880, 326), (1904, 300), (1938, 294), (1940, 332)]], 15)  # upper beak
cut([[(1888, 346), (1938, 334), (1940, 370), (1906, 366)]], 12, 3, 'beak')  # lower beak, on its hinge
cut([[(1950, 372), (1976, 366), (1978, 410), (1956, 416)]], 6)  # wattle
cut([[(2318, 300), (2344, 248), (2388, 252), (2384, 322)]], 18)  # tail feathers
cut([[(2382, 380), (2470, 394), (2502, 420), (2482, 442), (2420, 428), (2386, 412)]], 6)  # dangling feet
cut([[(2250, 470), (2345, 466), (2370, 520), (2400, 600), (2390, 636), (2330, 642), (2300, 600), (2280, 540), (2255, 500)]], 24)  # wooden grip
cut([[(2140, 470), (2252, 470), (2252, 522), (2200, 536), (2160, 532), (2140, 500)], [(2160, 482), (2236, 482), (2232, 516), (2170, 516)]], 7)  # trigger guard
cut([[(2194, 478), (2216, 478), (2212, 506), (2200, 526), (2190, 522), (2200, 502)]], 4, 2, 'trigger')
x = Extras(); v, f = tube([(*sheet.at(1904, 340), 14 * K, 14 * K), (*sheet.at(1908, 340), 14 * K, 14 * K)], 12); x.add(v, f, lin(0x3a1410), {'gun': 1}, False)  # throat, where the stick goes in
build('gun-cluck', sheet, parts, {'gun': (None, (0, 0, 0)), 'trigger': ('gun', sheet.at(2200, 478)), 'beak': ('gun', sheet.at(1938, 336))}, x, size=512, ao=(.12, .5), unit=.3)
