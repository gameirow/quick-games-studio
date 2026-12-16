"""Art proof: models a barn and a tree in Blender, with no window and no downloads.
blender --background --factory-startup --python make_art.py -- <output folder>"""
import bpy, math, random, sys
from mathutils import Vector as V, Matrix as M
from mathutils.bvhtree import BVHTree
OUT = sys.argv[sys.argv.index('--') + 1]
random.seed(7)
R = random.random
def lin(h, j=0.0):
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
                        elif floor and w.z < 0 and o.z / -w.z < reach: hit += 0.6 * (1 - o.z / -w.z / reach)
                    k = 1 - ao * hit / len(dirs); cols[vi] = [cols[vi][0] * k, cols[vi][1] * k ** 1.15, cols[vi][2] * k ** 1.1]
        at = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        for i, c in enumerate(cols): at.data[i].color = (*c, 1)
        me.color_attributes.active_color = at
        if any(n is not None for n in s.n):
            for p in me.polygons: p.use_smooth = True
            own = [None] * len(s.v)
            for p in me.polygons:
                for vi in p.vertices: own[vi] = p.normal
            me.normals_split_custom_set_from_vertices([V(n).normalized() if n is not None else own[i] for i, n in enumerate(s.n)])
        ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); print('MODEL', name, 'tris', sum(len(p.vertices) - 2 for p in me.polygons)); return ob

# ---------------------------------------------------------------- barn (front faces -Y, which is towards the player in the game)
def barn():
    b = Build(); RED, WHITE, ROOF, DARK, STONE = 0xbf3a2b, 0xf3e6cf, 0x8d7461, 0x5c231b, 0x9a948a
    W, D, H = 7.0, 6.0, 5.6; prof = [(W, H), (5.1, 9.6), (0, 12.2)]
    def top(x):
        x = abs(x); (a, ha), (c, hc), (e, he) = prof
        return ha + (a - x) / (a - c) * (hc - ha) if x > c else hc + (c - x) / (c - e) * (he - hc)
    n = 26; w = 2 * W / n
    for y, sk in ((-D, 'b'), (D, 'f')):
        for i in range(n): # upright boards, each its own red and a hair proud of its neighbour
            x0, x1 = -W + i * w + .025, -W + (i + 1) * w - .025; o = (R() * .05) * (1 if y > 0 else -1); c = lin(RED, .11); lo = [v * .72 for v in c]; hi = [v * 1.06 for v in c]
            q = [(x0, y + o, .5), (x1, y + o, .5), (x1, y + o, top(x1) - .05), (x0, y + o, top(x0) - .05)]; k = [lo, lo, hi, hi]
            b.face(q if y < 0 else q[::-1], k if y < 0 else k[::-1])
        y2 = y * .985; q = [(-W, y2, .3), (W, y2, .3), (W, y2, H), (5.1, y2, 9.5), (0, y2, 12.1), (-5.1, y2, 9.5), (-W, y2, H)]; b.face(q if y < 0 else q[::-1], lin(DARK)) # dark backing behind the gaps
    for sx in (-1, 1):
        b.at(sx * (W - .08), 0, H / 2 + .2, .04, 2 * D, H, lin(DARK), skip=('u', 'd', 'f', 'b'))
        for i in range(22): b.at(sx * W, -D + (i + .5) * 2 * D / 22, H / 2 + .25, .12 + R() * .06, 2 * D / 22 - .05, H - .5, lin(RED, .11), low=.72, top=1.05, skip=('u', 'd'))
    for i in range(14): # stone footing
        for y in (-D, D): b.at(-W + (i + .5), y, .28, .94, .34, .5 + R() * .12, lin(STONE, .14))
        if i < 12:
            for x in (-W, W): b.at(x, -D + (i + .5), .28, .34, .94, .5 + R() * .12, lin(STONE, .14))
    def slope(x0, z0, x1, z1, y0, y1, rows, cols, tone=ROOF):
        """Overlapping shingles from the lower edge (x0, z0) to the upper one."""
        e = V((x1 - x0, 0, z1 - z0)); L = e.length; a = -math.atan2(e.z, e.x); up = V((-e.z, 0, e.x)).normalized(); up = up if up.z > 0 else -up
        for r in range(rows):
            for c in range(cols + r % 2):
                wy = (y1 - y0) / cols; ya = max(y0, y0 + (c - (r % 2) / 2) * wy); yb = min(y1, y0 + (c + 1 - (r % 2) / 2) * wy)
                p = V((x0, (ya + yb) / 2, z0)) + e * ((r + .55) / rows) + up * (.1 + R() * .05)
                b.box(M.Translation(p) @ M.Rotation(a + (-.07 if x1 < x0 else .07), 4, 'Y'), L / rows * 1.25, yb - ya - .05, .1, lin(tone, .15), skip=('d',) if up.z > 0 and x1 > x0 else ())
    ov = .75
    for s in (-1, 1):
        dx, dz = prof[0][0] - prof[1][0], prof[1][1] - prof[0][1]
        slope(s * (W + .32 * dx / 2), H - .32 * dz / 2, s * prof[1][0], prof[1][1] + .1, -D - ov, D + ov, 8, 12); slope(s * (prof[1][0] + .15), prof[1][1], 0, prof[2][1] + .12, -D - ov, D + ov, 9, 12)
        # dark underside, so no daylight shows between shingles
        for (xa, za), (xb, zb) in ((((W + .25), H - .5), prof[1]), (prof[1], prof[2])):
            q = [(s * xa, -D - ov + .05, za), (s * xb, -D - ov + .05, zb), (s * xb, D + ov - .05, zb), (s * xa, D + ov - .05, za)]; c = lin(0x5a4536); b.face(q, c); b.face(q[::-1], c)
        for y in (-D - ov, D + ov): # white boards along the roof edge
            b.beam((s * (W + .34), y, H - .72), (s * prof[1][0], y, prof[1][1] - .12), .42, .16, lin(WHITE, .03)); b.beam((s * (prof[1][0] + .08), y, prof[1][1] - .2), (0, y, prof[2][1] - .16), .42, .16, lin(WHITE, .03))
        for y in (-D - .06, D + .06): b.at(s * (W - .1), y, H / 2 + .2, .42, .16, H - .3, lin(WHITE, .03), low=.85)
    for i in range(13): b.at(0, -D - ov + (i + .5) * (2 * D + 2 * ov) / 13, 12.42, .55, 1.0, .16, lin(0x76604f, .1))
    f = -D - .1 # front: big X doors, loft hatch, band
    b.at(0, f, 5.75, 2 * W - .5, .16, .34, lin(WHITE, .03))
    for s in (-1, 1):
        cx = s * 1.55; b.at(cx, f + .02, 2.55, 2.95, .1, 4.5, lin(0x8f2c22))
        for i in range(6): b.at(cx - 1.25 + i * .5, f - .03, 2.55, .46, .05, 4.4, lin(0xa5342a, .08), low=.8)
        for x in (cx - 1.4, cx + 1.4): b.at(x, f - .1, 2.55, .28, .12, 4.5, lin(WHITE, .03), low=.85)
        for z in (.45, 2.5, 4.65): b.at(cx, f - .1, z, 2.8, .12, .28, lin(WHITE, .03))
        for z0, z1 in ((.55, 2.4), (2.6, 4.55)): b.beam((cx - 1.3, f - .1, z0), (cx + 1.3, f - .1, z1), .22, .1, lin(WHITE, .03)); b.beam((cx - 1.3, f - .09, z1), (cx + 1.3, f - .09, z0), .22, .1, lin(WHITE, .03))
        b.at(s * 4.95, f - .02, 3.1, 1.5, .1, 1.7, lin(WHITE, .03)); b.at(s * 4.95, f - .07, 3.1, 1.15, .06, 1.35, lin(0x3b4f5c)); b.at(s * 4.95, f - .11, 3.1, .12, .06, 1.35, lin(WHITE)); b.at(s * 4.95, f - .11, 3.1, 1.15, .06, .12, lin(WHITE))
    b.at(0, f - .12, 5.02, 6.6, .3, .3, lin(0x6b4a33)) # door rail
    b.at(0, f, 8.4, 2.5, .12, 2.5, lin(WHITE, .03)); b.at(0, f - .06, 8.4, 2.0, .06, 2.0, lin(0x4a2a20)); b.at(0, f - .1, 8.4, .16, .08, 2.0, lin(WHITE)); b.at(0, f - .1, 8.4, 2.0, .08, .16, lin(WHITE)); b.at(0, f - .9, 10.9, .3, 1.8, .3, lin(0x6b4a33))
    # lean-to on the right, with its own small roof and a hay bale
    for i in range(8): b.at(W + .25 + i * .5, -D + 1.2, 1.9 - i * .05, .46, .12, 3.5 - i * .1, lin(RED, .11), low=.72)
    for i in range(18): b.at(W + 4, -D + 1.2 + (i + .5) * .58, 1.6, .12, .54, 3, lin(RED, .11), low=.72)
    slope(W + 4.6, 2.95, W - .1, 4.5, -D + .7, D - .1, 6, 9); b.at(W + 4.02, -D + 1.15, 1.6, .34, .16, 3.1, lin(WHITE, .03)); b.beam((W + .1, -D + .75, 4.15), (W + 4.6, -D + .75, 2.72), .34, .14, lin(WHITE, .03)); b.at(W + 2.1, -D + 1.1, 1.65, 1.6, .1, 2.3, lin(WHITE, .03)); b.at(W + 2.1, -D + 1.03, 1.65, 1.25, .06, 1.95, lin(0x4a2a20))
    # cupola and weathervane
    b.at(0, 0, 12.9, 2.2, 2.2, 1.3, lin(0x8d7461)); b.at(0, 0, 14, 1.8, 1.8, 1.5, lin(RED))
    for s in (-1, 1):
        for q in (-1, 1): b.at(s * .9, q * .9, 14, .24, .24, 1.6, lin(WHITE))
        for k in range(4): b.at(0, s * .95, 13.55 + k * .3, 1.2, .08, .18, lin(WHITE)); b.at(s * .95, 0, 13.55 + k * .3, .08, 1.2, .18, lin(WHITE))
    apex = V((0, 0, 16.3)); ring = [V((x, y, 14.8)) for x, y in ((-1.35, -1.35), (1.35, -1.35), (1.35, 1.35), (-1.35, 1.35))]
    for i in range(4): b.face([ring[i], ring[(i + 1) % 4], apex], [lin(0x6f5a4b), lin(0x6f5a4b), lin(0x9a8371)])
    b.face(ring[::-1], lin(0x5a4536)); b.at(0, 0, 16.9, .09, .09, 1.5, lin(0x3d3a38)); b.at(0, 0, 17.1, 1.5, .07, .09, lin(0x3d3a38)); b.at(.35, 0, 17.6, .7, .07, .5, lin(0xd9a441)); b.at(.72, 0, 17.85, .22, .07, .5, lin(0xd9a441)); b.at(-.1, 0, 17.8, .35, .07, .6, lin(0xd9a441))
    return b.finish('barn', ao=.95, reach=2.6)

# ---------------------------------------------------------------- tree
def tree(name, leaves, size, seed):
    random.seed(seed); b = Build(); BARK, BARK2 = 0x6d4a30, 0x9a7048
    def tube(path, sides, flare=False):
        rings = []
        for i, (p, r) in enumerate(path):
            d = (V(path[min(i + 1, len(path) - 1)][0]) - V(path[max(i - 1, 0)][0])).normalized(); q = V((0, 0, 1)).rotation_difference(d); ring = []
            for s in range(sides):
                a = s / sides * math.tau; k = r * (1 + (.55 * max(0, math.cos(a * 4 + .6)) * max(0, 1 - i / 2) if flare else 0) + .1 * math.sin(a * 3 + i * .5)); o = q @ V((math.cos(a), math.sin(a), 0)); ring.append((V(p) + o * k, o))
            rings.append(ring)
        for i in range(len(rings) - 1):
            for s in range(sides):
                q = [rings[i][s], rings[i][(s + 1) % sides], rings[i + 1][(s + 1) % sides], rings[i + 1][s]]; c = [lin(BARK if (s + k) % 2 else BARK2, .05) for k in (0, 1, 1, 0)]
                b.face([x[0] for x in q], c, [x[1] for x in q])
    tube([((0, 0, -.2), .62), ((0, 0, .35), .46), ((.06, 0, 1.2), .36), ((.02, .03, 2.1), .33), ((-.08, 0, 3), .3), ((0, 0, 4.4), .17)], 10, True)
    for a, z0, r, z1 in ((.3, 1.9, 1.7, 3.5), (2.4, 2.2, 1.6, 3.7), (4.3, 2.0, 1.5, 3.6), (5.4, 2.7, 1.3, 4.3)): tube([((0, 0, z0), .17), ((math.cos(a) * r * .5, math.sin(a) * r * .5, z0 + (z1 - z0) * .4), .13), ((math.cos(a) * r, math.sin(a) * r, z1), .06)], 6)
    clumps = [(V((0, 0, 6.35)), 1.35)]
    for k, (n, rad, z, r) in enumerate(((6, 1.95, 3.95, 1.16), (5, 1.5, 5.1, 1.25))):
        for i in range(n): a = (i + .5 * k) / n * math.tau + (R() - .5) * .35; clumps.append((V((math.cos(a) * rad, math.sin(a) * rad, z + (R() - .5) * .5)), r * (.88 + R() * .26)))
    mid = V((0, 0, 4.5)); DK, MD, HI = lin(0x2f6b22), lin(0x5da32f), lin(0xb4dd55); mix = lambda a, c, t: [x + (y - x) * max(0, min(1, t)) for x, y in zip(a, c)]
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2 if leaves > 900 else 1, radius=1); ico = bpy.context.object.data
    for c, r in clumps: # dark cores stop you seeing through the crown
        for p in ico.polygons: pts = [ico.vertices[i].co for i in p.vertices]; b.face([c + q * r * .86 for q in pts], [mix(lin(0x27561c), MD, .25 + q.z * .45) for q in pts], [q for q in pts])
    bpy.data.objects.remove(bpy.context.object)
    tot = sum(r * r for _, r in clumps); made = 0
    for c, r in clumps:
        for i in range(int(leaves * r * r / tot)):
            for _ in range(8):
                z = 2 * R() - 1; a = R() * math.tau; h = math.sqrt(1 - z * z); n = V((h * math.cos(a), h * math.sin(a), z)); p = c + n * r * (.88 + R() * .2)
                if all((p - q).length > s * .86 for q, s in clumps if q is not c): break
            else: continue
            t = n.cross(V((0, 0, 1))); t = t.normalized() if t.length > .1 else V((1, 0, 0)); t = M.Rotation(R() * math.tau, 3, n) @ t; out = (n + t * (.35 + R() * .5)).normalized(); side = n.cross(out).normalized(); L = size * (.75 + R() * .5); w = L * .33
            tip, base, l, rr = p + out * L * .6, p - out * L * .4, p + side * w + n * .05, p - side * w + n * .05; soft = (n * .75 + (p - mid).normalized() * .5).normalized()
            lit = .5 + .5 * soft.z; col = mix(mix(DK, MD, lit * 1.5), HI, (lit - .5) * 1.5 + (R() - .5) * .45); dim = [v * .8 for v in col]; q = [base, rr, tip, l]
            if (q[1] - q[0]).cross(q[2] - q[0]).dot(n) < 0: q = [base, l, tip, rr]
            b.face(q, [dim, col, [v * 1.08 for v in col], col], [soft] * 4); made += 1
    return b.finish(name)

bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete()
def export(ob):
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/{ob.name}.glb', use_selection=True, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_materials='NONE', export_yup=True)
for o in (barn(), tree('tree', 2300, .5, 3), tree('tree-far', 420, .95, 5)): export(o)
