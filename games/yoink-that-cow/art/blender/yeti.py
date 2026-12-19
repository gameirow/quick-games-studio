"""The yeti, measured on art/src/yeti.jpeg. sh art/make.sh yeti
Stands upright: the arms are the front legs (they swing as it runs), the legs are the back legs."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from beast import *
import tempfile

def clean(name, boxes, k=9):
    """The sheet with the thin ink lines on the face wiped out (eye rings, wrinkles, the edge of the face): a grey closing, inside boxes (x0, y0, x1, y1) only.
    The purple face stays purple, so only the eyes, nose and grin need painting out. Only the face: the outline round the body keeps the cream fur apart from the background."""
    img = bpy.data.images.load(os.path.join(SRC, name)); w, h = img.size; a = np.empty(w * h * 4, np.float32); img.pixels.foreach_get(a); a = a.reshape(h, w, 4)
    def spread(a, f):
        for axis in (0, 1):
            src, out = a, a.copy()
            for d in range(1, k // 2 + 1):
                lo, hi = [slice(None)] * 3, [slice(None)] * 3; lo[axis], hi[axis] = slice(d, None), slice(None, -d)
                out[tuple(lo)] = f(out[tuple(lo)], src[tuple(hi)]); out[tuple(hi)] = f(out[tuple(hi)], src[tuple(lo)])
            a = out
        return a
    c = spread(spread(a, np.maximum), np.minimum); q = w / 2576
    for x0, y0, x1, y1 in boxes: r0, r1 = h - int(y1 * q), h - int(y0 * q); a[r0:r1, int(x0 * q):int(x1 * q)] = c[r0:r1, int(x0 * q):int(x1 * q)]  # rows run bottom up
    path = os.path.join(tempfile.gettempdir(), f'clean-{name}.png')
    out = bpy.data.images.new('clean', w, h); out.pixels.foreach_set(a.ravel()); out.filepath_raw = path; out.file_format = 'PNG'; out.save(); return path

SKIN, DARK_SKIN, FUR = lin(0xa08cb0), lin(0x857096), lin(0xf0e7cf)
# off the sheet: what is drawn on the purple face (eyes, nose, grin and teeth: built as parts); the face stays purple
face = [(890, 414, 32, 30), (838, 442, 28, 24), [(816, 478), (905, 468), (915, 528), (816, 534)],  # side: eye, nose, grin
        (369, 415, 34, 32), (450, 415, 34, 32), (413, 444, 38, 28), (413, 502, 80, 32)]  # front: eyes, nose, grin
b = Beast('yeti', 3.0, 282, 1290, {'cuts': [770, 1280, 1990], 'side': 1015, 'front': 413, 'back': 1645, 'seeds': [(413, 1225), (1645, 1225), (1080, 1265)]}, face, (1015, 850), sheet=clean('yeti.jpeg', [(852, 378, 962, 556), (322, 350, 506, 566)]))
b.body([(1020, 1110, 40, 60), (1018, 1080, 150, 165), (1012, 1000, 185, 185), (1015, 900, 195, 198), (1020, 800, 190, 200), (1025, 700, 180, 200), (1030, 650, 160, 185), (1030, 610, 120, 140), (1028, 585, 50, 60)],
       [(1030, 612, 150, 172), (1022, 566, 138, 158), (1012, 530, 126, 146)],
       [(1120, 420, 30, 50), (1095, 415, 110, 130), (1040, 415, 135, 145), (980, 420, 135, 140), (920, 430, 120, 125), (875, 440, 95, 105), (848, 445, 65, 80), (836, 448, 30, 40)],
       [(1025, 650), (1015, 570), (1000, 470)], (560, 600))
# arms hang from the shoulders (front legs), legs under the belly (back legs)
b.leg('F', [(1030, 600, 50, 50, 185), (1045, 680, 80, 64, 238), (1062, 790, 88, 66, 258), (1070, 900, 80, 62, 264), (1068, 975, 64, 54, 262)], 690, 850)
b.leg('B', [(1020, 1040, 90, 85, 107), (1020, 1120, 85, 82, 108), (1020, 1190, 75, 75, 110), (1020, 1240, 62, 66, 112)], 1060, 1170)
for s, n in ((1, 'L'), (-1, 'R')):
    b.x.add(*b.tube([(1066, 980, 40, 38, s * 258), (1066, 1040, 58, 44, s * 258), (1062, 1090, 44, 38, s * 255), (1060, 1112, 12, 14, s * 252)], 12, steps=2), SKIN, {f'F{n}2': 1})  # hand
    b.x.add(*b.tube([(1118, 1262, 22, 56, s * 112), (1030, 1268, 26, 70, s * 112), (950, 1274, 22, 72, s * 112), (885, 1279, 14, 60, s * 112), (866, 1282, 5, 34, s * 112)], 12, steps=2), SKIN, {f'B{n}2': 1})  # foot
b.tail([(1140, 1000, 30, 40), (1165, 1010, 20, 30), (1182, 1020, 8, 10)], (1165, 1010))  # a hidden stub: the rig wants tail bones
b.ears((1025, 418, 118), (1030, 406, 150), 24, hollow=.3)
b.eyes((860, 410, 62), 27, lin(0x4a2c18), SKIN, look=(.34, .05, .94), brow=FUR, brow_up=38, brow_size=1.3, lid_to=(.30, .45, -.84))
b.x.add(*b.tube([(860, 438, 18, 30), (842, 441, 24, 36), (828, 445, 16, 24), (821, 448, 5, 8)], 14, steps=2), DARK_SKIN, {'head': 1})  # nose
b.mouth((930, 480), [(930, 520, 20, 64), (885, 524, 24, 66), (852, 520, 20, 52), (838, 514, 12, 32), (833, 510, 4, 12)], [(900, 496, 500, 52), (865, 497, 501, 48), (840, 496, 500, 34), (830, 495, 499, 18)],
        plain=SKIN, teeth=[(834, 494, 514, 9, 12, 'head'), (850, 508, 494, 4, 34, 'jaw')])
# a shaggy crest of fur on top of the head
b.tuft([(a, y, x, a + da, y - 36, x * 1.25, 18) for a, y, x, da in ((965, 300, 0, 30), (1005, 298, 34, 40), (1005, 298, -34, 40), (1050, 308, 60, 44), (1050, 308, -60, 44), (925, 314, 24, 20), (925, 314, -24, 20), (1090, 330, 0, 50))], FUR)
b.build(tris=3400)
