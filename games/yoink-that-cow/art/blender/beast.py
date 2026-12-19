"""One recipe for all short-necked animals: give it measurements in pixels of the sheet (2576 wide) and it builds body, face, mouth and bones.

Rows are (side x, y, radius, half width[, sideways]), all in pixels. See cow.py for a full example. The giraffe came first and has its own script."""
from animal import *

BLACK, WHITE, DARK, RED = lin(0x160c08), lin(0xfffdf8), lin(0x2e1a12), lin(0x6b1f22)

class Beast:
    def __init__(self, name, height, top, ground, views, erase, mid, sheet=None, snap=False):
        """height in metres from `ground` up to `top` (pixels). mid: the middle of the body (side x, y). sheet: the picture's file, when it is not <name>.jpeg.
        snap: eyes, brows, ear roots and tufts are fitted to the skin (eyes set into the face, roots sunk in), so nothing floats or hides inside the head."""
        self.name, self.K, self.snap, self.headmesh = name, height / (ground - top), snap, None; self.sheet = Sheet(sheet or f'{name}.jpeg', views, erase, ground, self.K)
        self.x, self.parts = Extras(), []; self.bones = {'root': (None, (0, 0, 0)), 'body': ('root', self.P(*mid))}; self.mid = mid
    def P(self, side, y, x=0): return self.sheet.at(side, y, x)
    def row(self, side, y, r, w, x=0): return (*self.P(side, y, x), r * self.K, w * self.K)
    def tube(self, rows, n=20, power=2.0, steps=3): return tube([self.row(*q) for q in rows], n, power, steps=steps)
    def py(self, p): return self.sheet.ground - p[:, 1] / self.K  # back to pixels
    def below(self, y0, y1): return lambda p: np.clip((self.py(p) - y0) / (y1 - y0), 0, 1)
    def above(self, y0, y1): return lambda p: np.clip((y1 - self.py(p)) / (y1 - y0), 0, 1)
    def part(self, mesh, weight, **kw):
        w = (lambda p, b=weight: {b: np.ones(len(p))}) if isinstance(weight, str) else weight; self.parts.append(dict(mesh=mesh, weight=w, **kw))

    def body(self, torso, neck, head, joints, front, n=26, power=2.0, hpower=2.1, head_kw={}, **kw):
        """joints: two neck joints, then the head's. front: from which y down the front view may paint the chest (above it hangs the head)."""
        j = [self.P(*q) for q in joints]; B = self.bones; B['neck1'] = ('body', j[0]); B['neck2'] = ('neck1', j[1]); B['head'] = ('neck2', j[2]); self.head = j[2]
        root, nose = self.P(*self.mid), self.P(*head[-3][:2]); self.neckw = lambda p: chain(p, [root, *j, nose], ['body', 'neck1', 'neck2', 'head'])
        self.headmesh = self.tube(head, 24, hpower); self.part(self.tube(torso, n, power), 'body', front=self.below(*front), **kw); self.part(self.tube(neck, 22), self.neckw, front=self.below(*front)); self.part(self.headmesh, 'head', **head_kw)

    # ---- fitting parts to the skin (used when snap is on)
    @staticmethod
    def _tree(meshes):
        V_, F = [], []
        for v, f in meshes: n = len(V_); V_ += [tuple(map(float, q)) for q in v]; F += [tuple(int(i) + n for i in q) for q in f]
        return BVHTree.FromPolygons(V_, F)
    def face_z(self, x, y):
        """How far forward the head's skin is at this sideways x and height y (metres), seen from the front; None if the head is not there."""
        h = self._tree([self.headmesh]).ray_cast(V((x, y, 50.)), V((0, 0, -1.))); return None if h[0] is None else h[0][2]
    def onskin(self, p, depth):
        """p moved in along the line to the head bone until it is `depth` metres under the skin (when it is outside or just under it)."""
        p = np.array(p, float); c = np.array(self.head); d = c - p; D = np.linalg.norm(d)
        if D < 1e-6: return p
        d /= D; tree = self._tree([q['mesh'] for q in self.parts if q.get('fuse', True)])
        o = p - d * 5.0; h = tree.ray_cast(V(o), V(d))  # from far outside, along the same line: the first skin it meets
        if h[0] is None: return p
        hit = np.array(h[0]); return p if (p - hit) @ d > depth else hit + d * depth
    def leg(self, name, rows, hip, knee, front=True, back=True):
        for s, n in ((1, 'L'), (-1, 'R')):
            def along(y):
                for (a, b, _, _, x), (c, d, _, _, z) in zip(rows, rows[1:]):
                    if b <= y <= d: t = (y - b) / (d - b); return self.P(a + (c - a) * t, y, s * (x + (z - x) * t))
            one, two = f'{name}{n}1', f'{name}{n}2'; a, b = along(hip), along(knee); self.bones[one] = ('body', a); self.bones[two] = (one, b)
            def w(p, a=a, b=b, one=one, two=two): c = chain(p, [a, b, (b[0], 0, b[2])], [one, two]); up = np.clip((p[:, 1] - a[1]) / (90 * self.K) + .5, 0, 1); return {'body': up, **{k: q * (1 - up) for k, q in c.items()}}
            self.part(tube([self.row(a, b, r, w_, s * x) for a, b, r, w_, x in rows], 16, steps=3), w, front=front, back=back)
    def tail(self, rows, joint, n=8, steps=2, **kw):
        a, b, c = self.P(*rows[0][:2]), self.P(*joint), self.P(*rows[-1][:2]); self.bones['tail1'] = ('body', a); self.bones['tail2'] = ('tail1', b)
        w = lambda p: chain(p, [a, b, c], ['tail1', 'tail2']); kw = {'front': False, 'back': False, 'fuse': False, **kw}; self.part(self.tube(rows, n, steps=steps), w, **kw); self.tailw = w

    def towards(self, rows, k):
        """For fat furry tails: the rims take their colour from nearer the middle, so the outline in the sheet does not smear over the narrow sides."""
        J = np.array([self.P(*q[:2]) for q in rows])
        def f(p):
            best, out = np.full(len(p), 1e9), p.copy()
            for a, b in zip(J, J[1:]):
                d = b - a; u = np.clip(((p - a) @ d) / (d @ d), 0, 1); c = a + u[:, None] * d; e = np.linalg.norm((p - c)[:, 1:], axis=1); m = e < best; best[m] = e[m]; out[m] = (c + (p - c) * k)[m]
            return out
        return f
    def ears(self, base, tip, width, hollow=.42, droop=0, forward=0, n=8, m=5, blunt=5, turn=0, paint=None, **kw):
        """A leaf, hollow at the front. droop bends the tip down, forward bends it to the viewer (both in lengths of the ear).
        turn: degrees the leaf is turned about its own length, so the hollow looks forward (a horse's ears) instead of sideways."""
        for s, N in ((1, 'L'), (-1, 'R')):
            V_, F = [], []; a, b = np.array(self.P(base[0], base[1], s * base[2])), np.array(self.P(tip[0], tip[1], s * tip[2])); ax = b - a; L = np.linalg.norm(ax); ax /= L
            up = np.array([0, 1., 0]) if abs(ax[1]) < .8 else np.array([0, 0, -1.]); up -= ax * (ax @ up); up /= np.linalg.norm(up); out = np.cross(ax, up) * s
            if turn: c, q = math.cos(math.radians(turn)), math.sin(math.radians(turn)); up, out = up * c + out * q, out * c - up * q
            if self.snap: a = self.onskin(a, width * self.K * .35); L = np.linalg.norm(b - a)
            for face in (1, 0):
                for i in range(n):
                    t = i / (n - 1); w = width * self.K * (.34 + .66 * math.sin(math.pi * min(1, t * .98 + .02) ** .8) ** (.9 if blunt < 9 else .3)) * (1 - t ** blunt)
                    for j in range(m): u = j / (m - 1) * 2 - 1; V_.append(a + ax * L * t + up * u * w + out * ((u * u - 1) * w * hollow - (0 if face else .09) * w * (1 - u * u) * (1 - t)) + np.array([0, -droop * L * t * t, forward * L * t * t]))
            for f in (0, 1):
                for i in range(n - 1):
                    for j in range(m - 1): q0 = f * n * m + i * m + j; q = (q0, q0 + m, q0 + m + 1, q0 + 1); F.append(q if (f == 0) == (s > 0) else q[::-1])
            self.bones[f'ear{N}'] = ('head', tuple(a))
            if paint is None: self.part((np.array(V_), F), f'ear{N}', side=.001, fuse=False, **kw); continue
            # plain colours instead of the sheet (for ears so big they hide the head in the drawings): the hollow side paint[0], fading to paint[1] at the rim, the back paint[1]
            inner, outer = paint; C = [outer if face == 0 else outer + (inner - outer) * min(1, (1 - abs(j / (m - 1) * 2 - 1)) * 1.6) * min(1, (1 - i / (n - 1)) * 3 + .2) for face in (1, 0) for i in range(n) for j in range(m)]
            self.x.add(V_, F, np.array(C), {f'ear{N}': 1})

    def flap(self, outline, side, thick, inner, outer, lean=0.3, bone_at=None, name='ear'):
        """A flat ear the shape of the front view: outline is (sideways, y) all round, in pixels, for the left one (the right is its mirror).
        It stands at `side` (side-view x), leaning back by `lean` pixels per pixel sideways; the front is `inner` fading to `outer` at the rim, the back `outer`."""
        O = np.array(outline, float); c = O.mean(0); K = self.K
        Q = np.vstack([O[-1], O, O[:2]]); O = np.array([.5 * (2 * b + (cc - a) * t + (2 * a - 5 * b + 4 * cc - d) * t * t + (3 * b - a - 3 * cc + d) * t ** 3) for a, b, cc, d in zip(Q, Q[1:], Q[2:], Q[3:]) for t in (0, .25, .5, .75)])  # a smooth closed curve
        for s, N in ((1, 'L'), (-1, 'R')):
            def at(q, back=0.0): sw, y = q; return np.array(self.P(side + (sw - O[:, 0].min()) * lean + back, y, s * sw))
            n = len(O); V_ = [at(c)] + [at(q) for q in O] + [at(c, thick)] + [at(q, thick * .6) for q in O]
            F = []
            for i in range(n):
                j = (i + 1) % n; F += [(0, 1 + j, 1 + i), (n + 1, n + 2 + i, n + 2 + j), (1 + i, 1 + j, n + 2 + j, n + 2 + i)]
            if s < 0: F = [f[::-1] for f in F]
            C = [inner] + [outer * .9 + inner * .1] * n + [outer] * (n + 1)
            root = at(bone_at or (O[:, 0].min(), c[1])); self.bones[f'{name}{N}'] = ('head', tuple(root)); self.x.add(V_, F, np.array(C), {f'{name}{N}': 1})

    def eyes(self, at, r, iris, lid, look=(.62, -.02, .80), pupil=13, ring=23, brow=DARK, brow_up=50, brow_size=1.0, frown=0, lid_to=(.30, .78, -.55), n=14):
        K, x = self.K, self.x; R = r * K; iris = np.array(iris)
        for s, N in ((1, 'L'), (-1, 'R')):
            c = np.array(self.P(at[0], at[1], s * at[2])); g = np.array((s * look[0], look[1], look[2])); B = np.array(self.P(at[0] - 6, at[1] - brow_up, s * (at[2] - 2)))
            if self.snap:  # the eye sits where the drawing's front view puts it, sunk 40% into the skin; the brow lies on the skin above it
                z = self.face_z(c[0], c[1])
                if z is not None: c[2] = z - R * .4
                z = self.face_z(B[0], B[1]); B[2] = (z - 3 * K) if z is not None else c[2] + R * .3
            self.bones[f'eye{N}'] = self.bones[f'lid{N}'] = ('head', tuple(c)); self.bones[f'brow{N}'] = ('head', tuple(B))
            v, f, col = ball(c, R, g, [(.01, BLACK), (pupil, BLACK), (pupil + .1, iris), (ring, iris * .8), (ring + 1, DARK), (ring + 3, DARK), (ring + 3.1, WHITE), (55, WHITE), (85, WHITE), (118, WHITE * .9)], n); x.add(v, f, col, {f'eye{N}': 1}, False)
            h = g / np.linalg.norm(g) * R + np.array([s * -.1, .26, .08]) * R; v, f, col = ball(c + h * .97, R * .13, h, [(.01, WHITE), (90, WHITE)], 6); x.add(v, f, col, {f'eye{N}': 1}, False)  # glint
            v, f, col = ball(c, R * 1.08, (s * lid_to[0], *lid_to[1:]), [(a, lid * k) for a, k in ((.01, 1), (30, 1), (60, .98), (86, .86), (90, .3), (91.5, .25))], n); x.add(v, f, col, {f'lid{N}': 1}, False)
            if brow is not None:
                q = brow_size; b = tube([(*(B + np.array((s * ox * q, oy * q + (ox * .02) * frown, oz * q)) * K), t * q * K, 3.2 * q * K) for ox, oy, oz in ((-24, -3, 14), (-13, 4, 12), (4, 7, 6), (19, 3, -4), (28, -6, -13)) for t in [1.5 if abs(ox) > 23 else 5]], 6, steps=1); x.add(*b, brow, {f'brow{N}': 1}, False)

    def mouth(self, hinge, jaw, line, tongue=lin(0xd9717a), teeth=(), inside=RED, n=14, plain=None, **kw):
        """jaw: rows of the lower jaw. line: (side x, upper lip y, lower rim y, half width) from the corner of the mouth to the front. teeth: (side x, y from, y to, half size, sideways, bone)."""
        x, P = self.x, self.P; self.bones['jaw'] = ('head', P(*hinge)); 
        if plain is None: self.part(self.tube(jaw, n, 2.3, steps=2), 'jaw', fuse=False, back=False, **kw)
        else: x.add(*self.tube(jaw, n, steps=2), plain, {'jaw': 1})
        L = [(*q[:3], q[3]) for q in line] + [(*q[:3], -q[3]) for q in reversed(line)]; m = len(L); both = lambda fs: fs + [q[::-1] for q in fs]; fan = [(0, i, i + 1) for i in range(1, m - 1)]
        x.add([P(a, u + 2, w * .84) for a, u, l, w in L], both(fan), inside * .5, {'head': 1}, False); x.add([P(a, l - 1, w * .8) for a, u, l, w in L], both(fan), inside * .7, {'jaw': 1}, False)
        back = [L[1], L[0], L[-1], L[-2]]; x.add([P(a, u - 8, w * .84) for a, u, l, w in back] + [P(a, l + 6, w * .84) for a, u, l, w in back], both([(i, i + 1, i + 5, i + 4) for i in range(3)]), inside * .6, [{'head': 1}] * 4 + [{'jaw': 1}] * 4, False)
        a0, a1 = line[0][0], line[-1][0]; f = lambda t: (a0 + (a1 - a0) * t, np.interp(-(a0 + (a1 - a0) * t), [-q[0] for q in line], [q[2] for q in line]), np.interp(-(a0 + (a1 - a0) * t), [-q[0] for q in line], [q[3] for q in line]))
        if tongue is not None: x.add(*self.tube([(f(t)[0], f(t)[1] - h, 7, f(t)[2] * w) for t, h, w in ((.1, 0, .3), (.35, 4, .55), (.6, 3, .58), (.8, 1, .4))], 8, steps=1), tongue, {'jaw': 1}, False)
        for a, y0, y1, r, w, b in teeth:
            for s in ((1, -1) if w else (1,)): x.add(*self.tube([(a, y0, r, r * 1.25, s * w), (a, y1, r * .7, r, s * w)], 5), lin(0xfff6df), {b: 1}, False)

    def horns(self, rows, colours, n=9, steps=2, bone='head'):
        """rows from the skull to the tip; colours: (how far along 0..1, colour)."""
        for s in (1, -1):
            v, f = tube([self.row(a, b, r, r, s * x) for a, b, r, x in rows], n, steps=steps); k = len(v) - 2; rings = k // n; t = np.r_[np.repeat(np.arange(rings) / (rings - 1), n), 0, 1]
            self.x.add(v, f, np.stack([np.interp(t, [c[0] for c in colours], [c[1][i] for c in colours]) for i in range(3)], 1), {bone: 1})
    def plate(self, outline, middle, thick, colour, bone='head'):
        """A puffy flat shape in the side plane, such as a comb. outline: (side x, y) all round, seen from the middle."""
        n = len(outline); V_ = [self.P(*q) for q in outline]; c = np.array(middle)
        for s in (1, -1): V_ += [self.P(*(c + (np.array(q) - c) * .72), s * thick) for q in outline] + [self.P(*c, s * thick * 1.15)]
        F = []
        for i in range(n):
            j = (i + 1) % n; a, b = n + i, n + j; F += [(i, a, b, j), (a, 2 * n, b)]; a, b = a + n + 1, b + n + 1; F += [(i, j, b, a), (a, b, 3 * n + 1)]
        V_ = np.array(V_); f0 = F[0]; inward = np.cross(V_[f0[1]] - V_[f0[0]], V_[f0[2]] - V_[f0[0]]) @ np.array([1, 0, 0]) < 0
        self.x.add(V_, [f[::-1] for f in F] if inward else F, np.array([colour * .75] * n + [colour] * (2 * n + 2)), {bone: 1})
    def ring(self, at, r, thick, colour, lean=.3, n=16, m=6, bone='head'):
        """A nose ring, hanging from `at`, its lower end leaning forward."""
        c = np.array(self.P(*at)); K = self.K; dn = np.array([0, -math.cos(lean), math.sin(lean)]); fw = np.array([0, math.sin(lean), math.cos(lean)]); V_, F = [], []
        for i in range(n):
            a = i / n * math.tau; o = np.array([math.sin(a), 0, 0]) - dn * math.cos(a)
            for j in range(m): q = j / m * math.tau; V_.append(c + (dn * r + o * (r + thick * math.cos(q)) + fw * thick * math.sin(q)) * K); F.append((i * m + j, (i + 1) % n * m + j, (i + 1) % n * m + (j + 1) % m, i * m + (j + 1) % m))
        self.x.add(V_, F, colour, {bone: 1})
    def tuft(self, points, colour, bone='head', spread=1.0):
        """Hair: each is (root side x, y, sideways, tip side x, y, sideways, half width). A small three-sided spike."""
        K = self.K
        for a, b, c, d, e, g, w in points:
            p, q = np.array(self.P(a, b, c)), np.array(self.P(d, e, g))
            if self.snap and bone == 'head': p = self.onskin(p, w * K)
            ax = (q - p) / np.linalg.norm(q - p); u = np.cross(ax, [0, 0, 1.]); u /= np.linalg.norm(u) + 1e-9; v = np.cross(ax, u); m = p + (q - p) * .5
            self.x.add([p + u * w * K, p - u * w * K, p + v * w * .6 * K, p - v * w * .6 * K, m + u * w * .8 * K, m - u * w * .8 * K, m + v * w * .5 * K, m - v * w * .5 * K, q],
                       [(0, 2, 6, 4), (2, 1, 5, 6), (1, 3, 7, 5), (3, 0, 4, 7), (4, 6, 8), (6, 5, 8), (5, 7, 8), (7, 4, 8)], [colour * .8] * 4 + [colour] * 4 + [colour * 1.15], {bone: 1} if isinstance(bone, str) else bone, False)

    def build(self, tris=3600, size=1024):
        K = self.K; build(self.name, self.sheet, self.parts, self.bones, self.x, tris=tris, voxel=6.8 * K, size=size, ao=(180 * K, .55), unit=K / .0041107)
        # where a plunger sits: on top of the head between the eyes, and on the flank; measured from the bone
        V_, F = [], []
        for p in self.parts:
            if p.get('fuse', True): n = len(V_); V_ += [tuple(v) for v in p['mesh'][0]]; F += [tuple(int(i) + n for i in q) for q in p['mesh'][1]]
        tree = BVHTree.FromPolygons(V_, F); r = lambda q: [round(float(v), 2) for v in q]; e = np.array(self.bones['eyeL'][1]); H, B = np.array(self.bones['head'][1]), np.array(self.bones['body'][1])
        o = np.array([0, e[1] + 90 * K, e[2] + 60 * K]); d = np.array([0, e[1] + 20 * K, e[2] - 40 * K]) - o; h = tree.ray_cast(V(o), V(d / np.linalg.norm(d))); g = tree.ray_cast(V((-9, B[1] + 20 * K, B[2])), V((1, 0, 0)))
        print('MODEL grips: head', h[0] and r(np.array(h[0]) - H), 'way', h[1] and r(h[1]), 'body', g[0] and r(np.array(g[0]) - B), '| body at', r(B), 'head at', r(H), 'eye', r(e), 'nose z', round(max(v[2] for v in V_), 2), 'width', round(max(v[0] for v in V_), 2))
