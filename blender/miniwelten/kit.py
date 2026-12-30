"""Model-making kit: materials, solids, tiles that follow a sphere, placement on a planet, light and rendering.

A planet has radius 1. Parts are built flat (x right, y back, z up, base at z=0) and bent once to the curvature of the
planet, so one mesh serves every place on it."""
import math

import bpy
import numpy as np
from mathutils import Matrix
from mathutils.geometry import delaunay_2d_cdt
from mathutils import Vector
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box as sbox

TAU = 2 * math.pi


# ---------------------------------------------------------------- colour and materials
def lin(h):
    c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    return tuple(np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)) + (1.0,)


_mats = {}


def mat(color, kind="plain", rough=None, emit=0.0, **kw):
    """A material by colour and kind: plain (satin plastic), wood, brick, tiles, flock, stone, metal, glass, glow, water"""
    key = (color, kind, rough, emit, tuple(sorted(kw.items())))
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(f"{kind}-{color[1:]}-{len(_mats)}")
    m.use_nodes = True
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    b = N["Principled BSDF"]
    base = lin(color)
    b.inputs["Base Color"].default_value = base
    b.inputs["Roughness"].default_value = {"plain": .42, "wood": .5, "brick": .75, "tiles": .55, "flock": .95, "stone": .7,
                                           "metal": .3, "glass": .12, "glow": .5, "water": .08}[kind] if rough is None else rough
    b.inputs["Specular IOR Level"].default_value = .35

    def node(t, **p):
        n = N.new(t)
        for k, v in p.items():
            setattr(n, k, v)
        return n

    def shade(fac, dark, light):
        """mixes the base colour between a darker and a lighter value"""
        mix = node("ShaderNodeMix", data_type="RGBA")
        mix.inputs["A"].default_value = tuple(min(1, c * dark) for c in base[:3]) + (1,)
        mix.inputs["B"].default_value = tuple(min(1, c * light) for c in base[:3]) + (1,)
        L.new(fac, mix.inputs["Factor"])
        L.new(mix.outputs["Result"], b.inputs["Base Color"])
        return mix

    def bump(h, strength, dist=.004):
        n = node("ShaderNodeBump")
        n.inputs["Strength"].default_value = strength
        n.inputs["Distance"].default_value = dist
        L.new(h, n.inputs["Height"])
        L.new(n.outputs["Normal"], b.inputs["Normal"])

    if kind == "plain":
        b.inputs["Coat Weight"].default_value = .12
        b.inputs["Coat Roughness"].default_value = .25
        info = node("ShaderNodeObjectInfo")
        shade(info.outputs["Random"], .93, 1.05)
    elif kind == "metal":
        b.inputs["Metallic"].default_value = .65
    elif kind == "wood":
        co = node("ShaderNodeTexCoord")
        mp = node("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = kw.get("grain", (3, 26, 26))
        n1 = node("ShaderNodeTexNoise")
        n1.inputs["Scale"].default_value = 3.2
        n1.inputs["Detail"].default_value = 5
        n1.inputs["Distortion"].default_value = .8
        L.new(co.outputs["Object"], mp.inputs["Vector"])
        L.new(mp.outputs["Vector"], n1.inputs["Vector"])
        r = node("ShaderNodeMapRange")
        r.inputs["From Min"].default_value, r.inputs["From Max"].default_value = .3, .7
        L.new(n1.outputs["Fac"], r.inputs["Value"])
        shade(r.outputs["Result"], .72, 1.08)
        bump(n1.outputs["Fac"], .15)
    elif kind == "brick":
        # Bricks follow the two axis-aligned wall directions of a part: (x + y, z).
        co = node("ShaderNodeTexCoord")
        se = node("ShaderNodeSeparateXYZ")
        add = node("ShaderNodeMath", operation="ADD")
        cb = node("ShaderNodeCombineXYZ")
        L.new(co.outputs["Object"], se.inputs[0])
        L.new(se.outputs[0], add.inputs[0])
        L.new(se.outputs[1], add.inputs[1])
        L.new(add.outputs[0], cb.inputs[0])
        L.new(se.outputs[2], cb.inputs[1])
        br = node("ShaderNodeTexBrick")
        br.inputs["Scale"].default_value = kw.get("scale", 26)
        br.inputs["Mortar Size"].default_value = .022
        br.inputs["Brick Width"].default_value, br.inputs["Row Height"].default_value = .62, .27
        br.inputs["Color1"].default_value = tuple(c * .84 for c in base[:3]) + (1,)
        br.inputs["Color2"].default_value = tuple(min(1, c * 1.14) for c in base[:3]) + (1,)
        br.inputs["Mortar"].default_value = lin(kw.get("mortar", "#E9D9C8"))
        L.new(cb.outputs[0], br.inputs["Vector"])
        L.new(br.outputs["Color"], b.inputs["Base Color"])
        bump(br.outputs["Fac"], -.25)
    elif kind == "tiles":
        # Roof tiles: rows along the slope.
        co = node("ShaderNodeTexCoord")
        w = node("ShaderNodeTexWave", wave_type="BANDS", bands_direction="Z", wave_profile="SAW")
        w.inputs["Scale"].default_value = kw.get("scale", 16)
        L.new(co.outputs["Object"], w.inputs["Vector"])
        shade(w.outputs["Fac"], .74, 1.12)
        bump(w.outputs["Fac"], .5)
    elif kind == "flock":
        co = node("ShaderNodeTexCoord")
        n1 = node("ShaderNodeTexNoise")
        n1.inputs["Scale"].default_value = kw.get("scale", 60)
        n1.inputs["Detail"].default_value = 3
        L.new(co.outputs["Object"], n1.inputs["Vector"])
        r = node("ShaderNodeMapRange")
        r.inputs["From Min"].default_value, r.inputs["From Max"].default_value = .32, .68
        L.new(n1.outputs["Fac"], r.inputs["Value"])
        shade(r.outputs["Result"], .66, 1.28)
        bump(n1.outputs["Fac"], .8, .012)
        b.inputs["Sheen Weight"].default_value = .25
    elif kind == "stone":
        co = node("ShaderNodeTexCoord")
        n1 = node("ShaderNodeTexNoise")
        n1.inputs["Scale"].default_value = kw.get("scale", 34)
        n1.inputs["Detail"].default_value = 4
        L.new(co.outputs["Object"], n1.inputs["Vector"])
        shade(n1.outputs["Fac"], .84, 1.12)
        bump(n1.outputs["Fac"], .12)
    elif kind == "water":
        co = node("ShaderNodeTexCoord")
        n1 = node("ShaderNodeTexNoise")
        n1.inputs["Scale"].default_value = 9
        n1.inputs["Detail"].default_value = 2
        L.new(co.outputs["Object"], n1.inputs["Vector"])
        shade(n1.outputs["Fac"], .8, 1.25)
        bump(n1.outputs["Fac"], .35, .02)
        b.inputs["Specular IOR Level"].default_value = .6
    elif kind == "glass":
        b.inputs["Specular IOR Level"].default_value = .8
        b.inputs["Coat Weight"].default_value = .4
    if emit:
        b.inputs["Emission Color"].default_value = lin(kw.get("light", color))
        b.inputs["Emission Strength"].default_value = emit
    _mats[key] = m
    return m


# ---------------------------------------------------------------- solids
def rotm(x=0, y=0, z=0):
    return np.array((Matrix.Rotation(math.radians(z), 3, "Z") @ Matrix.Rotation(math.radians(y), 3, "Y") @ Matrix.Rotation(math.radians(x), 3, "X")))


class Part:
    """Collects solids of several materials and becomes one mesh."""

    def __init__(self):
        self.v, self.f, self.mi, self.mats, self.n = [], [], [], [], 0
        self.stack = [(np.eye(3), np.zeros(3))]

    # -- transforms
    class _At:
        def __init__(self, part, R, t):
            self.part, self.R, self.t = part, R, t

        def __enter__(self):
            R0, t0 = self.part.stack[-1]
            self.part.stack.append((R0 @ self.R, R0 @ self.t + t0))
            return self.part

        def __exit__(self, *_):
            self.part.stack.pop()

    def at(self, x=0, y=0, z=0, rz=0, rx=0, ry=0, s=1.0, mirror=False):
        R = rotm(rx, ry, rz) * s
        if mirror:
            R = R @ np.diag([-1.0, 1, 1])
        return Part._At(self, R, np.array([x, y, z], float))

    def add(self, v, f, m):
        R, t = self.stack[-1]
        v = np.asarray(v, float) @ R.T + t
        if m not in self.mats:
            self.mats.append(m)
        i = self.mats.index(m)
        self.v.append(v)
        self.f += [tuple(k + self.n for k in q) for q in f]
        self.mi += [i] * len(f)
        self.n += len(v)
        return self

    # -- shapes
    def box(self, w, d, h, m, x=0, y=0, z=0, b=.004, rz=0, div=0):
        """w along x, d along y, h up; (x, y, z) is the middle of the base. div: cuts along x so it can be bent."""
        c = np.array([x, y, z + h / 2])
        H = np.array([w, d, h]) / 2
        b = min(b, H.min() * .6)
        R = rotm(z=rz)
        if div:
            xs = np.linspace(-H[0], H[0], div + 1)
            prof = [(-H[1], -H[2]), (H[1], -H[2]), (H[1], H[2] - b), (H[1] - b, H[2]), (-H[1] + b, H[2]), (-H[1], H[2] - b)]
            v = [(X, p[0], p[1]) for X in xs for p in prof]
            n = len(prof)
            f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(div) for j in range(n)]
            f += [tuple(range(n))[::-1], tuple(div * n + k for k in range(n))]
            return self.add(np.array(v) @ R.T + c, f, m)
        v, f = [], []
        idx = {}
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    s = np.array([sx, sy, sz])
                    for a in range(3):
                        p = s * (H - b)
                        p[a] = s[a] * H[a]
                        idx[(sx, sy, sz, a)] = len(v)
                        v.append(p)
        S = (-1, 1)
        for s in S:
            f.append([idx[(s, a, q, 0)] for a, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
            f.append([idx[(a, s, q, 1)] for a, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
            f.append([idx[(a, q, s, 2)] for a, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        for a in S:
            for q in S:
                f.append([idx[(a, q, -1, 0)], idx[(a, q, 1, 0)], idx[(a, q, 1, 1)], idx[(a, q, -1, 1)]])
                f.append([idx[(a, -1, q, 0)], idx[(a, 1, q, 0)], idx[(a, 1, q, 2)], idx[(a, -1, q, 2)]])
                f.append([idx[(-1, a, q, 1)], idx[(1, a, q, 1)], idx[(1, a, q, 2)], idx[(-1, a, q, 2)]])
        for sx in S:
            for sy in S:
                for sz in S:
                    f.append([idx[(sx, sy, sz, a)] for a in range(3)])
        v = np.array(v)
        out = []
        for q in f:
            P = v[q]
            n = np.cross(P[1] - P[0], P[2] - P[0])
            out.append(tuple(q) if n @ P.mean(0) > 0 else tuple(q[::-1]))
        return self.add(v @ R.T + c, out, m)

    def lathe(self, prof, m, n=20, x=0, y=0, z=0, arc=360):
        """prof: (radius, height) from the bottom up"""
        full = arc >= 360
        a = np.radians(np.linspace(0, arc, n, endpoint=not full))
        v = np.array([(r * math.cos(t) + x, r * math.sin(t) + y, h + z) for r, h in prof for t in a])
        k = len(a)
        f = []
        for i in range(len(prof) - 1):
            for j in range(k if full else k - 1):
                f.append((i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j))
        if full:
            if prof[0][0] > 1e-6:
                f.append(tuple(range(k))[::-1])
            if prof[-1][0] > 1e-6:
                f.append(tuple((len(prof) - 1) * k + j for j in range(k)))
        return self.add(v, f, m)

    def cyl(self, r, h, m, x=0, y=0, z=0, n=20, r2=None, b=.003):
        r2 = r if r2 is None else r2
        b = min(b, r2 * .4, h * .3)
        return self.lathe([(r, 0), (r2, h - b), (r2 - b, h)] if b > 0 else [(r, 0), (r2, h)], m, n, x, y, z)

    def ball(self, r, m, x=0, y=0, z=0, n=16, sz=1.0, k=None):
        k = k or max(6, n // 2)
        return self.lathe([(max(1e-7, r * math.sin(math.pi * i / k)), -r * sz * math.cos(math.pi * i / k)) for i in range(k + 1)], m, n, x, y, z)

    def tube(self, pts, r, m, n=8, closed=False, r2=None):
        P = np.array(pts, float)
        T = np.gradient(P, axis=0) if not closed else np.roll(P, -1, 0) - np.roll(P, 1, 0)
        T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
        up = np.array([0, 0, 1.0]) if abs(T[0][2]) < .9 else np.array([1.0, 0, 0])
        v, k = [], len(P)
        U = np.cross(T[0], up)
        U /= np.linalg.norm(U)
        for i in range(k):
            U = U - T[i] * (U @ T[i])
            U /= max(np.linalg.norm(U), 1e-9)
            W = np.cross(T[i], U)
            rr = r if r2 is None else r + (r2 - r) * i / (k - 1)
            for j in range(n):
                a = TAU * j / n
                v.append(P[i] + rr * (math.cos(a) * U + math.sin(a) * W))
        f = [(i * n + j, i * n + (j + 1) % n, ((i + 1) % k) * n + (j + 1) % n, ((i + 1) % k) * n + j) for i in range(k if closed else k - 1) for j in range(n)]
        if not closed:
            f += [tuple(range(n))[::-1], tuple((k - 1) * n + j for j in range(n))]
        return self.add(v, f, m)

    def rod(self, p, q, w, m, d=None):
        """square bar between two points"""
        p, q = np.array(p, float), np.array(q, float)
        t = q - p
        L = np.linalg.norm(t)
        t /= L
        up = np.array([0, 0, 1.0]) if abs(t[2]) < .95 else np.array([0, 1.0, 0])
        s = np.cross(t, up)
        s /= np.linalg.norm(s)
        u = np.cross(s, t)
        d = w if d is None else d
        v = [e + s * a * w / 2 + u * c * d / 2 for e in (p, q) for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        return self.add(v, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], m)

    def truss(self, p, q, s, k, w, m, up=(0, 0, 1)):
        """lattice girder: four chords and diagonals, k fields"""
        p, q = np.array(p, float), np.array(q, float)
        t = (q - p) / np.linalg.norm(q - p)
        up = np.array(up, float)
        a = np.cross(t, up)
        a /= np.linalg.norm(a)
        c = np.cross(a, t)
        cs = [a * s / 2 * i + c * s / 2 * j for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for o in cs:
            self.rod(p + o, q + o, w, m)
        for i in range(k):
            A, B = p + (q - p) * i / k, p + (q - p) * (i + 1) / k
            for j in range(4):
                o1, o2 = cs[j], cs[(j + 1) % 4]
                self.rod(A + (o1 if i % 2 else o2), B + (o2 if i % 2 else o1), w * .7, m)
                self.rod(B + o1, B + o2, w * .7, m)
        return self

    def prism(self, poly, d, m, x=0, y=0, z=0, rz=0):
        """polygon in the x-z plane, pushed along y by d (centred)"""
        P = np.array(poly, float)
        k = len(P)
        v = np.array([(a, -d / 2, c) for a, c in P] + [(a, d / 2, c) for a, c in P]) @ rotm(z=rz).T + (x, y, z)
        f = [tuple(range(k)), tuple(range(k, 2 * k))[::-1]] + [(i, i + k, (i + 1) % k + k, (i + 1) % k) for i in range(k)]
        return self.add(v, f, m)

    def slab(self, poly, h, m, z=0, b=.004, s=.06, x=0, y=0, base=-.02):
        """flat shape (shapely polygon) with a chamfered rim, meshed finely enough to be bent"""
        for p in polys(poly):
            v, f = slab_mesh(p, h, b, s, base)
            self.add(v + np.array([x, y, z]), f, m)
        return self

    def mesh(self, name="part", bend=0.0, sharp=40):
        """bend: radius of the planet the part stands on; 0 keeps it flat"""
        v = np.concatenate(self.v)
        if bend:
            v = bend_points(v, bend)
        me = bpy.data.meshes.new(name)
        me.from_pydata(v.tolist(), [], self.f)
        for m in self.mats:
            me.materials.append(m)
        me.polygons.foreach_set("material_index", self.mi)
        me.polygons.foreach_set("use_smooth", [True] * len(self.f))
        me.set_sharp_from_angle(angle=math.radians(sharp))
        me.validate()
        return me


def bend_points(v, R):
    """flat (x, y, height) to a sphere of radius R whose top is the origin"""
    r = np.hypot(v[:, 0], v[:, 1])
    a = r / R
    k = np.where(r > 1e-9, np.sin(a) / np.maximum(r, 1e-9), 1 / R)
    H = R + v[:, 2]
    return np.stack([v[:, 0] * k * H, v[:, 1] * k * H, np.cos(a) * H - R], -1)


def polys(p):
    if p.is_empty:
        return []
    if isinstance(p, Polygon):
        return [p]
    return [q for q in getattr(p, "geoms", []) if isinstance(q, Polygon) and q.area > 1e-5]


def slab_mesh(poly, h, b, s, base):
    poly = poly.simplify(.0015)
    if poly.exterior.is_ccw is False:
        poly = Polygon(poly.exterior.coords[::-1], [r.coords for r in poly.interiors])

    def dense(ring):
        c = np.array(ring.coords)[:-1]
        out = []
        for i in range(len(c)):
            a, e = c[i], c[(i + 1) % len(c)]
            k = max(1, int(np.ceil(np.linalg.norm(e - a) / s)))
            out += [a + (e - a) * j / k for j in range(k)]
        return np.array(out)

    rings = [dense(poly.exterior)] + [dense(r) for r in poly.interiors]
    V, F = [], []
    n = 0
    tops = []
    for q in rings:
        k = len(q)
        e = np.roll(q, -1, 0) - np.roll(q, 1, 0)
        nrm = np.stack([-e[:, 1], e[:, 0]], -1)
        nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-9)
        inner = q + nrm * b
        V += [np.column_stack([q, np.full(k, base)]), np.column_stack([q, np.full(k, h - b)]), np.column_stack([inner, np.full(k, h)])]
        for lv in (0, 1):
            F += [(n + lv * k + j, n + lv * k + (j + 1) % k, n + (lv + 1) * k + (j + 1) % k, n + (lv + 1) * k + j) for j in range(k)]
        tops.append((inner, n + 2 * k))
        n += 3 * k
    # interior points on a grid keep long faces from cutting through the planet
    x0, y0, x1, y1 = poly.bounds
    ins = poly.buffer(-(b + s * .45))
    pts = [t for t, _ in tops]
    ids = [np.arange(len(t)) + o for t, o in tops]
    G = []
    if not ins.is_empty:
        for gx in np.arange(x0 + s / 2, x1, s):
            for gy in np.arange(y0 + s / 2, y1, s):
                if ins.contains(Point(gx, gy)):
                    G.append((gx, gy))
    P = np.concatenate(pts + ([np.array(G)] if G else []))
    I = np.concatenate(ids + ([np.arange(len(G)) + n] if G else []))
    if G:
        V.append(np.column_stack([np.array(G), np.full(len(G), h)]))
    edges, o = [], 0
    for t in pts:
        edges += [(o + j, o + (j + 1) % len(t)) for j in range(len(t))]
        o += len(t)
    vo, _, fo, orig, _, _ = delaunay_2d_cdt([Vector(p) for p in P], edges, [], 1, 1e-6)
    keep = poly.buffer(1e-4)
    ex = {}
    for i, og in enumerate(orig):
        if og:
            ex[i] = int(I[og[0]])
        else:
            ex[i] = sum(len(a) for a in V)
            V.append(np.array([[vo[i].x, vo[i].y, h]]))
    for t in fo:
        c = sum((vo[i] for i in t), Vector((0, 0))) / len(t)
        if keep.contains(Point(c.x, c.y)):
            F.append(tuple(ex[i] for i in t))
    return np.concatenate(V), F


def rounded(w, h, r, x=0, y=0):
    return sbox(x - w / 2 + r, y - h / 2 + r, x + w / 2 - r, y + h / 2 - r).buffer(r, quad_segs=6)


def disc(r, x=0, y=0, sx=1.0):
    p = Point(0, 0).buffer(r, quad_segs=14)
    return Polygon([(a * sx + x, c + y) for a, c in p.exterior.coords])


def band(pts, w):
    return LineString(pts).buffer(w / 2, cap_style="flat", join_style="round", quad_segs=8)


# ---------------------------------------------------------------- planet
def direction(lat, lon):
    """lon 0 looks at the camera (-y), lon 90 is to the right (+x)"""
    a, o = math.radians(lat), math.radians(lon)
    return np.array([math.cos(a) * math.sin(o), -math.cos(a) * math.cos(o), math.sin(a)])


def frame(d, heading=0.0):
    """columns: right, forward, up. heading 0: the back of a part (+y) looks to the north pole"""
    u = np.array(d, float) / np.linalg.norm(d)
    n = np.array([0, 0, 1.0]) - u * u[2]
    if np.linalg.norm(n) < 1e-6:
        n = np.array([0, 1.0, 0])
    n /= np.linalg.norm(n)
    r = np.cross(n, u)
    a = math.radians(heading)
    return np.column_stack([r * math.cos(a) + n * math.sin(a), n * math.cos(a) - r * math.sin(a), u])


class Planet:
    """Places parts on a sphere and keeps track of what is taken."""

    def __init__(self, name, center=(0, 0, 0), turn=0.0, scale=1.0, loop=None, seed=1):
        self.name, self.C, self.scale = name, np.array(center, float), scale
        self.W = rotm(z=turn)
        self.loop = loop  # Loop: the railway around the planet
        self.taken = []
        self.rng = np.random.default_rng(seed)
        self.objects = []
        self.places = {}

    def world(self, p):
        return self.C + self.scale * (self.W @ np.asarray(p, float))

    def put(self, me, lat, lon, heading=0, s=1.0, h=0.0, r=None):
        """me: mesh whose base stands at the origin; r: radius (in planet units) it takes on the ground"""
        d = direction(lat, lon)
        if r is not None:
            self.taken.append((d, r))
        return self.put_dir(me, d, heading, s, h)

    def put_dir(self, me, d, heading=0, s=1.0, h=0.0):
        F = frame(d, heading)
        return self.put_frame(me, F, np.asarray(d) * (1 + h), s)

    def put_frame(self, me, F, p, s=1.0):
        o = bpy.data.objects.new(f"{self.name}-{me.name}", me)
        R = self.W @ F * (s * self.scale)
        t = self.world(p)
        M = Matrix([[*R[i], t[i]] for i in range(3)] + [[0, 0, 0, 1]])
        o.matrix_world = M
        bpy.context.scene.collection.objects.link(o)
        self.objects.append(o)
        return o

    def free(self, lat, lon, r, rail=True):
        d = direction(lat, lon)
        if rail and self.loop and self.loop.near(d, r):
            return False
        return all(np.arccos(np.clip(d @ q, -1, 1)) > r + e for q, e in self.taken)

    def tile(self, poly, h, m, lat, lon, heading=0, b=.006, s=.09, cut=True, base=-.03):
        """raised piece of ground; poly in the plane that touches the planet at lat/lon. The railway is cut out."""
        F = frame(direction(lat, lon), heading)
        if cut and self.loop:
            poly = poly.difference(self.loop.corridor(F))
            poly = poly.buffer(-.012).buffer(.012, quad_segs=5)
        p = Part()
        p.slab(poly, h, m, b=b, s=s, base=base)
        if not p.v:
            return None
        return self.put_frame(p.mesh("tile", bend=1.0), F, F[:, 2])

    def scatter(self, meshes, count, r, lat=(-80, 80), tries=40, scale=(.85, 1.15), h=.012, test=None):
        got = 0
        for _ in range(count * tries):
            if got >= count:
                break
            z = self.rng.uniform(math.sin(math.radians(lat[0])), math.sin(math.radians(lat[1])))
            la, lo = math.degrees(math.asin(z)), self.rng.uniform(-180, 180)
            if (test and not test(la, lo)) or not self.free(la, lo, r):
                continue
            self.put(meshes[self.rng.integers(len(meshes))], la, lo, self.rng.uniform(0, 360), self.rng.uniform(*scale), h, r)
            got += 1
        return got


def to_local(F, d):
    """direction to the flat coordinates of a tile (azimuthal equidistant), with its distance from the tile"""
    q = np.asarray(d) @ F
    a = np.arccos(np.clip(q[..., 2], -1, 1))
    k = np.where(np.sin(a) > 1e-7, a / np.maximum(np.sin(a), 1e-7), 1.0)
    return np.stack([q[..., 0] * k, q[..., 1] * k], -1), a


class Loop:
    """Great circle of the railway. tilt: how far it passes in front of the pole (degrees)."""

    def __init__(self, tilt=24, width=.19, roll=0):
        t = math.radians(tilt)
        R = rotm(y=roll)
        self.X = R @ np.array([1.0, 0, 0])
        self.U = R @ np.array([0, -math.sin(t), math.cos(t)])
        self.N = np.cross(self.X, self.U)
        self.width = width

    def dir(self, phi):
        """phi in degrees: 0 right, 90 top, 180 left"""
        a = np.radians(phi)
        return np.cos(a)[..., None] * self.X + np.sin(a)[..., None] * self.U if np.ndim(phi) else math.cos(a) * self.X + math.sin(a) * self.U

    def near(self, d, r):
        return abs(math.asin(np.clip(d @ self.N, -1, 1))) < self.width / 2 + r

    def corridor(self, F):
        q, a = to_local(F, self.dir(np.linspace(0, 360, 361)))
        runs, run = [], []
        for p, e in zip(q, a):
            if e < math.radians(125):
                run.append(p)
            elif run:
                runs.append(run)
                run = []
        if run:
            if runs and a[0] < math.radians(125):
                runs[0] = run + runs[0]
            else:
                runs.append(run)
        out = Polygon()
        for r in runs:
            if len(r) > 1:
                out = out.union(LineString(r).buffer(self.width / 2, cap_style="flat"))
        return out


# ---------------------------------------------------------------- scene
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()


def obj(me, M=None, name=None):
    o = bpy.data.objects.new(name or me.name, me)
    if M is not None:
        o.matrix_world = M
    bpy.context.scene.collection.objects.link(o)
    return o


def look(cam, pos, target, roll=0.0):
    pos, target = np.array(pos, float), np.array(target, float)
    f = target - pos
    f /= np.linalg.norm(f)
    r = np.cross(f, (0, 0, 1.0))
    r /= np.linalg.norm(r)
    u = np.cross(r, f)
    a = math.radians(roll)
    r, u = r * math.cos(a) + u * math.sin(a), u * math.cos(a) - r * math.sin(a)
    cam.matrix_world = Matrix([[r[i], u[i], -f[i], pos[i]] for i in range(3)] + [[0, 0, 0, 1]])


def camera(lens=50, sensor=36):
    c = bpy.data.cameras.new("cam")
    c.lens, c.sensor_width, c.clip_start, c.clip_end = lens, sensor, .01, 200
    o = bpy.data.objects.new("cam", c)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.scene.camera = o
    return o


class Studio:
    """Key, fill and rim light that keep their place relative to the camera."""

    def __init__(self, key=4.3, fill=.62, rim=2.4, warm="#FFF1DC", sky="#E9EEFF", ground="#B9A9C9"):
        def sun(name, e, col, angle):
            l = bpy.data.lights.new(name, "SUN")
            l.energy, l.color, l.angle = e, lin(col)[:3], math.radians(angle)
            o = bpy.data.objects.new(name, l)
            bpy.context.scene.collection.objects.link(o)
            return o

        self.key, self.rim = sun("key", key, warm, 9), sun("rim", rim, "#FFE3F4", 14)
        w = bpy.data.worlds.new("sky")
        w.use_nodes = True
        N, L = w.node_tree.nodes, w.node_tree.links
        bg = N["Background"]
        co, se, ra, mx = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeSeparateXYZ"), N.new("ShaderNodeMapRange"), N.new("ShaderNodeMix")
        mx.data_type = "RGBA"
        ra.inputs["From Min"].default_value, ra.inputs["From Max"].default_value = -1, 1
        mx.inputs["A"].default_value, mx.inputs["B"].default_value = lin(ground), lin(sky)
        L.new(co.outputs["Generated"], se.inputs[0])
        L.new(se.outputs[2], ra.inputs["Value"])
        L.new(ra.outputs["Result"], mx.inputs["Factor"])
        L.new(mx.outputs["Result"], bg.inputs["Color"])
        bg.inputs["Strength"].default_value = fill
        bpy.context.scene.world = w
        self.aim(0)

    def aim(self, yaw):
        """yaw: how far the camera has gone round (degrees)"""
        R = rotm(z=yaw)
        for o, d in ((self.key, (-.62, -.72, .95)), (self.rim, (.85, .75, .35))):
            look_from = R @ np.array(d)
            look(o, look_from * 20, (0, 0, 0))


def setup(w, h, samples, view="Khronos PBR Neutral", exposure=0.0, seed=7, threads=4):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100
    s.render.film_transparent = True
    s.render.use_persistent_data = True
    s.render.threads_mode, s.render.threads = "FIXED", threads
    c = s.cycles
    c.device, c.samples, c.seed = "CPU", samples, seed
    c.use_adaptive_sampling, c.adaptive_threshold, c.adaptive_min_samples = True, .03, max(8, samples // 3)
    c.use_denoising, c.denoiser = True, "OPENIMAGEDENOISE"
    c.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces = 5, 3, 2, 2
    c.sample_clamp_indirect = 3
    c.caustics_reflective = c.caustics_refractive = False
    s.view_settings.view_transform = view
    s.view_settings.exposure = exposure
    s.render.image_settings.file_format, s.render.image_settings.color_mode = "PNG", "RGBA"
    s.render.image_settings.compression = 20
    return s


def render(path):
    bpy.context.scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
