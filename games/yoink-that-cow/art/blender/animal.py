"""Builds an animal from a model sheet (side, front and back view in one picture) and writes a skinned .glb plus a texture.

Everything is measured in pixels of the sheet at 2576 wide, then turned into metres. Game space: x = the animal's left, y = up, z = forward.
Parts are tubes with given radii; they are fused, smoothed and reduced, then painted by projecting the sheet onto them."""
import bpy, json, math, os, struct, sys
import numpy as np
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
OUT = os.path.abspath(sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '.')
SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src')
lin = lambda h: np.array([((h >> s) & 255) / 255 for s in (16, 8, 0)]) ** 2.2


# ------------------------------------------------------------------ shapes
def tube(path, n=20, power=2.0, cap=True, steps=4):
    """Closed tube. path: rows of (x, y, z, r, w): centre, radius across the path in the side plane, half width sideways."""
    P = np.array(path, float); V_, F = [], []
    if len(P) > 2:  # smooth the path: Catmull-Rom
        q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
        for i in range(1, len(q) - 2):
            for t in np.arange(steps) / steps:
                a, b, c, d = q[i - 1:i + 3]; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        P = np.array(out + [q[-2]])
    P[:, 3:] = np.maximum(P[:, 3:], .004)
    for i, (x, y, z, r, w) in enumerate(P):
        d = P[min(i + 1, len(P) - 1), :3] - P[max(i - 1, 0), :3]; d /= np.linalg.norm(d)
        side = np.array([1., 0, 0]); side -= d * d[0]; side /= np.linalg.norm(side); up = np.cross(d, side)
        for k in range(n):
            a = k / n * math.tau; c, s = math.cos(a), math.sin(a); e = 2 / power
            V_.append(np.array([x, y, z]) + side * w * math.copysign(abs(c) ** e, c) + up * r * math.copysign(abs(s) ** e, s))
    for i in range(len(P) - 1):
        for k in range(n): a, b = i * n + k, i * n + (k + 1) % n; F.append((a, b, b + n, a + n))
    if cap:
        for i, rev in ((0, True), (len(P) - 1, False)):
            V_.append(P[i, :3].copy()); m = len(V_) - 1
            for k in range(n): a, b = i * n + k, i * n + (k + 1) % n; F.append((b, a, m) if rev else (a, b, m))
    return np.array(V_), F

def make(name, verts, faces):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.validate()
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); return ob

def active(ob): bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob

def modify(ob, kind, **kw):
    active(ob); m = ob.modifiers.new('m', kind)
    for k, v in kw.items(): setattr(m, k, v)
    bpy.ops.object.modifier_apply(modifier='m')

def fuse(parts, voxel, smooth, tris):
    V_, F = [], []
    for v, f in parts: n = len(V_); V_ += list(v); F += [tuple(i + n for i in q) for q in f]
    ob = make('skin', V_, F); modify(ob, 'REMESH', mode='VOXEL', voxel_size=voxel); modify(ob, 'SMOOTH', factor=.5, iterations=smooth)
    n = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    modify(ob, 'DECIMATE', ratio=tris / n, use_symmetry=True, symmetry_axis='X'); modify(ob, 'TRIANGULATE'); return ob


# ------------------------------------------------------------------ the sheet
class Sheet:
    """Views are read with the outline and background replaced by the colours next to them, so nothing grey gets on the skin."""
    def __init__(self, name, views, erase, ground, scale, outline=7):
        img = bpy.data.images.load(os.path.join(SRC, name)); w, h = img.size; a = np.empty(w * h * 4, np.float32)
        img.pixels.foreach_get(a); a = a.reshape(h, w, 4)[::-1, :, :3].copy()
        self.k, self.ground, self.scale, self.views = w / 2576, ground, scale, views
        bg = np.median(a[:40].reshape(-1, 3), 0); solid = np.abs(a - bg).max(2) > .11
        plain = solid.copy()
        if 'seeds' in views: solid = self.inside(solid, [(x * self.k, y * self.k) for x, y in views['seeds']])
        if 'plain' in views: solid[int(views['plain'] * self.k):] = plain[int(views['plain'] * self.k):]  # below this line the animal has no white, so the simple test is safer
        for _ in range(int(outline * self.k)):
            s = solid.copy(); s[1:] &= solid[:-1]; s[:-1] &= solid[1:]; s[:, 1:] &= solid[:, :-1]; s[:, :-1] &= solid[:, 1:]; solid = s
        yy, xx = np.mgrid[0:h, 0:w] / self.k
        for poly in erase:
            if not hasattr(poly[0], '__len__'): x, y, rx, ry = poly; solid &= ((xx - x) / rx) ** 2 + ((yy - y) / ry) ** 2 > 1; continue
            inside = np.zeros_like(solid)
            for (ax, ay), (bx, by) in zip(poly, poly[1:] + poly[:1]):
                if ay != by: inside ^= ((ay > yy) != (by > yy)) & (xx < (bx - ax) * (yy - ay) / (by - ay) + ax)
            solid &= ~inside
        self.img = np.empty_like(a); edges = [0, *[int(v * self.k) for v in views['cuts']], w]
        for l, r in zip(edges, edges[1:]): self.img[:, l:r] = self.fill(a[:, l:r], solid[:, l:r])  # each view on its own
    @staticmethod
    def inside(solid, seeds, q=4):
        """For white animals on a light sheet: only what can be reached from the edge of the sheet (or from a seed, between the legs) is background."""
        h, w = solid.shape[0] // q, solid.shape[1] // q; open_ = ~solid[:h * q, :w * q].reshape(h, q, w, q).any((1, 3)); out = np.zeros((h, w), bool)
        todo = [(0, x) for x in range(w)] + [(h - 1, x) for x in range(w)] + [(int(y) // q, int(x) // q) for x, y in seeds]
        while todo:
            y, x = todo.pop()
            if 0 <= y < h and 0 <= x < w and open_[y, x] and not out[y, x]: out[y, x] = True; todo += [(y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)]
        near = out.copy()
        for _ in range(2): n = near.copy(); n[1:] |= near[:-1]; n[:-1] |= near[1:]; n[:, 1:] |= near[:, :-1]; n[:, :-1] |= near[:, 1:]; near = n
        up = lambda m: np.pad(np.repeat(np.repeat(m, q, 0), q, 1), ((0, solid.shape[0] - h * q), (0, solid.shape[1] - w * q)), 'edge')
        return solid & ~up(out) | ~up(near)
    @staticmethod
    def fill(a, solid):
        levels = [(a * solid[..., None], solid.astype(np.float32))]; q = lambda z: z[::2, ::2] + z[1::2, ::2] + z[::2, 1::2] + z[1::2, 1::2]
        while min(levels[-1][1].shape) > 2:
            c, m = levels[-1]; H, W = m.shape; c = np.pad(c, ((0, H % 2), (0, W % 2), (0, 0))); m = np.pad(m, ((0, H % 2), (0, W % 2)))
            cs, ms = q(c), q(m); full = np.minimum(ms, 1); levels.append((cs / np.maximum(ms, 1e-6)[..., None] * full[..., None], full))
        c, m = levels[-1]; out = c / np.maximum(m, 1e-6)[..., None]
        for c, m in levels[-2::-1]:
            g = np.pad(out, ((1, 1), (1, 1), (0, 0)), 'edge')  # double the size, smoothly, so no square edges show
            for axis in (0, 1):
                w = np.moveaxis(g, axis, 0); u = np.empty((2 * len(w) - 4, *w.shape[1:]), a.dtype); u[::2] = .75 * w[1:-1] + .25 * w[:-2]; u[1::2] = .75 * w[1:-1] + .25 * w[2:]; g = np.moveaxis(u, 0, axis)
            out = c + g[:m.shape[0], :m.shape[1]] * (1 - m)[..., None]
        return out
    def read(self, view, p):
        cx = self.views[view]; px = {'side': cx - p[:, 2] / self.scale, 'front': cx + p[:, 0] / self.scale, 'back': cx - p[:, 0] / self.scale}[view] * self.k
        py = (self.ground - p[:, 1] / self.scale) * self.k; x, y = np.clip(px, 0, self.img.shape[1] - 1.01), np.clip(py, 0, self.img.shape[0] - 1.01)
        i, j = x.astype(int), y.astype(int); fx, fy = (x - i)[:, None], (y - j)[:, None]; I = self.img
        return (I[j, i] * (1 - fx) + I[j, i + 1] * fx) * (1 - fy) + (I[j + 1, i] * (1 - fx) + I[j + 1, i + 1] * fx) * fy
    def at(self, side, y, x=0.0): return (x * self.scale, (self.ground - y) * self.scale, (self.views['side'] - side) * self.scale)


# ------------------------------------------------------------------ paint, weights, export
def unwrap(ob, margin=.004):
    active(ob); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=margin, area_weight=.3); bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.empty(len(ob.data.loops) * 2, np.float32); ob.data.uv_layers.active.data.foreach_get('uv', uv); return uv.reshape(-1, 2) * .975 + .003

def bake(size, tris, uv, pos, nor, shade):
    """shade(positions, normals) -> colours, for every texel of the skin; then bleed the colours over the seams."""
    img, solid = np.zeros((size, size, 3), np.float32), np.zeros((size, size), bool); T, P_, N_ = [], [], []
    for t, loops in tris:
        q = uv[loops] * size - .5; x0, y0 = np.floor(q.min(0) - 1).astype(int); x1, y1 = np.ceil(q.max(0) + 1).astype(int)
        gx, gy = np.meshgrid(np.arange(max(x0, 0), min(x1 + 1, size)), np.arange(max(y0, 0), min(y1 + 1, size))); gx, gy = gx.ravel(), gy.ravel()
        a, b, c = q; d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(d) < 1e-9: continue
        l0 = ((b[1] - c[1]) * (gx - c[0]) + (c[0] - b[0]) * (gy - c[1])) / d; l1 = ((c[1] - a[1]) * (gx - c[0]) + (a[0] - c[0]) * (gy - c[1])) / d
        l = np.stack([l0, l1, 1 - l0 - l1], 1); ok = l.min(1) > -.02
        T.append(np.stack([gy[ok], gx[ok]], 1)); P_.append(l[ok] @ pos[t]); N_.append(l[ok] @ nor[t])
    T, P_, N_ = map(np.vstack, (T, P_, N_)); N_ /= np.linalg.norm(N_, axis=1, keepdims=True) + 1e-9
    img[T[:, 0], T[:, 1]] = shade(P_, N_); solid[T[:, 0], T[:, 1]] = True
    img = Sheet.fill(img, solid); img[int(size * .985):] = 1; return img

def occlusion(objs, pts, nors, reach, strength, lift=.012):
    """How sheltered each point is, so shadows sit in the folds."""
    V_, F = [], []
    for v, f in objs: n = len(V_); V_ += [tuple(x) for x in v]; F += [tuple(int(i) + n for i in q) for q in f]
    tree = BVHTree.FromPolygons(V_, F); dirs, out = [], np.ones(len(pts))
    for i in range(40): z = 1 - (i + .5) / 40; r = math.sqrt(1 - z * z); dirs.append(V((r * math.cos(i * 2.39996), r * math.sin(i * 2.39996), z)))
    for i, (p, n) in enumerate(zip(pts, nors)):
        n = V(n); q = V((0, 0, 1)).rotation_difference(n); o = V(p) + n * lift; hit = 0.0
        for d in dirs:
            h = tree.ray_cast(o, q @ d, reach)
            if h[0] is not None: hit += 1 - h[3] / reach
        out[i] = 1 - strength * hit / len(dirs)
    return out

def chain(pts, joints, names):
    """Weights along a row of joints: each point belongs to the stretch it is nearest to, with a soft hand-over at each joint."""
    J = np.array(joints, float); seg = np.linalg.norm(np.diff(J, axis=0), axis=1); s = np.concatenate([[0], np.cumsum(seg)]); best, t = np.full(len(pts), 1e9), np.zeros(len(pts)); last = len(J) - 2
    for i in range(last + 1):
        d = J[i + 1] - J[i]; u = np.clip(((pts - J[i]) @ d) / (d @ d), 0 if i else -9, 1 if i < last else 9)
        e = np.linalg.norm(pts - (J[i] + np.clip(u, 0, 1)[:, None] * d), axis=1); m = e < best; best[m] = e[m]; t[m] = s[i] + u[m] * seg[i]
    step = lambda j: np.clip((t - s[j]) / (.9 * min(seg[j - 1], seg[j])) + .5, 0, 1); W = {}
    for i, n in enumerate(names): W[n] = np.minimum(step(i) if i else 1, 1 - step(i + 1) if i < len(names) - 1 else 1) * np.ones(len(pts))  # names[i] owns joint i to i + 1
    return W

def write_glb(path, bones, data):
    """bones: name -> (parent or None, position). data: pos, nor, uv, col, joints, weights, index."""
    names = list(bones); blob, views, acc = b'', [], []
    def add(a, kind, comp, target=None, norm=False, box=False):
        nonlocal blob
        a = np.ascontiguousarray(a); raw = a.tobytes(); views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(raw), **({'target': target} if target else {})}); blob += raw + b'\0' * (-len(raw) % 4)
        acc.append({'bufferView': len(views) - 1, 'componentType': comp, 'count': len(a), 'type': kind, **({'normalized': True} if norm else {}), **({'min': a.min(0).tolist(), 'max': a.max(0).tolist()} if box else {})}); return len(acc) - 1
    W = np.round(data['weights'] * 255).astype(int); W[np.arange(len(W)), W.argmax(1)] += 255 - W.sum(1); C = np.clip(np.c_[data['col'], np.ones(len(data['col']))], 0, 1)
    at = {'POSITION': add(data['pos'].astype('<f4'), 'VEC3', 5126, 34962, box=True), 'NORMAL': add(data['nor'].astype('<f4'), 'VEC3', 5126, 34962),
          'TEXCOORD_0': add(np.round(np.clip(data['uv'], 0, 1) * 65535).astype('<u2'), 'VEC2', 5123, 34962, True), 'COLOR_0': add(np.round(C * 65535).astype('<u2'), 'VEC4', 5123, 34962, True),
          'JOINTS_0': add(data['joints'].astype('u1'), 'VEC4', 5121, 34962), 'WEIGHTS_0': add(W.astype('u1'), 'VEC4', 5121, 34962, True)}
    index = add(data['index'].astype('<u2').ravel(), 'SCALAR', 5123, 34963); M = np.tile(np.eye(4, dtype='<f4'), (len(names), 1, 1))
    for i, b in enumerate(names): M[i, 3, :3] = -np.array(bones[b][1])
    ibm = add(M.reshape(-1, 16), 'MAT4', 5126); nodes = []
    for b in names:
        par, p = bones[b]; q = np.array(p, float) - (np.array(bones[par][1]) if par else 0); kids = [names.index(c) for c in names if bones[c][0] == b]
        nodes.append({'name': b, 'translation': [float(v) for v in q], **({'children': kids} if kids else {})})
    nodes.append({'name': 'skin', 'mesh': 0, 'skin': 0}); roots = [i for i, b in enumerate(names) if bones[b][0] is None]
    J = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [*roots, len(nodes) - 1]}], 'nodes': nodes, 'meshes': [{'primitives': [{'attributes': at, 'indices': index}]}],
         'skins': [{'joints': list(range(len(names))), 'inverseBindMatrices': ibm, 'skeleton': roots[0]}], 'buffers': [{'byteLength': len(blob)}], 'bufferViews': views, 'accessors': acc}
    j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(blob)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(blob), 0x004E4942) + blob)

def save_image(path, rgb):
    """rgb has row 0 at the bottom, like Blender's own pictures."""
    h, w, _ = rgb.shape; im = bpy.data.images.new('out', w, h); im.pixels.foreach_set(np.dstack([np.clip(rgb, 0, 1), np.ones((h, w))]).astype(np.float32).ravel())
    im.filepath_raw = path; im.file_format = 'PNG'; im.save()

class Extras:
    """Parts with their own plain colours (eyes, mane, teeth). Each vertex has a colour and one or more bones."""
    def __init__(self): self.v, self.f, self.c, self.w, self.ao = [], [], [], [], []
    def add(self, verts, faces, col, weights, ao=True):
        n, m = len(self.v), len(verts); self.v += [np.array(v, float) for v in verts]
        self.f += [tuple(int(i) + n for i in t) for q in faces for t in ([q] if len(q) == 3 else [(q[0], q[1], q[2]), (q[0], q[2], q[3])])]
        self.c += [np.array(col[i] if np.ndim(col) > 1 else col, float) for i in range(m)]; self.w += weights if isinstance(weights, list) else [weights] * m; self.ao += [ao] * m

def normals(v, f):
    n = np.zeros_like(v); t = np.array(f); c = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    for k in range(3): np.add.at(n, t[:, k], c)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)

def ball(centre, r, look, rings, n=16):
    """A ball built round the direction `look`. rings: (degrees, colour) from the pole outwards; two rings close together make a sharp edge."""
    look = np.array(look, float); look /= np.linalg.norm(look); a = np.cross([0, 1, 0], look); a /= np.linalg.norm(a); b = np.cross(look, a); V_, C, F = [], [], []
    for th, col in rings:
        th = math.radians(th)
        for k in range(n): p = k / n * math.tau; V_.append(np.array(centre) + r * (look * math.cos(th) + (a * math.cos(p) + b * math.sin(p)) * math.sin(th))); C.append(col)
    for i in range(len(rings) - 1):
        for k in range(n): p, q = i * n + k, i * n + (k + 1) % n; F.append((p, p + n, q + n, q))
    return np.array(V_), F, np.array(C)

def build(name, sheet, parts, bones, extras, tris=5600, voxel=.028, smooth=7, size=1024, ao=(.75, .55), unit=1.0):
    """parts: dicts of mesh, weight(points) -> {bone: w}; front/back (bool or points -> 0..1): which views may paint it; side: strength of the side view; squeeze(points): read the colour from here instead; fuse: melt into the skin. unit: size of a pixel compared with the giraffe's."""
    names = list(bones); V_, F, part_of = [], [], []; bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete()
    groups = ([(fuse([p['mesh'] for p in parts if p.get('fuse', True)], voxel, smooth, tris), None)] if any(p.get('fuse', True) for p in parts) else []) + [(make('p', *p['mesh']), i) for i, p in enumerate(parts) if not p.get('fuse', True)]
    for ob, i in groups:
        if i is not None: modify(ob, 'TRIANGULATE')
        n = len(V_); V_ += [tuple(v.co) for v in ob.data.vertices]; F += [tuple(v + n for v in p.vertices) for p in ob.data.polygons]; part_of += [i] * len(ob.data.vertices)
    ob = make('all', V_, F); pos = np.array(V_); uv = unwrap(ob)
    idx = np.array([p.vertices[:] for p in ob.data.polygons]); loops = np.array([p.loop_indices[:] for p in ob.data.polygons]); nor = normals(pos, idx)
    trees = [BVHTree.FromPolygons([tuple(v) for v in p['mesh'][0]], p['mesh'][1]) for p in parts]; fused = [p.get('fuse', True) for p in parts]
    near = np.array([[(0 if g == i else 9) if g is not None else (trees[i].find_nearest(v)[3] if fused[i] else 9) for i in range(len(parts))] for v, g in zip(V_, part_of)])
    W = np.zeros((len(V_), len(names)))
    for i, p in enumerate(parts):
        k = 1 / (near[:, i] + .025 * unit) ** 4
        for b, w in p['weight'](pos).items(): W[:, names.index(b)] += k * w
    W /= W.sum(1, keepdims=True); edge = np.array([e.vertices[:] for e in ob.data.edges])
    for _ in range(3 if groups[0][1] is None else 0):
        S, c = W.copy(), np.ones(len(W))
        for a, b in ((0, 1), (1, 0)): np.add.at(S, edge[:, a], W[edge[:, b]]); np.add.at(c, edge[:, a], 1)
        W = S / c[:, None]
    owner = near.argmin(1); kd = KDTree(len(V_))
    for i, v in enumerate(V_): kd.insert(v, i)
    kd.balance()
    def shade(p, n):
        o = np.array([owner[kd.find(q)[1]] for q in p]); s = n[:, 0] ** 2 + .12; f, b = np.maximum(n[:, 2], 0) ** 2 * 1.6, np.maximum(-n[:, 2], 0) ** 2 * 1.6
        for i, q in enumerate(parts):
            m = o == i
            for key, arr in (('front', f), ('back', b)): g = q.get(key, True); arr[m] *= g(p[m]) if callable(g) else float(g)
            s[m] *= q.get('side', 1)
            if 'squeeze' in q and m.any(): p = p.copy(); p[m] = q['squeeze'](p[m])
        t = np.stack([s, f, b], 1) ** 2.5; t /= t.sum(1, keepdims=True) + 1e-12
        return np.clip(sheet.read('side', p) * t[:, :1] + sheet.read('front', p) * t[:, 1:2] + sheet.read('back', p) * t[:, 2:], 0, 1)
    tex = bake(size, list(zip(idx, loops)), uv, pos, nor, shade); ev, ef = np.array(extras.v), np.array(extras.f); en = normals(ev, ef)
    world = [(pos, idx), (ev, ef)]; shadow = occlusion(world, pos, nor, *ao, .012 * unit); es = occlusion(world, ev, en, *ao, .012 * unit); es[~np.array(extras.ao)] = 1
    tone = lambda a: np.stack([a, a ** 1.18, a ** 1.28], 1)  # folds go warm, not grey
    seen, out, index = {}, [], []  # split vertices where the texture has a seam
    for t, l in zip(idx, loops):
        for v, k in zip(t, l):
            key = (int(v), round(float(uv[k][0]), 5), round(float(uv[k][1]), 5))
            if key not in seen: seen[key] = len(out); out.append((v, uv[k][0], 1 - uv[k][1]))
            index.append(seen[key])
    v = np.array([o[0] for o in out]); n = len(out); EW = np.zeros((len(ev), len(names)))
    for i, w in enumerate(extras.w):
        for b, k in w.items(): EW[i, names.index(b)] += k
    W_ = np.vstack([W[v], EW]); W_ = np.pad(W_, ((0, 0), (0, max(0, 4 - W_.shape[1])))); top = np.argsort(-W_, 1)[:, :4]; w4 = np.take_along_axis(W_, top, 1); w4 /= w4.sum(1, keepdims=True); top[w4 == 0] = 0
    write_glb(f'{OUT}/{name}.glb', bones, dict(pos=np.vstack([pos[v], ev]), nor=np.vstack([nor[v], en]), uv=np.vstack([np.array([o[1:] for o in out]), np.tile([.5, .004], (len(ev), 1))]),
              col=np.vstack([tone(shadow)[v], np.array(extras.c) * tone(es)]), joints=top, weights=w4, index=np.concatenate([index, ef.ravel() + n])))
    save_image(f'{OUT}/{name}.png', tex); print('MODEL', name, 'triangles', len(idx) + len(ef), 'vertices', n + len(ev), 'bones', len(names))
