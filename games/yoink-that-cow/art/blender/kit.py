"""Shared helpers for the game's Blender models. Run scripts with:
blender --background --factory-startup --python <script>.py -- <output folder>"""
import bpy, math, random, sys
from mathutils import Vector as V, Matrix as M, noise
from mathutils.bvhtree import BVHTree
OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '.'
R = random.random

def lin(h, j=0.0):
    """Hex colour to linear, with an optional random lightness."""
    c = [((h >> s) & 255) / 255 for s in (16, 8, 0)]; k = 1 + (R() - .5) * 2 * j
    return [(min(1, max(0, v * k)) ** 2.2) for v in c]

class Build:
    def __init__(s): s.v, s.f, s.c, s.n = [], [], [], []
    def face(s, pts, cols, norms=None):
        i = len(s.v); s.v += [tuple(p) for p in pts]; s.f.append(tuple(range(i, i + len(pts))))
        s.c += cols if isinstance(cols[0], (list, tuple)) else [cols] * len(pts)
        s.n += [tuple(n) for n in norms] if norms else [None] * len(pts)
    def box(s, m, sx, sy, sz, col, skip=(), top=1.0, low=1.0):
        """Box centred on matrix m; top/low lighten or darken its upper and lower ends."""
        x, y, z = sx / 2, sy / 2, sz / 2; P = [m @ V((a, b, c)) for a in (-x, x) for b in (-y, y) for c in (-z, z)]
        K = [[v * (top if i % 2 else low) for v in col] for i in range(8)]
        for name, q in dict(l=(0, 1, 3, 2), r=(4, 6, 7, 5), f=(0, 4, 5, 1), b=(2, 3, 7, 6), d=(0, 2, 6, 4), u=(1, 5, 7, 3)).items():
            if name not in skip: s.face([P[i] for i in q], [K[i] for i in q])
    def at(s, x, y, z, sx, sy, sz, col, rot=(0, 0, 0), **k):
        m = M.Translation((x, y, z)) @ M.Rotation(rot[2], 4, 'Z') @ M.Rotation(rot[1], 4, 'Y') @ M.Rotation(rot[0], 4, 'X'); s.box(m, sx, sy, sz, col, **k)
    def beam(s, a, b, w, d, col):
        """A board in a front-facing (x, z) plane from a to b."""
        a, b = V(a), V(b); e = b - a; s.at(*((a + b) / 2), e.length, d, w, col, (0, -math.atan2(e.z, e.x), 0))
    def finish(s, name, ao=0.0, reach=3.0, floor=True):
        me = bpy.data.meshes.new(name); me.from_pydata(s.v, [], s.f); me.update()
        bvh = BVHTree.FromPolygons([V(p) for p in s.v], s.f); cols = [list(c) for c in s.c]
        if ao:
            dirs = []
            for i in range(40): z = 1 - (i + .5) / 40; a = i * 2.39996; r = math.sqrt(1 - z * z); dirs.append(V((r * math.cos(a), r * math.sin(a), z)))
            for p in me.polygons:
                mid = p.center; q = V((0, 0, 1)).rotation_difference(p.normal)
                for vi in p.vertices:
                    o = V(s.v[vi]).lerp(mid, 0.12) + p.normal * 0.03; hit = 0.0
                    for d in dirs:
                        w = q @ d; h = bvh.ray_cast(o, w, reach)
                        if h[0] is not None: hit += 1 - h[3] / reach
                        elif floor and w.z < 0 and o.z > 0 and o.z / -w.z < reach: hit += 0.6 * (1 - o.z / -w.z / reach)
                    k = max(.15, 1 - ao * hit / len(dirs)); cols[vi] = [cols[vi][0] * k, cols[vi][1] * k ** 1.15, cols[vi][2] * k ** 1.1]
        me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); at = me.color_attributes['Color']
        at.data.foreach_set('color', [v for c in cols for v in (*c, 1)])
        me.color_attributes.active_color = at
        if any(n is not None for n in s.n):
            for p in me.polygons: p.use_smooth = True
            own = [None] * len(s.v)
            for p in me.polygons:
                for vi in p.vertices: own[vi] = p.normal
            me.normals_split_custom_set_from_vertices([V(n).normalized() if n is not None else own[i] for i, n in enumerate(s.n)])
        ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); print('MODEL', name, 'tris', sum(len(p.vertices) - 2 for p in me.polygons)); return ob

def timber(b, p0, p1, w, d, dark, light, seg=6, wob=.012, roll=0.0, ends=0xc79a62):
    """A hewn beam from p0 to p1: soft corners, slightly uneven, with grain running along it."""
    p0, p1 = V(p0), V(p1); ax = p1 - p0; L = ax.length; q = V((0, 0, 1)).rotation_difference(ax.normalized()).to_matrix().to_4x4(); m = M.Translation(p0) @ q @ M.Rotation(roll, 4, 'Z'); c = min(w, d) * .16; s0 = R() * 99
    prof = [(-w/2 + c, -d/2), (0, -d/2 - c * .12), (w/2 - c, -d/2), (w/2, -d/2 + c), (w/2 + c * .12, 0), (w/2, d/2 - c), (w/2 - c, d/2), (0, d/2 + c * .12), (-w/2 + c, d/2), (-w/2, d/2 - c), (-w/2 - c * .12, 0), (-w/2, -d/2 + c)]
    A, B = lin(dark), lin(light); tone = .86 + R() * .28; rings = []
    for i in range(seg + 1):
        z = L * i / seg; ring = []
        for j, (x, y) in enumerate(prof):
            n = noise.noise(V((j * .9 + s0, z * .9, s0))); k = 1 + n * wob / max(w, d) * 4; g = max(0, min(1, .5 + .9 * noise.noise(V((j * 2.3 + s0, z * .35, 3.7))) + .35 * noise.noise(V((j * 7.1, z * 3, s0)))))
            ring.append((m @ V((x * k, y * k, z)), [(a + (e - a) * g) * tone for a, e in zip(A, B)]))
        rings.append(ring)
    n = len(prof)
    for i in range(seg):
        for j in range(n):
            f = [rings[i][j], rings[i][(j + 1) % n], rings[i + 1][(j + 1) % n], rings[i + 1][j]]; b.face([v[0] for v in f], [v[1] for v in f])
    for ring, flip in ((rings[0], True), (rings[-1], False)):
        mid = sum((v[0] for v in ring), V()) / n; e = lin(ends, .06)
        for j in range(n): t = [ring[j][0], ring[(j + 1) % n][0], mid]; b.face(t[::-1] if flip else t, [[v * .7 for v in e]] * 2 + [e] if not flip else [e] + [[v * .7 for v in e]] * 2)

def clear():
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete()

def export(ob, name=None, **more):
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True)
    for c in ob.children_recursive: c.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/{name or ob.name}.glb', use_selection=True, export_yup=True, **more)

PAINTED = dict(export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_materials='NONE')
