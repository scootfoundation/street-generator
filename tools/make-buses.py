"""Turns a downloaded bus model into assets/buses.bin and assets/buses.json, which js/carmodels.js opens: Auckland's single decker,
and a double decker that keeps the lower half of the same model and has an upper deck built here to match.

  python tools/make-buses.py <folder with transit-bus.glb>        (needs: pip install bpy numpy)

The model is "Transit Bus | Two Service Doors (variant)" by kurtismedia, CC BY 4.0 (see CREDITS.txt), from a copy of Sketchfab's free
models: huggingface.co/datasets/allenai/objaverse, glbs/000-030/80ccd0ba61af4c0cbc862db81b85a3e1.glb
Everything below works in the app's own axes: x to the vehicle's left, y up, z forward, metres, wheels on y = 0.
"""
import gzip, json, math, os, sys
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

SRC = os.path.join(sys.argv[1], 'transit-bus.glb')
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')

NAVY, SILVER, YELLOW, WHITE = '#0b1a3c', '#9a9fa2', '#f2cf05', '#eef1f2'
AMBER, BLACK, LINES = '#ffb02e', '#0a0c0e', '#7f93b3'
HEAD, TAIL, TURN, PLATE = '#f1f4f4', '#740a08', '#e59a2c', '#e9e2c4'  # glow.js and plates.js find lamps and plates by these
INSIDE = {'plain'}

# what each material of the download becomes: (the app's material, colour, how many of its triangles to keep)
KINDS = {
    'Exterior_Main': ('paint', NAVY, 1),
    'Rubber': ('plain', '#141516', 1),
    'Window_Frames': ('gloss', BLACK, .55),
    'Windows': ('busglass', '#ffffff', 1),
    'Black_Hardware': ('plain', '#15181c', .3),
    'Passenger_Poles': ('plain', YELLOW, .2),
    'Brush': ('plain', BLACK, 1),
    'Door_Parts': ('plain', '#1a1d20', .07),
    'Wheel_Rims': ('gloss', '#a3a7a9', .08),
    'Steering_Wheel': ('plain', '#101113', .06),
    'Underpanel': ('plain', '#0d0f10', 1),
    'Vent': None,
    'Registration_Plates': ('gloss', PLATE, 1),
    'Interior_Floor': ('plain', '#2d3136', 1),
    'Wall_Panel': ('plain', '#565b60', .03),
    'Metal_Grips': ('plain', '#777c80', 1),
    'Seat_Base': ('plain', '#23272b', .008),
    'Chair': ('plain', '#1f4a78', .006),
    'Chair_Mounts': None,
    'Orange_Light_Glass': ('gloss', TURN, 1),
    'White_Light_Glass': ('gloss', HEAD, 1),
    'Red_Light_Glass': ('gloss', TAIL, 1),
    'Exterior_Light_Casing': ('gloss', '#8f9598', .05),
    'Driver_Casing': ('plain', '#1d1f22', .3),
    'Roof_Panel': ('plain', '#8d9194', .05),
    'Passenger_Lights_White': ('plain', '#f5f2df', 1),
    'Passenger_Lights_Blue': ('plain', '#f5f2df', 1),
    'Rails': ('plain', YELLOW, .5),
    'Roof_Dividers': ('plain', '#8d9194', .1),
    'Drivers_Carpet': ('plain', '#1b1d20', .05),
    'Drivers_Wall_Panel': ('plain', '#2b2f33', .03),
    'MIrrors': ('gloss', '#7e8a92', 1),
    'Hinge': None,
}


# ---------------------------------------------------------------- triangles
TYRES = {'Object_141', 'Object_151', 'Object_161', 'Object_169'}
LIPS = 'Object_362'  # round the wheel openings


class Tris:
    """corners p and directions n (count, 3, 3), a material and a colour for each triangle, and whether it is inside the bus"""

    def __init__(self, p=None, n=None, m=None, c=None, deep=None):
        self.p = np.zeros((0, 3, 3)) if p is None else np.asarray(p, float)
        self.n = np.zeros((0, 3, 3)) if n is None else np.asarray(n, float)
        k = len(self.p)
        self.m = np.array([m] * k if isinstance(m, str) else ([] if m is None else m), dtype=object)
        self.c = np.array([c] * k if isinstance(c, str) else ([] if c is None else c), dtype=object)
        self.deep = np.full(k, bool(deep)) if deep is None or isinstance(deep, bool) else np.asarray(deep, bool)

    def __len__(self):
        return len(self.p)

    def pick(self, mask):
        return Tris(self.p[mask], self.n[mask], self.m[mask], self.c[mask], self.deep[mask])

    def __add__(self, o):
        return Tris(*[np.concatenate([getattr(self, k), getattr(o, k)]) for k in ('p', 'n', 'm', 'c', 'deep')])

    def moved(self, by):
        return Tris(self.p + np.array(by), self.n, self.m, self.c, self.deep)

    def bent(self, fn):
        """every corner sent through fn(points) -> points"""
        return Tris(fn(self.p.reshape(-1, 3)).reshape(-1, 3, 3), self.n, self.m, self.c, self.deep)

    def dyed(self, col):
        return Tris(self.p, self.n, self.m, np.array([col] * len(self), dtype=object), self.deep)

    @property
    def mid(self):
        return self.p.mean(1)


def split(t, f, fine=None, curved=-99):
    """cuts every triangle along f = 0; returns (where f < 0, where f > 0). fine: first break up long edges near
    the line, ahead of z = curved"""
    if fine:
        for _ in range(7):
            a = t.p[:, [0, 1, 2]]
            b = t.p[:, [1, 2, 0]]
            d = np.linalg.norm(a - b, axis=2)
            near = np.minimum(abs(f(a.reshape(-1, 3))), abs(f(b.reshape(-1, 3)))).reshape(-1, 3) < d * 1.2
            long = (d > fine) & near & (np.maximum(a[:, :, 2], b[:, :, 2]) > curved)
            if not long.any():
                break
            t = halve(t, long)
    v = f(t.p.reshape(-1, 3)).reshape(-1, 3)
    v[abs(v) < 1e-6] = 1e-6
    neg, pos = (v < 0).all(1), (v > 0).all(1)
    mixed = np.where(~neg & ~pos)[0]
    bits = {0: [], 1: []}
    for i in mixed:
        for side, keep in ((0, v[i] < 0), (1, v[i] > 0)):
            P, N = [], []
            for a in range(3):
                b = (a + 1) % 3
                if keep[a]:
                    P.append(t.p[i, a])
                    N.append(t.n[i, a])
                if keep[a] != keep[b]:
                    w = v[i, a] / (v[i, a] - v[i, b])
                    P.append(t.p[i, a] + (t.p[i, b] - t.p[i, a]) * w)
                    N.append(t.n[i, a] + (t.n[i, b] - t.n[i, a]) * w)
            for q in range(1, len(P) - 1):
                bits[side].append(([P[0], P[q], P[q + 1]], [N[0], N[q], N[q + 1]], i))
    out = []
    for side, whole in ((0, neg), (1, pos)):
        r = t.pick(whole)
        if bits[side]:
            ix = [b[2] for b in bits[side]]
            r = r + Tris([b[0] for b in bits[side]], [b[1] for b in bits[side]], t.m[ix], t.c[ix], t.deep[ix])
        out.append(r)
    return out


def halve(t, long):
    """puts a corner in the middle of each marked edge"""
    k = long.sum(1)
    out = [t.pick(k == 0)]
    P, N, I = [], [], []
    for i in np.where(k > 0)[0]:
        ring = []
        for a in range(3):
            b = (a + 1) % 3
            ring.append((t.p[i, a], t.n[i, a], False))
            if long[i, a]:
                ring.append(((t.p[i, a] + t.p[i, b]) / 2, (t.n[i, a] + t.n[i, b]) / 2, True))
        mids = [q for q, r in enumerate(ring) if r[2]]
        L = len(ring)
        if len(mids) == 3:
            tri = [(0, 1, 5), (1, 2, 3), (3, 4, 5), (1, 3, 5)]
        else:
            s = mids[0]
            tri = [(s, (s + q) % L, (s + q + 1) % L) for q in range(1, L - 1)]
        for x in tri:
            P.append([ring[q][0] for q in x])
            N.append([ring[q][1] for q in x])
            I.append(i)
    return out[0] + Tris(P, N, t.m[I], t.c[I], t.deep[I])


# ---------------------------------------------------------------- blender
def from_mesh(me, world, m, c, deep=False):
    """a blender mesh as triangles; world takes it to the app's axes"""
    me.calc_loop_triangles()
    k = len(me.loop_triangles)
    if not k:
        return Tris()
    vi = np.empty(k * 3, np.int32)
    li = np.empty(k * 3, np.int32)
    me.loop_triangles.foreach_get('vertices', vi)
    me.loop_triangles.foreach_get('loops', li)
    co = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', co)
    no = np.empty(len(me.loops) * 3)
    me.corner_normals.foreach_get('vector', no)
    W = np.array(world)
    p = co.reshape(-1, 3)[vi] @ W[:3, :3].T + W[:3, 3]
    n = no.reshape(-1, 3)[li] @ np.linalg.inv(W[:3, :3])
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    p, n = p.reshape(-1, 3, 3), n.reshape(-1, 3, 3)
    if np.linalg.det(W[:3, :3]) < 0:
        p, n = p[:, ::-1], n[:, ::-1]
    return Tris(p, n, m, c, deep)


TURNED = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))  # blender's axes to the app's: the front was at -y


def thinned(ob, keep):
    """the object's mesh with about that share of its triangles"""
    if keep < 1 and len(ob.data.polygons) > 60:
        q = ob.modifiers.new('thin', 'DECIMATE')
        q.ratio = max(keep, 40 / len(ob.data.polygons))
    dg = bpy.context.evaluated_depsgraph_get()
    return ob.evaluated_get(dg).to_mesh()


def tyre(x, y, z, r, wide):
    """a tyre, or a pair side by side if it is wide: walls that bulge a little, and grooves round the tread"""
    rows, e = [], math.copysign(1, x)
    for c in ([x] if wide < .3 else [x + e * (wide / 2 - .13), x - e * (wide / 2 - .13)]):
        w = min(wide, .26) / 2
        outline = [(-.93, r - .165, -1, 0), (-1, r - .1, -1, 0), (-.95, r - .025, -.9, .4), (-.84, r, -.3, .95)]
        for g in (-.35, .35):
            outline += [(g - .05, r, 0, 1), (g - .04, r - .009, 0, 1), (g + .04, r - .009, 0, 1), (g + .05, r, 0, 1)]
        outline += [(-a, b, -n, m) for a, b, n, m in outline[3::-1]]
        turn = lambda k: (math.cos(k * math.tau / 36), math.sin(k * math.tau / 36))
        rows.append([[(np.array([c + a * w, y + b * s, z + b * q]), np.array([n, m * s, m * q])) for a, b, n, m in outline] for q, s in map(turn, range(37))])
    return sum((grid(k, 'plain', '#141516') for k in rows), Tris())


def grille(z0, z1, y0, y1, x):
    """the engine's air intake: a black recess with slats"""
    t = solid((.02, y1 - y0, z1 - z0), (x - .012, (y0 + y1) / 2, (z0 + z1) / 2), 'plain', '#050607', 0)
    for i in range(8):
        y = y0 + (i + .5) * (y1 - y0) / 8
        t = t + solid((.03, .012, z1 - z0 - .03), (x, y, (z0 + z1) / 2), 'plain', '#22262b', 0, turn=0)
    for z in (z0, (z0 + z1) / 2, z1):
        t = t + solid((.036, y1 - y0 + .03, .03), (x, (y0 + y1) / 2, z), 'plain', '#15181c', .004, 1)
    for y in (y0, y1):
        t = t + solid((.036, .03, z1 - z0 + .03), (x, y, (z0 + z1) / 2), 'plain', '#15181c', .004, 1)
    return t


def download():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=SRC)
    out = []
    for ob in [o for o in bpy.context.scene.objects if o.type == 'MESH']:
        name = ob.data.materials[0].name.split('.')[0] if ob.data.materials else ''
        kind = KINDS.get(name)
        if not kind:
            continue
        corners = np.array([ob.matrix_world @ Vector(c) for c in ob.bound_box])
        mid, size = (corners.min(0) + corners.max(0)) / 2, np.ptp(corners, axis=0)
        if abs(mid).max() < .2 or mid[0] > 1.7:
            continue  # patterns the modeller copied from, left at the middle or beside the bus
        m, c, keep = kind
        if ob.name in TYRES:  # the download's tread is far too fine to see
            out.append((name, ob.name, tyre(mid[0], mid[2], -mid[1], size[2] / 2, size[0])))
            continue
        if name == 'Rubber' and keep == 1 and len(ob.data.polygons) > 4000:
            keep = .3  # the lips of the wheel arches
        if name == 'Exterior_Main' and len(ob.data.polygons) > 2400:
            keep = .5
        if name == 'Black_Hardware' and abs(mid[0]) > 1.3:
            keep = .4
        seat = name in ('Chair', 'Seat_Base')
        if seat and len(ob.data.polygons) < 3000:
            keep = .02
        t = from_mesh(thinned(ob, keep), TURNED @ ob.matrix_world, m, c)
        b0, b1 = t.p.reshape(-1, 3).min(0), t.p.reshape(-1, 3).max(0)
        inner = b1[0] < 1.19 and b0[0] > -1.19 and b1[2] < 5.6 and b0[2] > -5.6
        t.deep[:] = inner or name in ('Interior_Floor', 'Wall_Panel', 'Roof_Panel', 'Roof_Dividers', 'Metal_Grips', 'Rails')
        out.append((name, ob.name, t))
    return out


# ---------------------------------------------------------------- shapes of our own
def plate(points, hole=None):
    """a flat outline (with a hole) as triangles of 2D points"""
    from mathutils.geometry import tessellate_polygon
    loops = [[Vector((x, y, 0)) for x, y in points]] + ([[Vector((x, y, 0)) for x, y in hole]] if hole else [])
    flat = [v for l in loops for v in l]
    return [[tuple(flat[i][:2]) for i in tri] for tri in tessellate_polygon(loops)]


def arc(x, y, r, a, b, n=18):
    return [(x + math.cos(math.radians(a + (b - a) * i / n)) * r, y + math.sin(math.radians(a + (b - a) * i / n)) * r) for i in range(n + 1)]


def bend(x, y, r, w, a, b, n=18):
    return arc(x, y, r + w / 2, a, b, n) + arc(x, y, r - w / 2, b, a, n)


def bar(x, y, w, h):
    return [(x, y), (x + w, y), (x + w, y + h), (x, y + h)]


def ribbon(pts, w):
    a, b = [], []
    for i, p in enumerate(pts):
        q, r = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]
        l = math.hypot(r[0] - q[0], r[1] - q[1]) or 1
        ux, uy = -(r[1] - q[1]) / l * w / 2, (r[0] - q[0]) / l * w / 2
        a.append((p[0] + ux, p[1] + uy))
        b.append((p[0] - ux, p[1] - uy))
    return [tri for i in range(len(pts) - 1) for tri in ([a[i], b[i], b[i + 1]], [a[i], b[i + 1], a[i + 1]])]


W, R = .2, .275
B = R + W / 2
# letters for capitals 1 high: how wide, filled outlines, (outline, hole) pairs
LETTERS = {
    'M': (1.02, [bar(0, 0, W, 1), bar(.82, 0, W, 1), [(0, 1), (.22, 1), (.51, .53), (.51, .2)], [(1.02, 1), (.8, 1), (.51, .53), (.51, .2)]], []),
    'e': (.75, [bend(B, B, R, W, 0, 312), bar(.12, B - .075, .6, .15)], []),
    't': (.5, [bar(.13, .12, W, .82), bar(0, .58, .47, .16), bend(.4, .17, .17, W * .9, 180, 275, 8)], []),
    'r': (.5, [bar(0, 0, W, .74), bend(.36, .4, .25, W, 80, 180, 8)], []),
    'o': (.75, [], [(arc(B, B, B, 0, 348, 29), arc(B, B, B - W, 0, 348, 29))]),
}


def name():
    """the AT badge and "Metro" as 2D triangles, capitals 1 high, and how wide"""
    out = plate(arc(.75, .5, .75, 0, 351, 39), arc(.75, .5, .62, 0, 351, 39))
    for p in ([(.24, .17), (.42, .17), (.66, .84), (.5, .84)], bar(.58, .17, .16, .67), bar(.38, .3, .3, .13), bar(.8, .7, .46, .14), bar(.95, .17, .16, .6)):
        out += plate(p)
    x = 1.62
    for ch in 'Metro':
        wide, solid, holed = LETTERS[ch]
        for p in solid:
            out += plate([(a + x, b) for a, b in p])
        for p, h in holed:
            out += plate([(a + x, b) for a, b in p], [(a + x, b) for a, b in h])
        x += wide + .09
    return out, x - .09


# letters 5 dots wide and 7 high, a row at a time from the top; each row is a number whose bits are the dots
DOTS = {
    '2': [14, 17, 1, 6, 8, 16, 31], '5': [31, 16, 30, 1, 1, 17, 14], 'B': [30, 17, 17, 30, 17, 17, 30], 'C': [14, 17, 16, 16, 16, 17, 14],
    'D': [30, 17, 17, 17, 17, 17, 30], 'R': [30, 17, 17, 30, 20, 18, 17], 'd': [1, 1, 15, 17, 17, 17, 15], 'i': [4, 0, 12, 4, 4, 4, 14],
    'm': [0, 0, 26, 21, 21, 21, 21], 'n': [0, 0, 30, 17, 17, 17, 17], 'o': [0, 0, 14, 17, 17, 17, 14], 't': [8, 8, 28, 8, 8, 9, 6],
    'y': [0, 0, 17, 17, 15, 1, 14], ' ': [0] * 7,
}


def dots(text, x, y, h):
    d, out = h / 7, []
    for i, ch in enumerate(text):
        for j, row in enumerate(DOTS[ch]):
            a = 0
            while a < 5:
                n = 0
                while a + n < 5 and row & (16 >> (a + n)):
                    n += 1
                if n:
                    out += plate(bar(x + (i * 6 + a) * d, y + (6 - j) * d, (n - .2) * d, d * .8))
                a += n + 1
    return out


class Skin:
    """the outside of a bus, for laying flat shapes on it"""

    def __init__(self, t):
        t = t.pick(~t.deep)
        self.tree = BVHTree.FromPolygons([tuple(v) for v in t.p.reshape(-1, 3)], [(i * 3, i * 3 + 1, i * 3 + 2) for i in range(len(t))])

    def lay(self, tris, way, m, c, lift=.006, flat=None):
        """2D triangles seen from 'left', 'right', 'front' or 'back', dropped onto the outside. flat: at that x or z instead"""
        P, N = [], []
        for tri in tris:
            q = []
            for a, b in tri:
                if way in ('left', 'right'):
                    s = 1 if way == 'left' else -1
                    o, d = Vector((s * 3, b, a)), Vector((-s, 0, 0))
                else:
                    s = 1 if way == 'front' else -1
                    o, d = Vector((a, b, s * 9)), Vector((0, 0, -s))
                hit = self.tree.ray_cast(o, d)[0]
                if hit is None:
                    break
                hit = np.array(hit)
                if flat is not None:
                    hit[0 if way in ('left', 'right') else 2] = s * flat
                q.append(hit - np.array(d) * lift)
            if len(q) < 3:
                continue
            g = np.cross(q[1] - q[0], q[2] - q[0])
            if np.linalg.norm(g) < 1e-12:
                continue
            if g @ -np.array(d) < 0:
                q = q[::-1]
                g = -g
            P.append(q)
            N.append([g / np.linalg.norm(g)] * 3)
        return Tris(P, N, m, c) if P else Tris()


def solid(size, at, m, c, bevel=.02, parts=2, taper=None, deep=False, turn=0):
    """a box with soft edges; taper(p) may reshape it"""
    me = bpy.data.meshes.new('b')
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector([v.co[i] * size[i] for i in range(3)])
        if taper:
            v.co = Vector(taper(*v.co))
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=parts, profile=.5, affect='EDGES')
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(me)
    bm.free()
    me.set_sharp_from_angle(angle=math.radians(50))
    return from_mesh(me, Matrix.Translation(at) @ Matrix.Rotation(turn, 4, 'X'), m, c, deep)


def tube(pts, r, m, c, sides=7, deep=False):
    pts = [Vector(p) for p in pts]
    fine = []
    for i in range(len(pts) - 1):  # a smooth curve through the points
        a, b, d, e = pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(len(pts) - 1, i + 2)]
        for k in range(4 if len(pts) > 2 else 1):
            t = k / 4
            fine.append(.5 * ((2 * b) + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t ** 3))
    fine.append(pts[-1])
    rings, normals = [], []
    for i, p in enumerate(fine):
        d = (fine[min(len(fine) - 1, i + 1)] - fine[max(0, i - 1)]).normalized()
        u = d.orthogonal().normalized() if i == 0 else (u - d * u.dot(d)).normalized()
        v = d.cross(u)
        ns = [u * math.cos(k / sides * 2 * math.pi) + v * math.sin(k / sides * 2 * math.pi) for k in range(sides)]
        normals.append(ns)
        rings.append([p + n * r for n in ns])
    P, N = [], []
    for i in range(len(fine) - 1):
        for k in range(sides):
            l = (k + 1) % sides
            for tri in (((i, k), (i, l), (i + 1, l)), ((i, k), (i + 1, l), (i + 1, k))):
                P.append([rings[a][b] for a, b in tri])
                N.append([normals[a][b] for a, b in tri])
    return Tris(P, N, m, c, deep)


def cylinder_in(z, y, r, x0, x1, c):
    """a dark wheel well seen from inside: half a drum from x0 to x1"""
    P, N = [], []
    for i in range(20):
        a, b = [math.pi * (-.06 + 1.12 * k / 20) for k in (i, i + 1)]
        A, C = (y + math.sin(a) * r, z + math.cos(a) * r), (y + math.sin(b) * r, z + math.cos(b) * r)
        na, nb = (0, -math.sin(a), -math.cos(a)), (0, -math.sin(b), -math.cos(b))
        q = [(x0, *A), (x1, *A), (x1, *C), (x0, *C)]
        for tri, nn in (((0, 1, 2), (na, na, nb)), ((0, 2, 3), (na, nb, nb))):
            P.append([q[k] for k in tri])
            N.append(nn)
    P, N = np.array(P, float), np.array(N, float)
    g = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
    back = (g * N[:, 0]).sum(1) < 0
    P[back], N[back] = P[back][:, ::-1], N[back][:, ::-1]
    return Tris(P, N, 'plain', c)


# ---------------------------------------------------------------- the livery
def silver(nose, waist, sweep0, sweep1, sill, roof, double=False):
    """f(points): > 0 where the body is silver. The skirt sweeps up at the front into the pillars"""
    def f(p):
        x, y, z = abs(p[:, 0]), p[:, 1], p[:, 2]
        t = np.clip((z - sweep0) / (sweep1 - sweep0), 0, 1)
        side = np.maximum(waist + (sill - waist) * t ** 2.4 - y, (z - sweep1) * 2)
        front = np.maximum(np.maximum(1.085 - y, x - np.interp(y, [1.09, 1.5], [.95, 1.12])), y - roof)
        if double:  # a navy bowl round the lamps, over a silver lip
            front = np.maximum(np.interp(x, [0, .7, 1.0, 1.2, 1.27], [.43, .47, .6, .9, 1.3]) - y, x - np.interp(y, [1.09, 1.5], [1.2, 1.12]))
        return np.where(z > nose, front, side)
    return f


def painted(t, f):
    """the paint split into navy and silver"""
    body, rest = t.pick(t.m == 'paint'), t.pick(t.m != 'paint')
    navy, grey = split(body, f, .16, 4.1)
    return rest + navy.dyed(NAVY) + grey.dyed(SILVER)


def yellow_mirrors(t):
    """the shells of the door mirrors, which stand clear of the body"""
    x = abs(t.mid[:, 0])
    y = t.mid[:, 1]
    shell = (x > 1.33) & (y < 2.33) & (y > 1.5) & (t.c == '#15181c')
    t.c[shell] = YELLOW
    t.m[shell] = 'gloss'
    return t


def tracks(path, n=4, gap=.072, w=.014):
    return [tri for i in range(n) for tri in ribbon(path(i * gap), w)]


def label(z, y):
    return plate(bar(z - .27, y - .1, .54, .1)), plate(bar(z - .2, y - .075, .4, .05))


# ---------------------------------------------------------------- the single decker
BOWL = {'Object_278', 'Object_290'}  # the middle of the nose, which is navy between silver corners


def single(parts):
    t, bowl = Tris(), Tris()
    for _, ob, q in parts:
        if ob in BOWL:
            bowl = bowl + q
        else:
            t = t + q
    t = yellow_mirrors(t)
    t = painted(t, silver(5.57, .97, 4.15, 5.57, 1.36, 2.4)) + bowl
    t = t + grille(-5.5, -4.36, .6, 1.19, 1.264)
    # an air conditioner on the roof: a long navy hood with soft edges, louvres and two fans
    hood = lambda x, y, z: (x * (.84 if y > 0 else 1), y, z * (.86 if y > 0 else 1))
    t = t + solid((1.9, .3, 3), (0, 3.1, -1.7), 'paint', NAVY, .09, 4, hood)
    for s in (-1, 1):
        for i in range(7):
            t = t + solid((.02, .09, .3), (s * .872, 3.11, -2.85 + i * .38), 'plain', '#05070c', 0)
    t = t + solid((1.1, .06, .9), (0, 2.99, 2.2), 'paint', NAVY, .02)
    skin = Skin(t)
    word, wide = name()
    h = .4
    for way, s in (('left', 1), ('right', -1)):
        t = t + skin.lay([[(-4.45 - s * (a - wide / 2) * h, 1.42 + b * h) for a, b in q] for q in word], way, 'gloss', WHITE, .012, 1.272)
        line = lambda d: [(-5.5, 1.2 - d), (-3.95, 1.2 - d), (-3.72, 1.17 - d), (-3.5, 1.06 - d), (-3.36, .99 - d * .6)]
        if s < 0:
            t = t + skin.lay(tracks(line), way, 'gloss', LINES, .004)
        for z in (1.7, -4.9) if s > 0 else (1.7, -2.6):
            a, b = label(z, 2.34)
            t = t + skin.lay(a, way, 'gloss', '#e9dedd', .004) + skin.lay(b, way, 'gloss', '#b3342f', .006)
    t = front_words(t, skin, word, wide, .64, 2.74, .2)
    return t


def front_words(t, skin, word, wide, y, sign, h):
    t = t + skin.lay([[((a - wide / 2) * .115, y + b * .115) for a, b in q] for q in word], 'front', 'gloss', WHITE, .006)
    t = t + skin.lay(dots('City', -.74, sign + .005, h * .46) + dots('Dominion Rd', -.74, sign - h * .5, h * .4) + dots('25B', .36, sign - h * .42, h * .85), 'front', 'gloss', AMBER, .012)
    return t


# ---------------------------------------------------------------- writing
def welded(t):
    """(points, directions, colour numbers, corners) with shared corners once"""
    face = np.cross(t.p[:, 1] - t.p[:, 0], t.p[:, 2] - t.p[:, 0])
    size = np.linalg.norm(face, axis=1)
    t = t.pick(size > 1e-9)
    face = (face / np.maximum(size, 1e-12)[:, None])[size > 1e-9]
    lost = np.linalg.norm(t.n, axis=2) < .9  # a corner whose direction thinning lost takes its triangle's
    t.n[lost] = np.repeat(face[:, None], 3, 1)[lost]
    p = np.round(t.p.reshape(-1, 3) * 4000).astype(int)
    n = np.round(t.n.reshape(-1, 3) * 127).astype(int)
    c = np.repeat([colour(k) for k in t.c], 3)
    keys = np.concatenate([p, n, c[:, None]], 1)
    u, ix = np.unique(keys, axis=0, return_inverse=True)
    tri = ix.reshape(-1, 3)
    tri = tri[(tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])]
    order = np.full(len(u), -1)
    k = 0
    for i in tri.reshape(-1):  # corners in the order they are used, which zips smaller
        if order[i] < 0:
            order[i] = k
            k += 1
    back = np.argsort(np.where(order < 0, 1 << 40, order))[:k]
    return u[back, :3], u[back, 3:6], u[back, 6:7], order[tri]


COLOURS = []


def colour(h):
    lin = [round(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4, 5) for v in (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))]
    if lin not in COLOURS:
        COLOURS.append(lin)
    return COLOURS.index(lin)


def runs(a):
    """each number as its difference from the one before it, low bytes then high bytes. js/carmodels.js undoes it"""
    a = np.asarray(a).astype(np.int64)
    d = np.diff(a, axis=0, prepend=np.zeros((1, a.shape[1]), np.int64)).T.reshape(-1)
    d = ((d + 32768) % 65536) - 32768
    z = np.where(d >= 0, d << 1, ((-d) << 1) - 1).astype(np.uint16)
    return (z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes()


def far(t, keep):
    """the same bus from a distance: nothing inside, dark glass, and about that many triangles"""
    t = t.pick(~t.deep)
    t.m[t.m == 'busglass'] = 'vglass'
    out = Tris()
    lettering = (t.c == WHITE)
    for m in sorted(set(t.m)):
        for c in sorted(set(t.c[t.m == m])):
            q = t.pick((t.m == m) & (t.c == c))
            if c in (AMBER, LINES, '#e9dedd', '#b3342f'):
                continue
            me = bpy.data.meshes.new('f')
            flat = q.p.reshape(-1, 3)
            me.from_pydata([tuple(v) for v in flat], [], [(i * 3, i * 3 + 1, i * 3 + 2) for i in range(len(q))])
            bm = bmesh.new()
            bm.from_mesh(me)
            bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.002)
            for f in bm.faces:
                f.smooth = True
            bm.to_mesh(me)
            bm.free()
            me.set_sharp_from_angle(angle=math.radians(35))
            ob = bpy.data.objects.new('f', me)
            bpy.context.scene.collection.objects.link(ob)
            share = keep / max(1, len(t))
            out = out + from_mesh(thinned(ob, min(1, share * (3 if len(q) < 600 else 1))), Matrix(), m, c)
    return out


def write(models):
    info, blob = {'colours': COLOURS, 'cars': {}}, b''
    for name_, (t, seats) in models.items():
        listing = []
        t.m[(t.m == 'busglass') & (t.mid[:, 2] > 5.5) & (t.n[:, :, 2].mean(1) > .5)] = 'vpane'  # a windscreen is clear
        t.m[t.m == 'paint'] = 'trampaint'  # satin: long flat sides with a car's shine mirror the whole street and lose their colour
        for m in ('trampaint', 'busglass', 'vpane', 'vglass', 'gloss', 'plain'):
            q = t.pick(t.m == m)
            if not len(q):
                continue
            p, n, c, tri = welded(q)
            assert len(p) < 65536, (name_, m, len(p))
            listing.append({'m': m, 'v': len(p), 'i': int(tri.size)})
            blob += runs(tri.reshape(-1, 1)) + runs(p) + runs(n) + runs(c)
        info['cars'][name_] = {'parts': listing, **({'seats': seats} if seats else {})}
        print(name_, len(t), 'triangles', {q['m']: q['i'] // 3 for q in listing})
    packed = gzip.compress(blob, 9, mtime=0)
    open(os.path.join(ROOT, 'buses.bin'), 'wb').write(packed)
    json.dump(info, open(os.path.join(ROOT, 'buses.json'), 'w'), separators=(',', ':'))
    print(len(packed) // 1024, 'KB')


# ---------------------------------------------------------------- the double decker
LID = 2.5  # the lower half is the download up to here, a little longer; the upper deck is ours
AXLES = (-3.2, -1.85)  # two at the back: the download's own, and one more in front of it
PANES = np.linspace(5.42, -5.92, 9)


def longer(z):
    """where a part of the 12 m bus goes on the 12.6 m one"""
    return z + np.interp(z, [-2.28, -.15], [-.4, .35])


class Shell:
    """the outside of the upper deck. A place on it is (side, how far along) and a height: left and right go by z, front and back by x,
    and the corners between them from 0 to 1. 'a' and 'b' are the ends of a side, wherever the corners leave them at that height"""
    TOP, ROUND = 4.03, .16

    def size(self, y):
        h = np.clip(y - LID, 0, 1.6)
        return 1.262 - .028 * h, 6.108 - .1 * h - .05 * h * h, -6.245 + .03 * h, .035 + .17 * min(1, h / .7), .07 * min(1, h / .7)

    def at(self, place, y):
        side, t = place
        w, f, b, r, bow = self.size(y)
        if side in ('left', 'right'):
            s = 1 if side == 'left' else -1
            z = {'a': f - bow - r, 'b': b + r}.get(t, t)
            return np.array([s * w, y, z]), np.array([s, 0, 0])
        if side in ('front', 'back'):
            e = w - r
            x = {'a': e, 'b': -e}.get(t, t)
            if side == 'back':
                return np.array([x, y, b]), np.array([0, 0, -1])
            return np.array([x, y, f - bow * (x / e) ** 2]), np.array([2 * bow * x / e / e, 0, 1]) / math.hypot(1, 2 * bow * x / e / e)
        s, e = {'fl': (1, 1), 'fr': (-1, 1), 'bl': (1, -1), 'br': (-1, -1)}[side]
        n = np.array([s * math.sin(t * math.pi / 2), 0, e * math.cos(t * math.pi / 2)])
        return np.array([s * (w - r), y, (f - bow - r) if e > 0 else b + r]) + n * r, n

    def point(self, place, y, inset=0):
        if y > self.TOP:  # over the edge of the roof
            k = math.asin(min(1, (y - self.TOP) / self.ROUND))
            p, n = self.at(place, self.TOP)
            up = np.array([0, 1, 0])
            return p - n * self.ROUND * (1 - math.cos(k)) + up * (y - self.TOP), n * math.cos(k) + up * math.sin(k)
        p, n = self.at(place, y)
        d = self.at(place, y + .01)[0] - self.at(place, y - .01)[0]
        out = np.cross(np.cross(d, n), d)
        out /= np.linalg.norm(out)
        return p - out * inset, out

    def patch(self, places, ys, m, c, inset=0):
        return grid([[self.point(q, y, inset) for y in ys] for q in places], m, c)

    def pane(self, side, a, b, y0, y1, deep=.018, n=1):
        """a window set back in a rubber seal"""
        q = [(side, v) for v in np.linspace(a, b, n + 1)]
        t = self.patch(q, [y0, (y0 + y1) / 2, y1], 'busglass', '#ffffff', deep)
        edge = lambda l: grid([[self.point(q, y, i) for i in (0, deep)] for q, y in l], 'plain', '#050607')
        mid = [(k, y0) for k in q], [(k, y1) for k in q], [(q[0], y) for y in (y0, y1)], [(q[-1], y) for y in (y0, y1)]
        centre = self.point((side, (a + b) / 2), (y0 + y1) / 2)[0]
        for l in mid:
            s = edge(l)
            g = np.cross(s.p[:, 1] - s.p[:, 0], s.p[:, 2] - s.p[:, 0])
            g /= np.linalg.norm(g, axis=1, keepdims=True)
            back = (g * (centre - s.mid)).sum(1) < 0
            s.p[back] = s.p[back][:, ::-1]
            g[back] *= -1
            s.n = np.repeat(g[:, None], 3, 1)
            t = t + s
        return t


def grid(rows, m, c):
    """rows of (point, direction), joined into triangles that face the way their directions do"""
    P, N = [], []
    for A, B_ in zip(rows, rows[1:]):
        for i in range(len(A) - 1):
            for tri in ((A[i], B_[i], B_[i + 1]), (A[i], B_[i + 1], A[i + 1])):
                p, n = [q[0] for q in tri], [q[1] for q in tri]
                g = np.cross(p[1] - p[0], p[2] - p[0])
                if np.linalg.norm(g) < 1e-9:
                    continue
                if g @ sum(n) < 0:
                    p, n = p[::-1], n[::-1]
                P.append(p)
                N.append(n)
    return Tris(P, N, m, c)


def upper():
    s, t = Shell(), Tris()
    y0, y1, top = 3.1, 3.98, Shell.TOP
    low, band = [2.52, 2.62, 2.75, 2.9, y0], [y0, 3.3, 3.55, 3.8, y1]
    round_ = [(k, v) for k in ('fl',) for v in np.linspace(0, 1, 7)]
    # a dark joint where the two decks meet
    ring = [('left', v) for v in ('a', 2, -2, 'b')] + [('bl', v) for v in (1, .5, 0)] + [('back', v) for v in ('a', 'b')]
    ring += [('br', v) for v in (0, .5, 1)] + [('right', v) for v in ('b', -2, 2, 'a')] + [('fr', v) for v in (1, .5, 0)]
    ring += [('front', v) for v in ('b', 0, 'a')] + [('fl', v) for v in (0, .5, 1)] + [('left', 'a')]
    t = t + s.patch(ring, [2.47, 2.52], 'plain', '#06080b', .006)
    for side, f, b in (('left', 'fl', 'bl'), ('right', 'fr', 'br')):
        e = 1 if side == 'left' else -1
        corner = [('front', e * 1.06)] + [('front', 'a' if e > 0 else 'b')] + [(f, v) for v in np.linspace(0, 1, 7)] + [(side, 'a')]
        t = t + s.patch(corner + [(side, 5.5)], low + band[1:] + [top], 'paint', SILVER)
        t = t + s.patch([(side, 5.5), (side, 5.0), (side, 2.5), (side, 0), (side, -2.5), (side, 'b')], low, 'paint', NAVY)
        t = t + s.patch([(side, 5.5), (side, 0), (side, 'b')], [y1, top], 'paint', NAVY)
        # the windows: a black band with the panes set into it
        half = .022
        t = t + s.patch([(side, 5.5), (side, PANES[0] - half)], band, 'gloss', BLACK)
        t = t + s.patch([(side, PANES[-1] + half), (side, 'b')], band, 'gloss', BLACK)
        for i, (a, z) in enumerate(zip(PANES, PANES[1:])):
            a, z = a - half, z + half
            if i:
                t = t + s.patch([(side, a + 2 * half), (side, a)], band, 'gloss', BLACK)
            t = t + s.patch([(side, a), (side, z)], [y0, y0 + .05], 'gloss', BLACK) + s.patch([(side, a), (side, z)], [y1 - .05, y1], 'gloss', BLACK)
            t = t + s.pane(side, a, z, y0 + .05, y1 - .05)
        t = t + s.patch([(side, 'b')] + [(b, v) for v in np.linspace(1, 0, 6)] + [('back', 'a' if e > 0 else 'b')], low + band[1:] + [top], 'paint', NAVY)
        for z in PANES[1:-1]:  # joints between the panels
            t = t + grid([[(s.point((side, z + d), y, -.0015)) for y in (2.53, y0)] for d in (-.004, .004)], 'plain', '#04060b')
    # the front: a black panel with the route sign in it, and the big window above
    fx = [('front', v) for v in np.linspace(-1.06, 1.06, 9)]
    t = t + s.patch(fx, low, 'gloss', BLACK) + s.patch(fx, [y1, top], 'paint', SILVER)
    t = t + s.patch(fx, [y0, y0 + .04], 'gloss', BLACK) + s.patch(fx, [y1 - .04, y1], 'gloss', BLACK)
    for e in (-1, 1):
        t = t + s.patch([('front', e * 1.06), ('front', e * 1.02)], [y0 + .04, 3.5, y1 - .04], 'gloss', BLACK)
    t = t + s.pane('front', -1.02, 1.02, y0 + .04, y1 - .04, .012, 8)
    # the back, with one window
    for a, b, c, d in ((-.88, .88, 2.52, 3.2), (-.88, .88, 3.86, top)):
        t = t + s.patch([('back', a), ('back', b)], [c, d], 'paint', NAVY)
    for e in (-1, 1):
        t = t + s.patch([('back', e * .88), ('back', 'a' if e > 0 else 'b')], [2.52, 3.2, 3.86, top], 'paint', NAVY)
    t = t + s.pane('back', -.88, .88, 3.2, 3.86, .018, 2)
    t = t + solid((1.5, .05, .03), (0, 2.95, s.size(2.95)[2] - .01), 'gloss', BLACK, .01)
    for x in (-1.08, 1.08):
        t = t + solid((.05, .16, .03), (x, 3.7, s.size(3.7)[2] - .01), 'gloss', TAIL, .01)
    # the roof
    ring = [q for q in ring if q != ('front', 0)]
    ring = [('left', v) for v in ('a', 4, 2, 0, -2, -4)] + [q for q in ring[3:] if not (q[0] in ('left', 'right') and not isinstance(q[1], str))]
    i = ring.index(('right', 'b'))
    ring = ring[:i + 1] + [('right', v) for v in (-4, -2, 0, 2, 4)] + ring[i + 1:]
    edge = [top + Shell.ROUND * math.sin(k * math.pi / 14) for k in range(7)] + [top + Shell.ROUND * .9999]
    t = t + s.patch(ring, edge, 'paint', NAVY)
    cap = []
    for q in ring:
        p, n = s.point(q, edge[-1])
        row = [(p, n)]
        for k, up in ((.6, .025), (.25, .04), (0, .045)):
            row.append((np.array([p[0] * k, p[1] + up, p[2] * (.97 + .03 * k)]), np.array([p[0] * .06, 1, 0])))
        cap.append(row)
    t = t + grid(cap, 'paint', NAVY)
    for z in (3.4, -2.6):
        t = t + solid((.8, .05, .8), (0, 4.245, z), 'paint', NAVY, .02)
    # rails that push branches away from the front corners
    for e in (-1, 1):
        f = lambda y: s.size(y)[1] - .05
        pts = [(1.1, 2.62, f(2.6)), (1.14, 2.72, f(2.7) + .1), (1.15, 3.2, f(3.2) + .11), (1.14, 3.8, f(3.8) + .11), (1.1, 4.16, f(4) + .05), (1.06, 4.27, f(4) - .2), (1.05, 4.18, f(4) - .42)]
        t = t + tube([(e * x, y, z) for x, y, z in pts], .017, 'gloss', '#b9bec1')
    return t


def upstairs():
    """floor, ceiling, lights, seats and rails"""
    grey, t = '#8d9194', Tris()
    add = lambda *a, **k: solid(*a, **k, deep=True)
    t = t + add((2.44, .05, 12.0), (0, 2.5, -.1), 'plain', '#2d3136', 0) + add((2.4, .012, 11.9), (0, 2.468, -.1), 'plain', grey, 0)
    t = t + add((2.2, .03, 11.3), (0, 4.02, -.2), 'plain', grey, 0)
    for e in (-1, 1):
        t = t + add((.03, .58, 11.3), (e * 1.2, 2.82, -.25), 'plain', '#565b60', 0)
        t = t + add((.09, .02, 10.6), (e * .62, 3.995, -.3), 'plain', '#f5f2df', 0) + add((.09, .02, 10.6), (e * .62, 2.452, -.1), 'plain', '#f5f2df', 0)
    t = t + add((2.3, .5, .04), (0, 2.8, 5.78), 'plain', '#2b2f33', .01)
    seats = []
    for i in range(12):
        z = 4.75 - i * .83
        for e in (-1, 1):
            if e > 0 and i in (3, 4):
                continue  # the stairs
            for x in (.43, .88):
                t = t + add((.42, .09, .42), (e * x, 2.95, z), 'plain', '#1f4a78', .03, 1)
                t = t + add((.42, .68, .07), (e * x, 3.25, z - .25), 'plain', '#1f4a78', .03, 1, turn=-.14)
                seats.append([e * x, 2.53, round(z, 2), 1, .22, 0, .95])
            t = t + add((.82, .03, .03), (e * .655, 3.6, z - .3), 'plain', YELLOW, 0) + add((.05, .36, .3), (e * .6, 2.7, z), 'plain', '#23272b', 0)
    t = t + tube([(-1.1, 3.36, 5.68), (1.1, 3.36, 5.68)], .017, 'plain', YELLOW, 6, True)
    for x in (-.3, .3):
        t = t + tube([(x, 2.6, 5.68), (x, 3.36, 5.68)], .017, 'plain', YELLOW, 6, True)
    for z in (3.9, 1.4, -1.1, -3.6):
        for e in (-1, 1):
            t = t + tube([(e * .2, 2.52, z - .3), (e * .2, 4.0, z - .3)], .015, 'plain', YELLOW, 6, True)
    return t, seats


def wheel_hole(t, z, y=.465, r=.53):
    """cuts an opening in the sides for a wheel"""
    sides = abs(t.p[:, :, 0]).max(1) > 1
    gone = t.deep & sides & (np.hypot(t.mid[:, 1] - y, t.mid[:, 2] - z) < r)
    low = ~t.deep & sides & (t.p[:, :, 1].min(1) < 1.05) & (t.p[:, :, 2].min(1) < z + r) & (t.p[:, :, 2].max(1) > z - r)
    out = split(t.pick(low), lambda p: np.where(abs(p[:, 0]) > .8, r - np.hypot(p[:, 1] - y, p[:, 2] - z), -1), .12)[0]
    return t.pick(~low & ~gone) + out


def double(parts):
    lower, wheels, rear = Tris(), Tris(), ('Object_221', 'Object_250')
    for kind, ob, q in parts:
        b0, b1 = q.p.reshape(-1, 3).min(0), q.p.reshape(-1, 3).max(0)
        mid = (b0[2] + b1[2]) / 2
        if kind in ('Chair', 'Seat_Base', 'Wheel_Rims') or ob in TYRES:
            q = q.moved((0, 0, longer(mid) - mid))
            if mid < -2 and kind not in ('Chair', 'Seat_Base'):
                wheels = wheels + q
        else:
            if ob == LIPS:
                one = q.pick(q.mid[:, 2] < 0)
                wheels = wheels + one.moved((0, 0, AXLES[0] + 2.8))
            p = q.p.copy()
            p[:, :, 2] = longer(p[:, :, 2])
            q = Tris(p, q.n, q.m, q.c, q.deep)
        if ob in rear:
            q.m[:] = 'paint'
            q.c[:] = NAVY
        lower = lower + q
    back = (lower.m == 'busglass') & (lower.mid[:, 2] < -6)
    lower.m[back] = 'paint'
    lower.c[back] = NAVY
    arm = abs(lower.mid[:, 0]) > 1.29
    arms, lower = lower.pick(arm), lower.pick(~arm)
    inner, skin = lower.pick(lower.deep), lower.pick(~lower.deep)
    lower = split(inner, lambda p: p[:, 1] - 2.44)[0] + split(skin, lambda p: p[:, 1] - 2.485)[0]
    t = painted(lower, silver(5.92, .95, 4.7, 5.92, 1.5, 9, True))
    t = wheel_hole(t, AXLES[1]) + wheels.moved((0, 0, AXLES[1] - AXLES[0])) + yellow_mirrors(arms)
    for s in (-1, 1):
        t = t + cylinder_in(AXLES[1], .465, .54, s * .82, s * 1.262, '#0b0c0d')
        disc = plate(arc(AXLES[1], .465, .54, -5, 185, 20))
        t = t + Tris([[(s * .82, b, a) for a, b in q] for q in disc], [[(s, 0, 0)] * 3] * len(disc), 'plain', '#0b0c0d')
    inside, seats = upstairs()
    t = t + upper() + inside
    t = t + grille(-5.9, -4.8, .6, 1.19, 1.264)
    skin = Skin(t)
    word, wide = name()
    h = .4
    for way, s in (('left', 1), ('right', -1)):
        t = t + skin.lay([[(-4.75 - s * (a - wide / 2) * h, 2.6 + b * h) for a, b in q] for q in word], way, 'gloss', WHITE, .005)
        bend_ = 2.3 if s > 0 else .6  # AT's tracks run forward from the name, then turn down between the windows
        line = lambda d: [(-3.55, 2.98 - d), (bend_, 2.98 - d)] + arc(bend_, 2.33, .65 - d, 90, 0, 10) + [(bend_ + .65 - d, 1.5), (bend_ + .65 - d, 1.3)] + arc(bend_, 1.3, .65 - d, 0, -35, 5)
        t = t + skin.lay(short(tracks(line, 4, .06, .011)), way, 'gloss', LINES, .005)
        for z, y in ((PANES[1] + .6, 3.9), (PANES[7] + .6, 3.9), (1.8 if s > 0 else 2.1, 2.3)):
            a, b = label(z, y)
            at = 1.262 if y < 3 else None
            t = t + skin.lay(a, way, 'gloss', '#e9dedd', .004, at) + skin.lay(b, way, 'gloss', '#b3342f', .006, at)
    return front_words(t, skin, word, wide, .64, 2.79, .26), downstairs(parts, longer) + seats


def short(tris):
    """long thin triangles cut across, so that they follow what they are laid on"""
    out = []
    for i in range(0, len(tris), 2):
        a, b, c = tris[i]
        d = tris[i + 1][2]
        n = max(1, int(math.hypot(a[0] - d[0], a[1] - d[1]) / .25))
        mix = lambda p, q, k: (p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n)
        for k in range(n):
            e, f, g, h = mix(a, d, k), mix(b, c, k), mix(b, c, k + 1), mix(a, d, k + 1)
            out += [[e, f, g], [e, g, h]]
    return out


def downstairs(parts, along=lambda z: z):
    """who may sit where on the lower deck, from the cushions of the download: [x, y of the feet, z, sitting, how often, facing, size]"""
    out = []
    for kind, _, q in parts:
        b0, b1 = q.p.reshape(-1, 3).min(0), q.p.reshape(-1, 3).max(0)
        if kind != 'Chair' or b1[1] - b0[1] > .3 or b1[0] - b0[0] > 1.5:
            continue
        x, z = (b0[0] + b1[0]) / 2, round(float(along((b0[2] + b1[2]) / 2)), 2)
        feet = round(float(b0[1]) - .36, 2)
        if b1[0] - b0[0] < .6:
            out.append([round(float(x), 2), round(feet, 2), z, 1, 1, 0, .97])  # the driver
        else:
            out += [[round(float(x + d), 2), feet, z, 1, .25, 0, .95] for d in (-.22, .22)]
    return out


if __name__ == '__main__':
    parts = download()
    one, two = single(parts), double(parts)
    write({'busnz': (one, downstairs(parts)), 'busnz_lo': (far(one, 4500), None), 'busnz2': two, 'busnz2_lo': (far(two[0], 6000), None)})
