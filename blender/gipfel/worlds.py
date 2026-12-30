"""Four places on the mountain, each as a piece of its own: path, via ferrata, bridge, weather station."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mathutils import Matrix, Vector
from scipy.ndimage import gaussian_filter
from shapely.geometry import Polygon

import terrain as t
from lib import Mesh, R, S, T, inset, lin, mix, place, point, spline, tessellate
from props import *  # noqa: F403

STEP, GRID = 0.14, 0.035


class Land:
    """layered piece of land; `height` maps X, Y to a height field, the outline is free"""

    def __init__(self, height, size=(3.2, 2.4), paint=None, step=STEP):
        self.x = np.arange(-size[0], size[0] + GRID, GRID)
        self.y = np.arange(-size[1], size[1] + GRID, GRID)
        X, Y = np.meshgrid(self.x, self.y)
        self.H = height(X, Y)
        self.step = step
        self.paint = paint or (lambda z: t.layer_paint(z + 0.4))

    def top(self, x, y):
        i = (y - self.y[0]) / GRID
        j = (x - self.x[0]) / GRID
        h = t.map_coordinates(self.H, [[i], [j]], order=1, mode="nearest")[0]
        return math.floor(h / self.step) * self.step

    def mesh(self, small=0.02):
        from contourpy import FillType, contour_generator
        from shapely.ops import unary_union

        m = Mesh()
        gen = contour_generator(x=self.x, y=self.y, z=self.H, fill_type=FillType.OuterOffset)
        for k in range(int(self.H.max() / self.step)):
            z0, z1 = k * self.step, (k + 1) * self.step
            pts, offs = gen.filled(z1, 1e6)
            shape = unary_union([Polygon(p[o[0] : o[1]], [p[a:b] for a, b in zip(o[1:], o[2:])]).buffer(0) for p, o in zip(pts, offs)])
            shape = shape.buffer(0.03).buffer(-0.045).buffer(0.015).simplify(0.005)
            top, edge = self.paint(z0 + self.step / 2)
            for part in [shape] if shape.geom_type == "Polygon" else list(getattr(shape, "geoms", [])):
                if part.geom_type != "Polygon" or part.area < small:
                    continue
                part = Polygon(part.exterior, [h for h in part.interiors if Polygon(h).area > 0.02])
                tops = []
                for p in t.rings(part, 0.045):
                    n = len(p)
                    q = inset(p, 0.013)
                    v = np.vstack([np.c_[p, np.full(n, z0)], np.c_[p, np.full(n, z1 - 0.013)], np.c_[q, np.full(n, z1)]])
                    m.paint(edge, "layer").add(v, [[r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i] for r in range(2) for i in range(n)], soft=False)
                    tops.append(q)
                a = np.vstack(tops)
                m.paint(top, "layer").add(np.c_[a, np.full(len(a), z1)], tessellate([[tuple(u) for u in s] for s in tops]), soft=False)
        return m


def island(X, Y, rx, ry, seed, edge=0.16):
    """0 at the rim, 1 inside: a soft, irregular outline"""
    q = np.sqrt((X / rx) ** 2 + (Y / ry) ** 2) + 0.09 * t.noise2(X.shape, 1.0, seed) + 0.035 * t.noise2(X.shape, 0.35, seed + 1)
    return np.clip((1 - q) / edge, 0, 1), q


def rough(X, seed, a=1.0):
    r1 = 1 - np.abs(t.noise2(X.shape, 0.9, seed)) * 2
    r2 = 1 - np.abs(t.noise2(X.shape, 0.4, seed + 1)) * 2
    return a * (0.28 * (r1 - 0.45) + 0.13 * (r2 - 0.45) + 0.03 * t.noise2(X.shape, 0.16, seed + 2))


def flatten(H, X, Y, pts, w0, w1):
    """level strip along a line"""
    d2 = np.full(X.shape, 1e9)
    z = np.zeros(X.shape)
    for p in pts:
        d = (X - p[0]) ** 2 + (Y - p[1]) ** 2
        m = d < d2
        d2[m], z[m] = d[m], p[2]
    k = np.clip((np.sqrt(d2) - w0) / (w1 - w0), 0, 1)
    k = k * k * (3 - 2 * k)
    return z * (1 - k) + H * k, np.sqrt(d2)


def slabs(m, pts, w=0.34, every=0.17, col=None, thick=0.03, lift=0.0, seed=1):
    """paved path: slabs in two rows across the line"""
    r = np.random.default_rng(seed)
    P = np.asarray(pts, float)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[:, :2], axis=0), axis=1))]
    n = int(L[-1] / every)
    for i in range(n):
        u = (i + 0.5) * every
        q = np.array([np.interp(u, L, P[:, k]) for k in range(3)])
        q2 = np.array([np.interp(min(L[-1], u + 0.03), L, P[:, k]) for k in range(3)])
        q1 = np.array([np.interp(max(0, u - 0.03), L, P[:, k]) for k in range(3)])
        a = math.degrees(math.atan2(q2[1] - q1[1], q2[0] - q1[0]))
        cut = r.uniform(0.35, 0.65)
        o = 0
        for part in (cut, 1 - cut):
            c = col or mix("#dbe5ee", "#a9bccb", r.random())
            m.paint(c, "matt" if not col else "path").box(every - 0.014, w * part - 0.012, thick + r.uniform(0, 0.006), T((*q[:2], q[2] + lift)) @ R("Z", a) @ T((0, (o + part / 2 - 0.5) * w, 0)), 0.008)
            o += part


def marker(m, at, h=0.42):
    """way mark: post with a pink and a white band"""
    m.paint(PINE, "wood").cyl(0.026, h, at, 10, 0.004)
    m.paint(PINK, "path").cyl(0.028, 0.07, at @ T((0, 0, h - 0.1)), 12, 0.002)
    m.paint(SNOW, "lack").cyl(0.028, 0.035, at @ T((0, 0, h - 0.14)), 12, 0.002)


def wood_group(land, spots, seed=1, snow=None, lo=0.4, hi=0.8, name="t"):
    r = np.random.default_rng(seed)
    for i, (x, y) in enumerate(spots):
        s = r.uniform(lo, hi)
        z = land.top(x, y)
        place(tree(int(r.integers(5)), (z > snow) if snow is not None else False), f"{name}{i}", T((x, y, z - 0.01)) @ R("Z", r.uniform(0, 360)) @ S(s, s, s * 1.1))


# ------------------------------------------------------------------ 1
def path():
    """a paved path with railing, steps and way marks up to a terrace with a hut"""
    line = spline([(-2.35, -1.05, 0.3), (-1.5, -1.2, 0.36), (-0.6, -1.0, 0.56), (0.35, -0.95, 0.86), (1.25, -0.9, 1.12), (1.75, -0.45, 1.34), (1.35, 0.0, 1.62), (0.5, 0.1, 1.9), (-0.3, 0.15, 2.18), (-0.85, 0.35, 2.4)], 12)
    P = np.array(line)

    def height(X, Y):
        m, q = island(X, Y, 2.75, 1.85, 4)
        H = 0.5 + 0.92 * (Y + 1.3) + 0.12 * X * 0 + 1.05 * np.exp(-(((X + 0.7) / 1.35) ** 2 + ((Y - 0.85) / 0.8) ** 2))
        H = H + rough(X, 11, 0.9) * np.clip(H, 0.3, 1.6)
        H, d = flatten(H, X, Y, P, 0.2, 0.5)
        q2 = np.sqrt(((X + 1.0) / 0.85) ** 2 + ((Y - 0.55) / 0.5) ** 2)
        k = np.clip((q2 - 0.8) / 0.4, 0, 1)
        H = 2.42 * (1 - k) + H * k
        return np.where(m > 0, np.maximum(0.2, H) * (0.35 + 0.65 * np.sqrt(m)), -1)

    land = Land(height)
    m = Mesh()
    line = [(p[0], p[1], p[2] - 0.0) for p in P]
    flat = [(x, y, land.top(x, y)) for x, y, _ in line]
    # paved stretches and steps in between
    i0 = 0
    zs = np.array([p[2] for p in flat])
    smooth = np.maximum.accumulate(np.array([max(zs[max(0, i - 3) : i + 4]) for i in range(len(zs))]))
    pts = np.c_[P[:, :2], smooth]
    pts[:, 2] = gaussian(pts[:, 2], 3.0) + 0.012
    slabs(m, pts, 0.36, 0.15)
    # kerb in pink along both sides, railing on the valley side
    N = normals(pts)
    for s in (-1, 1):
        m.paint(PINK, "path").tube([(p[0] + n[0] * 0.2 * s, p[1] + n[1] * 0.2 * s, p[2] + 0.02) for p, n in zip(pts, N)], 0.022, 6)
    out = [(p[0] + n[0] * -0.25, p[1] + n[1] * -0.25, p[2] - 0.02) for p, n in zip(pts[4:-14], N[4:-14])]
    rail(m, out, 0.3, 0.3, PINE, PINK, 0.011)
    for i in (6, 34, 58, 84):
        p, n = pts[i], N[i]
        x, y = p[0] + n[0] * 0.33, p[1] + n[1] * 0.33
        marker(m, T((x, y, land.top(x, y))))
    # terrace with hut, table and bench
    zt = land.top(-1.3, 0.75)
    hut(m, T((-1.45, 0.82, zt)) @ R("Z", 10), 0.9, 0.66, 0.4, stone=True)
    signpost(m, T((-0.42, 0.52, land.top(-0.42, 0.52))) @ R("Z", 20), 0.86)
    bench(m, T((-0.75, 0.86, land.top(-0.75, 0.86))) @ R("Z", -12), 0.44)
    # people: one leads with a plan, two follow, one on the steps higher up
    def walker(i, back=False, **k):
        p = pts[i]
        d = pts[min(len(pts) - 1, i + 2)] - pts[max(0, i - 2)]
        a = math.degrees(math.atan2(d[1], d[0])) + 90 + (180 if back else 0)
        figure(m, T((p[0], p[1], p[2] + 0.03)) @ R("Z", a), **k)
    walker(40, coat=AMBER, legs=NAVY, skin=0, hat="brim", hatcol="#8a5a33", hands=((0.12, -0.24, 0.62), (-0.12, -0.24, 0.62)), feet=WALK, look=(20, 12), pack=SNOW)
    p = pts[40]
    m.paint("#f7fbff", "matt").box(0.13, 0.004, 0.09, T((p[0], p[1], p[2] + 0.3)) @ R("Z", math.degrees(math.atan2(*(pts[42] - pts[38])[[1, 0]])) + 90) @ T((0, -0.115, 0)) @ R("X", -35))
    walker(32, coat=SKY, legs=SLATE, skin=2, hat="beanie", hatcol=SNOW, feet=WALK2, pack=FIR, look=(-25, 0))
    walker(24, coat="#e9f0f7", legs="#7a5a40", skin=3, hat="bob", hair="#5a2f1a", feet=WALK, pack=AMBER, look=(0, -8))
    walker(88, coat=FIR, legs=NAVY, skin=4, hat="beanie", hatcol=AMBER, feet=WALK2, pack=SKY, hands=((0.17, -0.2, 0.44), (-0.17, -0.12, 0.44)), pole=(0, 1))
    m.put("weg")
    land.mesh().put("land")
    r = np.random.default_rng(8)
    spots = []
    for _ in range(3000):
        x, y = r.uniform(-2.6, 2.6), r.uniform(-1.7, 1.7)
        if land.top(x, y) < 0.3 or np.min(np.hypot(P[:, 0] - x, P[:, 1] - y)) < 0.42 or np.hypot(x + 1.0, y - 0.6) < 0.95:
            continue
        if any((x - a) ** 2 + (y - b) ** 2 < 0.12 for a, b in spots) or (y < -1.15 and r.random() < 0.7):
            continue
        spots.append((x, y))
        if len(spots) > 24:
            break
    wood_group(land, spots, 3)
    g = Mesh()
    for i in range(26):
        x, y = r.uniform(-2.4, 2.4), r.uniform(-1.6, 1.2)
        if land.top(x, y) > 0.2 and np.min(np.hypot(P[:, 0] - x, P[:, 1] - y)) > 0.33:
            bush(g, T((x, y, land.top(x, y))), 0.06, seed=i)
    g.put("busch")
    point("fenster", (-1.55, 0.36, zt + 0.42), 0.8)


def gaussian(a, s):
    from scipy.ndimage import gaussian_filter1d

    return gaussian_filter1d(a, s, mode="nearest")


def normals(P):
    d = np.gradient(P[:, :2], axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
    return np.c_[-d[:, 1], d[:, 0]]


# ------------------------------------------------------------------ 2
def wall():
    """rope party on a via ferrata: rungs, a steel rope with short sections, a platform to look again"""
    def height(X, Y):
        m, q = island(X, Y, 2.35, 1.6, 21, 0.12)
        H = 0.42 + 0.35 * np.clip(Y + 1.2, 0, 1) + 3.35 / (1 + np.exp(-(Y + 0.05 + 0.22 * X * 0.4 + 0.2 * np.sin(X * 2.2)) / 0.13)) * (1 - 0.25 * np.clip(-X - 0.2, 0, 2)) * (1 - 0.2 * np.clip(X - 0.9, 0, 2))
        H = H + rough(X, 31, 1.15) * np.clip(H, 0.2, 2.0)
        # two ledges
        for cx, cy, z, r0 in ((-1.0, -0.42, 1.4, 0.42), (0.25, -0.34, 2.24, 0.4), (1.02, -0.05, 3.08, 0.42)):
            q2 = np.sqrt(((X - cx) / 1.35) ** 2 + (Y - cy) ** 2)
            k = np.clip((q2 - r0) / 0.12, 0, 1)
            H = z * (1 - k) + H * k
        return np.where(m > 0, np.maximum(0.15, H) * (0.4 + 0.6 * np.sqrt(m)), -1)

    land = Land(height, paint=lambda z: t.layer_paint(z * 1.02 + 2.25))
    land.mesh().put("land")
    m = Mesh()
    way = [(-1.75, -0.98), (-1.32, -0.62), (-0.85, -0.5), (-0.38, -0.42), (0.0, -0.45), (0.5, -0.4), (0.86, -0.22), (1.12, -0.18)]
    anchors = [Vector((x, y, land.top(x, y))) for x, y in way]
    # ladders between the ledges, in pink; steel rope with pins
    def climb(a, b, w=0.2):
        a, b = Vector(a), Vector(b)
        d = b - a
        n = max(3, int(d.length / 0.11))
        x = Vector((1, 0, 0)) if abs(d.x) < abs(d.z) else Vector((0, 0, 1)).cross(d).normalized()
        for s in (-1, 1):
            m.paint(STEEL, "metal").limb(a + x * s * w * 0.42, b + x * s * w * 0.42, 0.011, segs=8)
        for i in range(n):
            p = a + d * (i + 0.6) / n
            m.paint(PINK, "path").limb(p - x * w / 2, p + x * w / 2, 0.019, segs=8)
    z1, z2, z3, z0 = land.top(-1.0, -0.42), land.top(0.25, -0.34), land.top(1.02, -0.05), land.top(-1.3, -1.05)
    climb((-1.42, -0.98, z0), (-1.3, -0.72, z1 + 0.12))
    climb((-0.42, -0.6, z1), (-0.2, -0.52, z2 + 0.12))
    climb((0.66, -0.66, z2), (0.74, -0.5, z3 + 0.12))
    pins = [(-1.62, -1.0, z0 + 0.42), (-1.12, -0.62, z1 + 0.42), (-0.55, -0.5, z1 + 0.42), (-0.05, -0.36, z2 + 0.42), (0.6, -0.3, z2 + 0.42), (1.0, -0.12, z3 + 0.42), (1.42, -0.05, z3 + 0.4)]
    for p in pins:
        m.paint(STEEL, "metal").limb((p[0], p[1] + 0.2, p[2] - 0.02), p, 0.014, segs=8)
        m.paint(PINK, "path").ball(0.034, T(p), 12, 8)
    for a, b in zip(pins, pins[1:]):
        a, b = Vector(a), Vector(b)
        m.paint(STEEL, "metal").tube([a + (b - a) * u - Vector((0, 0.03, 0.12 * 4 * u * (1 - u))) for u in np.linspace(0, 1, 12)], 0.01, 6)
    # platform on the top: board with small cards, two look at it
    px, py = 1.3, 0.12
    m.paint(PINE, "plank").box(0.62, 0.03, 0.4, T((0.95, 0.24, z3 + 0.22)), 0.006)
    for s in (-1, 1):
        m.beam((0.95 + s * 0.24, 0.26, z3), (0.95 + s * 0.24, 0.26, z3 + 0.64), 0.03)
    m.paint("#f7fbff", "matt").box(0.56, 0.012, 0.35, T((0.95, 0.218, z3 + 0.245)))
    r = np.random.default_rng(4)
    for i in range(3):
        for j in range(3 - i):
            m.paint((SKY, AMBER, PINK)[i], "path" if i == 2 else "matt").box(0.1, 0.01, 0.075, T((0.77 + i * 0.18, 0.208, z3 + 0.5 - j * 0.1)) @ R("Y", r.uniform(-4, 4)), 0.001)
    figure(m, T((0.74, -0.02, z3)) @ R("Z", 158), SKY, NAVY, 3, "helmet", hatcol=SNOW, hands=((0.16, -0.24, 0.72), (-0.14, -0.05, 0.44)), look=(0, -8))
    figure(m, T((1.18, -0.06, z3)) @ R("Z", 196), "#e9f0f7", "#7a5a40", 1, "helmet", hatcol=AMBER, hands=((0.12, -0.2, 0.5), (-0.14, -0.05, 0.44)), look=(12, -8), pack=FIR)
    # climbing on the ladders and helping each other
    figure(m, T((-0.3, -0.7, z1 + 0.32)) @ R("Z", 178), AMBER, NAVY, 0, "helmet", hatcol=SNOW, hands=((0.09, -0.15, 0.96), (-0.09, -0.15, 0.74)), feet=((0.07, -0.13, 0.2), (-0.07, -0.1, 0.0)), pack=SKY, look=(0, -24))
    figure(m, T((0.12, -0.5, z2)) @ R("Z", 60), FIR, SLATE, 2, "helmet", hatcol=AMBER, hands=((0.1, -0.3, 0.3), (-0.12, -0.24, 0.36)), feet=((0.08, -0.12, 0), (-0.08, 0.16, 0)), hip=0.34, lean=28, look=(0, 6))
    figure(m, T((-0.86, -0.52, z1)) @ R("Z", 80), "#cfe3f4", NAVY, 4, "helmet", hatcol="#2f7fb8", hands=((0.1, -0.2, 0.62), (-0.12, -0.2, 0.55)), look=(0, -20), pack=AMBER)
    figure(m, T((-1.37, -1.08, z0 + 0.12)) @ R("Z", 176), SKY, "#7a5a40", 1, "helmet", hatcol=SNOW, hands=((0.09, -0.16, 0.9), (-0.09, -0.16, 0.7)), feet=((0.07, -0.1, 0.18), (-0.07, -0.08, 0.0)), pack=SNOW, look=(0, -26))
    waist = [Vector((-1.37, -1.08, z0 + 0.32)), Vector((-0.86, -0.52, z1 + 0.2)), Vector((-0.3, -0.7, z1 + 0.52)), Vector((0.12, -0.5, z2 + 0.16))]
    for a, b in zip(waist, waist[1:]):
        m.paint(SNOW, "cloth").tube([a + (b - a) * u - Vector((0, 0.05 * math.sin(3.14 * u), 0.14 * 4 * u * (1 - u))) for u in np.linspace(0, 1, 14)], 0.011, 6)
    rucksack(m, T((-1.85, -0.86, land.top(-1.85, -0.86))), AMBER, 0.95)
    coil(m, T((-1.02, -1.12, land.top(-1.02, -1.12))), 0.075, SNOW)
    crate(m, T((0.55, -1.0, land.top(0.55, -1.0))) @ R("Z", 18), 0.24, 0.2, 0.17)
    flag(m, T((1.6, 0.16, land.top(1.6, 0.16))), 0.9, 0.42, 0.25)
    m.put("wand")
    wood_group(land, [(-1.95, -0.3), (-1.72, 0.12), (1.72, -0.72), (1.35, -0.98), (0.98, -1.12), (1.92, -0.3), (-0.35, -1.28), (-0.62, -1.18)], 5, 0.9, 0.34, 0.6)
    g = Mesh()
    for i in range(14):
        rr = np.random.default_rng(i)
        x, y = rr.uniform(-1.8, 1.8), rr.uniform(-1.4, -0.7)
        if land.top(x, y) > 0.1:
            place(rock(i % 6), f"st{i}", T((x, y, land.top(x, y) + 0.02)) @ R("Z", i * 50) @ S(0.05 + 0.05 * rr.random()))


# ------------------------------------------------------------------ 3
def ridge():
    """suspension bridge from an old, weathered ridge to a new, plainly cut one"""
    old = lambda z: (lambda c, e: (mix(c, "#7a6a4f", 0.18), mix(e, "#8d7a5a", 0.2)))(*t.layer_paint(z * 1.15 + 0.35))
    new = lambda z: (lambda c: (c, tuple(x * 0.9 for x in c)))(t.ramp(["#b9cfe2", "#cfe0ee", "#e3eef7", "#f4f9fd"], z / 2.6))

    def left(X, Y):
        U = X + 1.95
        m, q = island(U, Y, 1.12, 1.35, 41, 0.14)
        H = 2.15 + 0.4 * np.exp(-(((U + 0.45) / 0.5) ** 2 + ((Y - 0.45) / 0.55) ** 2))
        H = H + rough(X, 51, 1.25)
        q2 = np.sqrt(((U - 0.52) / 0.7) ** 2 + ((Y + 0.05) / 0.62) ** 2)
        k = np.clip((q2 - 0.7) / 0.3, 0, 1)
        H = 2.1 * (1 - k) + H * k
        return np.where(m > 0, np.maximum(0.15, H * (0.22 + 0.78 * m ** 0.55)), -1)

    def right(X, Y):
        U = X - 1.95
        q = np.maximum(np.abs(U * 0.98 + 0.1 * Y) / 1.05, np.maximum(np.abs(Y * 0.98 - 0.1 * U) / 1.18, (np.abs(U) + np.abs(Y)) / 1.75))
        H = 2.4 * np.clip((1.02 - q) / 0.52, 0, 1)
        # a little above the eighth sheet (8 × 0.28), so rounding never drops the sheet the cabin stands on
        H = np.where(np.maximum(np.abs(U - 0.0), np.abs(Y) * 0.95) < 0.72, 2.26, H)
        return np.where(q < 1, np.maximum(0.15, np.minimum(H, 2.26)), -1)

    a, b = Land(left, (3.4, 1.7), old), Land(right, (3.4, 1.7), new, 0.28)
    a.mesh().put("alt")
    b.mesh().put("neu")
    m = Mesh()
    z0, z1 = a.top(-1.25, -0.05), b.top(1.32, 0.0)
    deck = suspension(m, (-1.12, -0.05, z0 + 0.03), (1.3, 0.0, z1 + 0.03), 0.3, 0.3, posts=(0.78, 0.78))
    # old side: hut from logs, cairn; new side: a plain glazed cabin with a laptop table
    hut(m, T((-2.22, 0.48, a.top(-1.7, 0.2))) @ R("Z", 24), 0.8, 0.6, 0.36)
    x, y = 2.12, 0.34
    m.paint("#f7fbff", "lack").box(0.95, 0.6, 0.04, T((x, y, z1)), 0.006).box(1.05, 0.7, 0.05, T((x, y, z1 + 0.62)), 0.01)
    m.paint("#ffd9a0", "window").box(0.9, 0.02, 0.56, T((x, y + 0.27, z1 + 0.04)))
    m.paint("#dbe8f2", "matt").box(0.02, 0.56, 0.58, T((x + 0.46, y, z1 + 0.04)))
    for u in (-0.46, -0.15, 0.16, 0.46):
        m.paint(PINK, "path").box(0.024, 0.024, 0.6, T((x + u, y - 0.28, z1 + 0.03)), 0.003)
    m.paint(PINE, "plank").box(0.42, 0.2, 0.018, T((x + 0.05, y - 0.02, z1 + 0.24)), 0.003)
    m.beam((x - 0.1, y - 0.02, z1 + 0.04), (x - 0.1, y - 0.02, z1 + 0.24), 0.02).beam((x + 0.2, y - 0.02, z1 + 0.04), (x + 0.2, y - 0.02, z1 + 0.24), 0.02)
    m.paint(SLATE, "lack").box(0.12, 0.008, 0.085, T((x + 0.06, y - 0.05, z1 + 0.262)) @ R("X", 14)).box(0.12, 0.08, 0.008, T((x + 0.06, y + 0.0, z1 + 0.258)))
    figure(m, T((x + 0.05, y + 0.15, z1 + 0.04)), FIR, NAVY, 3, "bun", hands=((0.08, -0.26, 0.5), (-0.08, -0.26, 0.5)), look=(0, 14), hair="#7a4426")
    figure(m, T((1.52, -0.32, z1)) @ R("Z", -76), SKY, SLATE, 2, "none", hands=((0.16, -0.1, 0.44), (-0.12, -0.26, 0.84)), look=(0, -4))
    signpost(m, T((2.52, -0.46, z1)) @ R("Z", 160), 0.72, ((15, PINE), (-140, PINK), (70, PINE)))
    zo = a.top(-1.5, -0.42)
    figure(m, T((-1.42, -0.4, a.top(-1.42, -0.4))) @ R("Z", 66), "#e9f0f7", "#7a5a40", 1, "beanie", hatcol=AMBER, hands=((0.16, -0.1, 0.44), (-0.12, -0.24, 0.86)), pack=AMBER)
    figure(m, T((-1.78, -0.5, a.top(-1.78, -0.5))) @ R("Z", 40), FIR, SLATE, 4, "brim", hatcol="#8a5a33", hands=((0.17, -0.2, 0.44), (-0.17, -0.12, 0.44)), pole=(0,), look=(-10, 0))
    for i, (u, c, s, h, hc) in enumerate(((0.3, AMBER, 0, "beanie", SKY), (0.62, "#cfe3f4", 3, "bob", None))):
        p = deck(u)
        figure(m, T(p + Vector((0, 0, 0.012))) @ R("Z", 90 if i == 0 else -90), c, (NAVY, "#7a5a40")[i], s, h, hatcol=hc, feet=(WALK, WALK2)[i], hands=((0.27, 0, 0.62), (-0.13, -0.24, 0.6)) if i == 0 else ((0.13, -0.24, 0.6), (-0.27, 0, 0.62)), pack=(SNOW, FIR)[i], look=(0, -4), hair="#a9662f")
    m.put("bruecke")
    for i, u in enumerate((0.15, 0.5, 0.85)):
        p = deck(u)
        point(f"lampe{i}", (p.x, p.y - 0.14, p.z + 0.46), 1.6, "#ffc27a", 0.06)
    point("kabine", (x, y - 0.05, z1 + 0.55), 1.6, "#ffd9a0", 0.1)
    wood_group(a, [(-2.75, -0.42), (-2.92, 0.0), (-2.5, -0.72), (-2.1, -0.9), (-1.95, 1.0), (-1.55, 0.95), (-2.72, 0.95), (-1.55, -0.95)], 9, None, 0.36, 0.66)
    for i, (p, s, k, r_) in enumerate((((0.05, 0.1, 0.5), 0.78, 3, 6), ((-0.55, 0.5, 0.95), 0.44, 5, -20), ((0.7, -0.25, 0.92), 0.4, 7, 22))):
        place(cloud(k), f"watte{i}", T(p) @ R("Z", r_) @ S(s))


def dome_house(m, B):
    """round building with a dome that is open towards the front; radius 0.6"""
    for i in range(6):
        m.paint(mix("#ecf3f9", "#cddcea", i % 2 * 0.6), "matt").lathe([(0.56, i * 0.075), (0.575, i * 0.075 + 0.008), (0.575, i * 0.075 + 0.068), (0.56, i * 0.075 + 0.075)], 40, B)
    m.paint(PINK, "path").cyl(0.61, 0.05, B @ T((0, 0, 0.45)), 48, 0.012)
    m.paint("#22485a", "lack")
    n = 40
    gap = 0.17
    rows = []
    for i in range(12):
        e = math.pi / 2 * i / 11
        rows.append([(0.56 * math.cos(e) * math.sin(a), -0.56 * math.cos(e) * math.cos(a), 0.5 + 0.56 * math.sin(e)) for a in np.linspace(gap, 2 * math.pi - gap, n)])
    D = B @ R("Z", -24)
    m.sheet(rows, D, thick=0.02, soft=True)
    m.paint("#33607a", "lack")
    for a in np.linspace(gap, 2 * math.pi - gap, 10):
        m.tube([(0.575 * math.cos(e) * math.sin(a), -0.575 * math.cos(e) * math.cos(a), 0.5 + 0.575 * math.sin(e)) for e in np.linspace(0, math.pi / 2 * 0.98, 12)], 0.009, 6, m=D)
    m.paint("#ffd18a", "window").lathe([(0.0, 0.5), (0.42, 0.52), (0.36, 0.72), (0.2, 0.9), (0, 0.98)], 24, B)
    # telescope looks out of the slit
    A = D @ T((0, -0.12, 0.66)) @ R("X", 48)
    m.paint(SNOW, "lack").cyl(0.075, 0.52, A, 24, 0.01)
    m.paint(PINK, "path").cyl(0.082, 0.05, A @ T((0, 0, 0.36)), 24, 0.006)
    m.paint("#0e2230", "lack").cyl(0.06, 0.01, A @ T((0, 0, 0.518)), 20)
    # door and windows with warm light
    for a, w, h, lo in ((-52, 0.15, 0.32, 0.01), (8, 0.14, 0.14, 0.18), (44, 0.14, 0.14, 0.18), (-88, 0.14, 0.14, 0.18)):
        q = B @ R("Z", a) @ T((0, -0.568, lo))
        m.paint("#22485a", "lack").box(w + 0.03, 0.03, h + 0.03, q, 0.004)
        m.paint("#ffc777", "window").box(w, 0.04, h, q @ T((0, 0, 0.015)))


# ------------------------------------------------------------------ 4
def station():
    """weather station at dusk: dome with a slit, mast, screens, lanterns and a small drone"""
    def height(X, Y):
        m, q = island(X, Y, 2.1, 1.5, 61, 0.2)
        H = 1.5 + rough(X, 71, 1.4) + 0.3 * Y
        q2 = np.sqrt((X / 1.5) ** 2 + ((Y - 0.05) / 0.95) ** 2)
        k = np.clip((q2 - 0.72) / 0.3, 0, 1)
        H = 1.7 * (1 - k) + H * k
        for a, b, c, r0 in ((-1.3, -0.78, 0.98, 0.34),):
            q3 = np.sqrt(((X - a) / 1.3) ** 2 + (Y - b) ** 2)
            k = np.clip((q3 - r0) / 0.14, 0, 1)
            H = c * (1 - k) + H * k
        return np.where(m > 0, np.maximum(0.15, H * (0.2 + 0.8 * m ** 0.6)), -1)

    land = Land(height, paint=lambda z: t.layer_paint(z * 1.2 + 4.6))
    land.mesh().put("land")
    z = land.top(0.3, 0.1)
    m = Mesh()
    dome_house(m, T((0.5, 0.3, z)))
    # mast with wind vane, cups and screens
    M = T((-0.72, 0.34, land.top(-0.72, 0.34)))
    m.paint(SNOW, "lack").cyl(0.022, 1.75, M, 12, 0.004, r2=0.012)
    for a in range(3):
        q = M @ R("Z", 40 + a * 120)
        m.paint("#8ea4b5", "metal").limb((0, 0, 1.2), (0.42, 0, 0), 0.005, segs=5, m=q)
    m.paint(PINK, "path").beam((-0.2, 0, 1.62), (0.2, 0, 1.62), 0.016, m=M @ R("Z", 26))
    m.prism([(0.1, -0.06), (0.24, -0.09), (0.24, 0.09), (0.1, 0.06)], 0.008, M @ R("Z", 26) @ T((0, 0.004, 1.62)) @ R("X", 90))
    m.lathe([(0, 0.06), (0.03, 0), (0.0, 0)], 10, M @ R("Z", 26) @ T((-0.2, 0, 1.62)) @ R("Y", -90))
    for a in range(3):
        q = M @ T((0, 0, 1.77)) @ R("Z", a * 120)
        m.paint(SNOW, "lack").limb((0, 0, 0), (0.14, 0, 0), 0.005, segs=5, m=q)
        m.paint(AMBER, "lack").ball(0.034, q @ T((0.15, 0, 0)), 12, 8, ey=0.7)
    m.paint(SNOW, "lack")
    for i in range(6):
        m.cyl(0.075, 0.012, M @ T((0.0, -0.11, 0.62 + i * 0.034)), 18, 0.003, r2=0.06)
    # panels for the sun
    for i in range(2):
        q = T((-0.32 + i * 0.0, -0.5 + i * 0, z)) if False else T((1.32 + 0.0 * i, -0.1 - 0.36 * i, land.top(1.32, -0.1 - 0.36 * i))) @ R("Z", -30)
        m.paint(SLATE, "lack").beam((0, 0.05, 0), (0, 0.05, 0.22), 0.026, m=q)
        m.paint("#173a63", "lack").box(0.36, 0.014, 0.24, q @ T((0, 0, 0.12)) @ R("X", -48), 0.003)
        m.paint(SNOW, "lack")
        for u in (-0.06, 0.06):
            m.box(0.006, 0.018, 0.24, q @ T((0, 0, 0.12)) @ R("X", -48) @ T((u, 0, 0)))
    # table with screen; one checks the reading by hand
    tx, ty = -0.2, -0.42
    zt = land.top(tx, ty)
    table(m, T((tx, ty, zt)) @ R("Z", 8), 0.6, 0.34, 0.27, False)
    q = T((tx, ty, zt + 0.27)) @ R("Z", 8)
    m.paint(SLATE, "lack").box(0.24, 0.016, 0.16, q @ T((-0.12, 0.06, 0.012)) @ R("X", 10), 0.004)
    m.paint("#ffe3b8", "window").box(0.21, 0.004, 0.13, q @ T((-0.12, 0.047, 0.026)) @ R("X", 10))
    m.paint(PINK, "glow").tube([q @ T((-0.12, 0.04, 0.026)) @ Vector((x_, 0, zz)) for x_, zz in ((-0.09, 0.02), (-0.045, 0.045), (-0.01, 0.035), (0.03, 0.08), (0.06, 0.07), (0.09, 0.11))], 0.004, 5)
    lantern(m, q @ T((0.2, 0.04, 0)), 0.14)
    m.paint("#f7fbff", "matt").box(0.12, 0.09, 0.006, q @ T((0.08, -0.08, 0)) @ R("Z", 12))
    figure(m, T((tx - 0.12, ty + 0.36, zt)), AMBER, NAVY, 3, "bob", hands=((0.1, -0.26, 0.62), (-0.12, -0.25, 0.64)), lean=10, look=(0, 16), hair="#5a2f1a", scarf=SNOW)
    figure(m, T((tx + 0.44, ty - 0.12, land.top(tx + 0.44, ty - 0.12))) @ R("Z", -118), "#e9f0f7", SLATE, 2, "beanie", hatcol=SKY, hands=((0.14, -0.2, 0.52), (-0.1, -0.26, 0.6)), look=(0, 14), lean=6)
    # one lets the drone fly
    fx, fy = -1.32, -0.8
    zf = land.top(fx, fy)
    figure(m, T((fx, fy, zf)) @ R("Z", 34), SKY, "#7a5a40", 1, "helmet", hatcol=AMBER, hands=((0.1, -0.24, 0.6), (-0.1, -0.24, 0.6)), look=(14, -30), pack=FIR)
    m.paint(SLATE, "lack").box(0.075, 0.045, 0.02, T((fx, fy, zf + 0.265)) @ R("Z", 34) @ T((0, -0.12, 0)), 0.005)
    lantern(m, T((fx + 0.32, fy - 0.1, land.top(fx + 0.32, fy - 0.1))), 0.17)
    DR = T((-1.46, -0.62, 2.62)) @ R("Z", 20) @ R("X", 10) @ R("Y", -8)
    m.paint("#ffffff", "lack").ball(0.085, DR, 18, 12, ez=0.55)
    m.paint(PINK, "path").cyl(0.088, 0.012, DR @ T((0, 0, -0.006)), 24, 0.003)
    for a in (45, 135, 225, 315):
        q = DR @ R("Z", a)
        m.paint(SLATE, "lack").limb((0.06, 0, 0), (0.2, 0, 0.012), 0.011, segs=6, m=q)
        m.cyl(0.018, 0.03, q @ T((0.2, 0, 0.0)), 10)
        m.paint("#dfeaf3", "lack").cyl(0.095, 0.005, q @ T((0.2, 0, 0.036)), 22)
        m.paint(PINK, "path").lathe([(0.096, 0.03), (0.104, 0.03), (0.104, 0.042), (0.096, 0.042)], 22, q @ T((0.2, 0, 0)))
    m.paint("#ffcf8a", "lamp").ball(0.03, DR @ T((0, -0.06, -0.035)), 12, 8)
    m.put("station")
    point("dom", (0.38, -0.02, z + 0.86), 5.0, "#ffbf73", 0.1)
    point("tuer", (0.1, -0.5, z + 0.5), 1.6, "#ffbf73", 0.06)
    point("tisch", (tx + 0.2, ty - 0.05, zt + 0.48), 1.2, "#ffbf73", 0.03)
    point("lat", (fx + 0.32, fy - 0.14, zf + 0.26), 1.5, "#ffb060", 0.03)
    point("drohne", (-1.46, -0.7, 2.5), 1.4, "#ffd09a", 0.03)
    wood_group(land, [(-1.75, -0.2), (-1.6, 0.18), (1.5, 0.62), (1.72, 0.22), (1.02, -0.92), (0.72, -1.05), (-0.35, 1.05)], 12, 0.0, 0.3, 0.52)


WORLDS = dict(weg=path, wand=wall, grat=ridge, warte=station)
