"""Old Red, the first gun of art/src/guns.jpeg. The picture's side view is painted onto turned and cut-out parts. sh art/make.sh gun-red
Space: the barrel lies on the z axis and points forward (+z), its middle at the origin."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from animal import *
from mathutils.geometry import tessellate_polygon

K, AXIS = .0015, 355; sheet = Sheet('guns.jpeg', {'cuts': [850], 'side': 590, 'front': 590, 'back': 590}, [], AXIS, K, outline=5); parts = []
only = lambda b: lambda p: {b: np.ones(len(p))}
def add(mesh, bone='gun'): parts.append(dict(mesh=mesh, weight=only(bone), front=False, back=False, fuse=False))
def turned(rows, n=20): add(tube([(*sheet.at(a, AXIS), r * K, r * K) for a, r in rows], n, steps=1))
def cut(loops, half, bevel=4, bone='gun'):
    """A shape sawn from a board: outline first, then holes; edges rounded off."""
    V_, F, sizes = [], [], [len(q) for q in loops]; area = lambda q: sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(q, q[1:] + q[:1]))
    loops = [q if (area(q) > 0) == (i == 0) else q[::-1] for i, q in enumerate(loops)]
    def inset(q, k):
        out = []
        for a, b, c in zip(q[-1:] + q[:-1], q, q[1:] + q[:1]):
            e, f = np.subtract(b, a), np.subtract(c, b); n = np.array([-e[1], e[0]]) / np.hypot(*e) + np.array([-f[1], f[0]]) / np.hypot(*f); out.append(tuple(np.array(b) + n / max(.5, np.hypot(*n)) * k))
        return out
    for x, k in ((half, bevel), (half - bevel, 0), (bevel - half, 0), (-half, bevel)):
        for q in loops: V_ += [sheet.at(a, b, x) for a, b in (inset(q, k) if k else q)]
    N = sum(sizes); start = 0
    for n in sizes:
        for ring in range(3):
            for i in range(n): a, b = ring * N + start + i, ring * N + start + (i + 1) % n; F.append((a, b, b + N, a + N))
        start += n
    tri = tessellate_polygon([[V((a, b, 0)) for a, b in (inset(q, bevel))] for q in loops]); F += [tuple(t) for t in tri] + [tuple(i + 3 * N for i in t) for t in tri]
    ob = make('cut', V_, F); active(ob); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    add((np.array([tuple(v.co) for v in ob.data.vertices]), [tuple(p.vertices) for p in ob.data.polygons]), bone)

turned([(370, 34), (369, 52), (376, 59), (428, 59), (430, 50)]); turned([(398, 50), (397, 86), (405, 93), (442, 95)])
turned([(419, 90), (421, 105), (430, 109), (506, 109), (516, 105), (518, 94)], 24); turned([(505, 97), (600, 98), (660, 98), (704, 96), (726, 88), (744, 70), (748, 40)], 24); turned([(653, 97), (657, 102), (698, 101), (703, 95)], 24)
turned([(742, 40), (746, 46), (757, 44), (761, 18)], 16); turned([(758, 20), (763, 29), (788, 31), (795, 26), (797, 4)], 14)
cut([[(490, 440), (700, 440), (703, 490), (727, 542), (753, 602), (757, 640), (736, 665), (676, 677), (637, 660), (634, 620), (640, 576), (620, 549), (560, 549), (520, 541), (498, 506)], [(513, 463), (598, 463), (606, 490), (600, 517), (562, 530), (527, 524), (514, 492)]], 22)
cut([[(633, 458), (694, 453), (698, 492), (722, 547), (747, 605), (744, 638), (690, 660), (664, 653), (670, 610), (661, 560), (632, 513)]], 30, 6)
cut([[(558, 455), (590, 455), (586, 490), (570, 520), (556, 517), (566, 495), (564, 475)]], 8, 2, 'trigger')
cut([[(600, 264), (602, 251), (622, 246), (629, 217), (641, 208), (660, 208), (672, 220), (676, 246), (688, 251), (690, 264)]], 17)
x = Extras(); v, f = tube([(*sheet.at(367, AXIS), 46 * K, 46 * K), (*sheet.at(371, AXIS), 46 * K, 46 * K)], 18); x.add(v, f, lin(0x1c1a1c), {'gun': 1}, False)
build('gun-red', sheet, parts, {'gun': (None, (0, 0, 0)), 'trigger': ('gun', sheet.at(575, 455))}, x, size=512, ao=(.12, .5), unit=.3)
