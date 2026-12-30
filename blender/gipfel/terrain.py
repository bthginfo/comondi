"""The mountain: a height field around the trail, cut into layers like a contour model."""
import math

import numpy as np
from contourpy import contour_generator
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import gaussian_filter, map_coordinates
from shapely.geometry import LineString, Polygon, box
from shapely.ops import unary_union

from lib import Mesh, inset, lin, mix, spline, tessellate

W, D, CY = 12.4, 7.8, -0.1  # footprint of the block and its middle in y
X0, X1, Y0, Y1 = -W / 2, W / 2, CY - D / 2, CY + D / 2
STEP = 0.16  # thickness of one layer
FLOOR = -0.64  # lower side of the lowest layer
GRID = 0.04

# the trail with its six camps
TRAIL = [
    (-5.6, -3.45, 0.66),
    (-5.0, -2.95, 0.7),
    (-4.2, -2.62, 0.78),  # 1
    (-3.2, -2.6, 0.98),
    (-2.2, -2.72, 1.24),
    (-1.35, -2.62, 1.5),
    (-0.5, -2.45, 1.74),  # 2
    (0.6, -2.5, 2.06),
    (1.7, -2.62, 2.42),
    (2.6, -2.45, 2.72),
    (3.45, -2.1, 2.92),  # 3, across the crevasse
    (4.35, -1.75, 3.12),
    (4.95, -1.2, 3.4),
    (4.45, -0.72, 3.68),
    (3.5, -0.78, 3.92),
    (2.6, -1.05, 4.12),  # 4
    (1.75, -1.2, 4.3),
    (1.15, -0.98, 4.46),
    (1.75, -0.7, 4.66),
    (2.05, -0.44, 4.84),
    (1.35, -0.32, 5.02),
    (0.4, -0.5, 5.14),
    (-0.7, -0.55, 5.22),
    (-1.8, -0.62, 5.34),
    (-2.8, -0.55, 5.5),
    (-3.62, -0.05, 5.7),
    (-3.55, 0.6, 5.9),
    (-2.85, 0.86, 6.04),
    (-2.2, 0.86, 6.1),
    (-1.05, 0.9, 6.02),  # 5, on the suspension bridge
    (0.15, 0.94, 6.22),
    (0.75, 0.7, 6.4),
    (1.35, 0.32, 6.64),
    (2.1, 0.32, 6.94),
    (2.68, 0.72, 7.24),
    (2.5, 1.22, 7.5),
    (1.95, 1.3, 7.72),
]
CAMP_AT = [2, 6, 10, 15, 29, 36]
SUMMIT = (1.35, 1.25, 7.84)
CREVASSE = 3.45
PEAK = (-3.0, 1.5)
BRIDGE = ((-2.2, 0.86, 6.1), (0.15, 0.94, 6.22))


def trail(n=14):
    return spline(TRAIL, n)


def noise2(shape, scale, seed):
    """smooth value noise, zero mean, about -1 to 1"""
    r = np.random.default_rng(seed)
    h, w = shape
    s = scale / GRID
    a = r.standard_normal((int(h / s) + 6, int(w / s) + 6))
    yy, xx = np.mgrid[0:h, 0:w]
    n = map_coordinates(a, [yy / s + 2, xx / s + 2], order=3)
    return n / (np.abs(n).max() + 1e-9)


def field():
    """x, y, height; also the distance to the trail"""
    xs = np.arange(X0 - 0.2, X1 + 0.2 + GRID, GRID)
    ys = np.arange(Y0 - 0.2, Y1 + 0.2 + GRID, GRID)
    X, Y = np.meshgrid(xs, ys)
    line = trail(8)
    keep = [i for i, p in enumerate(line) if not (-2.05 < p[0] < 0.0 and p[1] > 0.6)]
    pts = [tuple(line[i]) for i in keep[::3]]
    pts += [
        # summit block and its shoulders
        (*SUMMIT[:2], 8.0), (0.55, 1.35, 6.9), (1.7, 1.95, 6.7), (0.1, 1.9, 5.7), (1.3, 0.75, 7.15), (2.9, 1.9, 5.6), (3.5, 1.2, 5.3), (3.6, 0.3, 4.8),
        (1.2, 2.8, 4.6), (2.4, 3.0, 3.6),
        # left peak
        (-2.95, 1.45, 6.8), (-3.6, 1.4, 5.6), (-2.3, 1.5, 6.1), (-3.1, 2.3, 4.6), (-4.4, 0.6, 3.9), (-4.6, 1.8, 3.0), (-4.2, -0.6, 3.5),
        # gorge below the suspension bridge
        (-1.05, 0.75, 4.1), (-1.0, 1.6, 3.7), (-1.0, 0.25, 4.6), (-0.9, 2.6, 2.6), (-0.5, 1.4, 4.7), (-1.6, 1.4, 4.4),
        # outer edges
        (X0, Y1, 1.0), (X0, 1.5, 1.35), (X0, -0.5, 1.1), (X0, -2.0, 0.7), (X0, Y0, 0.5), (-4.8, Y0, 0.5), (-3.4, Y0, 0.42), (-2.2, Y0, 0.5),
        (-1.0, Y0, 0.95), (0.4, Y0, 1.32), (1.8, Y0, 1.55), (2.9, Y0, 1.95), (4.2, Y0, 2.2), (5.2, Y0, 1.7), (X1, Y0, 1.1), (X1, -2.6, 1.7), (X1, -1.2, 2.2),
        (X1, 0.6, 2.1), (X1, 2.2, 1.5), (X1, Y1, 0.9), (4.4, Y1, 1.4), (2.0, Y1, 2.2), (0.0, Y1, 2.0), (-2.0, Y1, 2.2), (-4.0, Y1, 1.6),
        (-4.9, -1.5, 1.5), (-3.4, -1.6, 2.2), (-2.0, -1.6, 2.9), (-0.6, -1.5, 3.2), (0.8, -1.75, 3.2), (2.2, -1.75, 3.3), (4.9, 0.2, 3.7), (5.4, 1.4, 2.8),
    ]  # fmt: skip
    pts = np.array(pts)
    rbf = RBFInterpolator(pts[:, :2], pts[:, 2], kernel="linear", smoothing=0.02)
    H = rbf(np.c_[X.ravel(), Y.ravel()]).reshape(X.shape)
    H = gaussian_filter(H, 1.6)

    # distance to the trail and its height there
    P = trail(20)
    ground = np.array([not (-2.1 < p[0] < 0.05 and p[1] > 0.6) for p in P])
    P = P[ground]
    d2 = np.full(X.shape, 1e9)
    zt = np.zeros(X.shape)
    for p in P:
        d = (X - p[0]) ** 2 + (Y - p[1]) ** 2
        m = d < d2
        d2[m] = d[m]
        zt[m] = p[2]
    dist = np.sqrt(d2)

    # ribs and gullies
    free = np.clip((dist - 0.22) / 0.7, 0, 1)
    ridge = 1 - np.abs(noise2(X.shape, 0.95, 3)) * 2
    ridge2 = 1 - np.abs(noise2(X.shape, 0.45, 8)) * 2
    gy, gx = np.gradient(gaussian_filter(H, 5), GRID)
    slope = np.clip(np.hypot(gx, gy), 0.25, 3.4)
    rocky = np.clip((H - 2.2) / 1.2, 0, 1)
    crag = 1 - np.abs(noise2(X.shape, 1.5, 33)) * 2
    move = 0.16 * noise2(X.shape, 1.1, 21) + (0.1 + 0.62 * rocky) * (crag - 0.45) + (0.08 + 0.46 * rocky) * (ridge - 0.45) + (0.03 + 0.22 * rocky) * (ridge2 - 0.45) + 0.03 * noise2(X.shape, 0.16, 5)
    H = H + free * slope * move
    H = np.minimum(H, 7.98)

    # level strip for the trail
    k = np.clip((dist - 0.15) / 0.3, 0, 1)
    k = k * k * (3 - 2 * k)
    H = (zt - 0.05) * (1 - k) + H * k

    def disc(cx, cy, z, r0, r1, ex=1.0):
        nonlocal H
        q = np.sqrt(((X - cx) / ex) ** 2 + (Y - cy) ** 2)
        t = np.clip((q - r0) / (r1 - r0), 0, 1)
        t = t * t * (3 - 2 * t)
        H = z * (1 - t) + H * t

    # level ground of the camps
    disc(-4.35, -2.35, 0.72, 0.75, 1.15, 1.35)
    disc(-4.6, -3.2, 0.62, 0.45, 0.8, 1.6)
    disc(-0.55, -2.15, 1.68, 0.42, 0.75, 1.6)
    disc(2.35, -2.3, 2.62, 0.3, 0.6, 1.3)
    disc(4.45, -1.5, 3.08, 0.3, 0.6, 1.2)
    disc(2.75, -0.8, 4.06, 0.3, 0.6, 1.4)
    disc(-2.75, 0.95, 5.98, 0.3, 0.55, 1.2)
    disc(PEAK[0], PEAK[1], 6.72, 0.36, 0.52, 1.1)
    disc(0.42, 0.95, 6.18, 0.24, 0.5, 1.2)
    disc(SUMMIT[0] - 0.02, SUMMIT[1] - 0.04, 7.86, 0.6, 0.72, 1.5)

    # crevasse: a narrow cleft that runs through the front of the block
    axis = CREVASSE + 0.16 * np.sin(Y * 2.1) + 0.05 * np.sin(Y * 5.3)
    half = np.interp(Y, [Y0 - 0.3, -2.1, -1.45, -1.1], [0.42, 0.3, 0.2, 0.0])
    q = np.abs(X - axis) / np.maximum(half, 1e-3)
    deep = np.interp(Y, [Y0, -1.5, -1.05], [0.1, 0.9, 3.2])
    cut = deep + np.clip(q - 0.3, 0, 1) ** 1.5 * 3.4
    H = np.where((q < 1.0) & (Y < -1.05), np.minimum(H, cut), H)

    # lake at the front edge
    lx, ly = -2.55, -3.75
    q = np.sqrt(((X - lx) / 1.12) ** 2 + ((Y - ly) / 0.72) ** 2) + 0.12 * noise2(X.shape, 0.6, 12)
    H = np.where(q < 1.25, np.minimum(H, 0.6 - 0.95 * np.clip(1.12 - q, 0, 1) ** 0.8 * (q < 1.12)), H)
    return dict(xs=xs, ys=ys, X=X, Y=Y, H=H, dist=dist, lake=q)


def top_at(f, x, y):
    """height of the step at a point (upper side of the highest layer there)"""
    i = (y - f["ys"][0]) / GRID
    j = (x - f["xs"][0]) / GRID
    h = map_coordinates(f["H"], [[i], [j]], order=1, mode="nearest")[0]
    return math.floor((h - FLOOR) / STEP) * STEP + FLOOR


GREEN = ["#0b2a25", "#0e352d", "#113f34", "#164b3b", "#1c5841", "#246647", "#32754d", "#468457"]
ROCK = ["#4a6373", "#506a7a", "#587485", "#5f7c8e", "#678598", "#708ea2", "#7a98ac", "#84a1b5"]
ICE = ["#8eabbe", "#a3bdce", "#bcd1df", "#d5e4ef"]


def ramp(colors, t):
    t = max(0.0, min(1.0, t)) * (len(colors) - 1)
    i = min(int(t), len(colors) - 2)
    return mix(colors[i], colors[i + 1], t - i)


def layer_paint(z, winter=False):
    """colour of a layer (step, cut edge) by height"""
    if winter:
        c = ramp(["#8fb0cf", "#a9c4dd", "#c3d7e9", "#dbe8f4", "#eef5fb"], (z + 0.6) / 7.5)
        return c, tuple(x * 0.82 for x in c)
    if z < 0.35:
        c = ramp(GREEN[:4], (z - FLOOR) / 1.0)
    elif z < 2.75:
        c = ramp(GREEN[3:], (z - 0.35) / 2.4)
    elif z < 3.2:
        c = mix(GREEN[-1], ROCK[1], 0.55 + (z - 2.75))
    elif z < 6.2:
        c = ramp(ROCK, (z - 3.2) / 3.0)
    else:
        c = ramp(ICE, (z - 6.2) / 1.6)
    k = int(round((z - FLOOR) / STEP))
    f = (1.0, 0.9, 1.06, 0.95, 1.0, 0.84)[k % 6]  # strata: the cut edges differ slightly
    edge = tuple(min(1.0, x * f * 1.12 + 0.012) for x in c)
    return c, edge


CUT = {0: "#0a2520", 1: "#0f342c", 2: "#0c2b25", 3: "#15463a", 4: "#0f342c", 5: "#8fb9a8", 6: "#123c32", 7: "#0d2f28"}


def cut_paint(k, z, edge):
    """strata in the cut faces of the block: dark greens with a pale seam, slate from the rock line up"""
    c = lin(CUT[k % 8])
    if z > 1.75:
        c = mix(c, lin("#3c5f66"), min(1.0, (z - 1.75) / 0.7) * 0.75)
    return c


def rings(poly, step=0.05):
    """evenly spaced points on every ring, outer counter-clockwise, holes clockwise"""
    out = []
    for i, ring in enumerate([poly.exterior, *poly.interiors]):
        n = max(6, int(ring.length / step))
        ts = np.arange(n) / n * ring.length
        corners = []
        c = np.array(ring.coords)[:-1]
        # keep the true corners of the cut faces
        p = np.array([ring.interpolate(t).coords[0] for t in ts])
        for q in c:
            if (abs(q[0] - X0) < 1e-6 or abs(q[0] - X1) < 1e-6 or abs(q[1] - Y0) < 1e-6 or abs(q[1] - Y1) < 1e-6):
                corners.append(q)
        if corners:
            d = [ring.project(__import__("shapely").geometry.Point(q)) for q in corners]
            allt = np.concatenate([ts, d])
            order = np.argsort(allt)
            allp = np.vstack([p, corners])[order]
            keep = [0]
            for a in range(1, len(allp)):
                if np.linalg.norm(allp[a] - allp[keep[-1]]) > 0.012:
                    keep.append(a)
            p = allp[keep]
        area = 0.5 * np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1])
        want = 1 if i == 0 else -1
        out.append(p if area * want > 0 else p[::-1])
    return out


# room in the front cut: the store of the expedition
STORE = (0.15, 1.75, -0.32, 0.8, 0.85)  # x from, x to, z floor, z top, depth


def build(f, winter=False, holes=True, name="berg"):
    m = Mesh()
    block = box(X0, Y0, X1, Y1).buffer(-0.35).buffer(0.35, quad_segs=6)
    gen = contour_generator(x=f["xs"], y=f["ys"], z=f["H"], fill_type="OuterOffset")
    count = int(round((f["H"].max() - FLOOR) / STEP))
    bev = 0.014
    for k in range(count + 1):
        z0 = FLOOR + k * STEP
        z1 = z0 + STEP
        if z1 > f["H"].max():
            break
        polys = []
        pts, offs = gen.filled(z1, 1e6)
        for p, o in zip(pts, offs):
            loops = [p[a:b] for a, b in zip(o, o[1:])]
            polys.append(Polygon(loops[0], loops[1:]).buffer(0))
        shape = unary_union(polys).intersection(block)
        if holes and STORE[2] - 0.01 <= z0 and z1 <= STORE[3] + 0.01:
            # the ceiling steps in, so the room gets a vaulted top
            t = (z1 - STORE[2]) / (STORE[3] - STORE[2])
            pull = 0.0 if t < 0.72 else 0.24 * (t - 0.72) / 0.28
            shape = shape.difference(box(STORE[0] + pull, Y0 - 1, STORE[1] - pull, Y0 + STORE[4]).buffer(0.001))
        shape = shape.buffer(0.03).buffer(-0.045).buffer(0.015)
        shape = shape.simplify(0.006)
        parts = [shape] if shape.geom_type == "Polygon" else list(getattr(shape, "geoms", []))
        top, edge = layer_paint(z0 + STEP / 2, winter)
        for part in parts:
            if part.geom_type != "Polygon" or part.area < (0.012 if z1 < 1 else 0.07):
                continue
            part = Polygon(part.exterior, [h for h in part.interiors if Polygon(h).area > 0.02])
            loops = rings(part)
            tops = []
            for p in loops:
                n = len(p)
                q = inset(p, bev)
                v = np.vstack([np.c_[p, np.full(n, z0)], np.c_[p, np.full(n, z1 - bev)], np.c_[q, np.full(n, z1)]])
                on = (np.abs(p[:, 0] - X0) < 0.004) | (np.abs(p[:, 0] - X1) < 0.004) | (np.abs(p[:, 1] - Y0) < 0.004) | (np.abs(p[:, 1] - Y1) < 0.004)
                flat = [bool(on[i] and on[(i + 1) % n]) for i in range(n)]
                quad = lambda r, i: [r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i]
                m.paint(edge, "layer").add(v, [quad(r, i) for r in range(2) for i in range(n) if not flat[i]], soft=False)
                if any(flat):
                    m.paint(edge if winter else cut_paint(k, z0, edge), "matt").add(v, [quad(r, i) for r in range(2) for i in range(n) if flat[i]], soft=False)
                tops.append(q)
            allp = np.vstack(tops)
            m.paint(top, "layer").add(np.c_[allp, np.full(len(allp), z1)], tessellate([[tuple(a) for a in t] for t in tops]), soft=False)
    return m


def water(f):
    """the lake as a block of clear resin and the brook that feeds it"""
    m = Mesh()
    gen = contour_generator(x=f["xs"], y=f["ys"], z=f["lake"], fill_type="OuterOffset")
    pts, offs = gen.filled(-1, 1.13)
    lake = unary_union([Polygon(p[o[0] : o[1]]) for p, o in zip(pts, offs)]).buffer(0).intersection(box(X0 + 0.02, Y0 + 0.012, X1, Y1)).simplify(0.008)
    if lake.geom_type != "Polygon":
        lake = max(lake.geoms, key=lambda g: g.area)
    p = rings(lake, 0.06)[0]
    from mathutils import Matrix

    n = len(p)
    levels = [(-0.42, "#07414f"), (-0.1, "#0b6478"), (0.2, "#1f93a6"), (0.44, "#58c3cf"), (0.555, "#a5e6e8"), (0.565, "#c4f1f0")]
    q = inset(p, 0.012)
    v, c = [], []
    for i, (z, col) in enumerate(levels):
        r = q if i == len(levels) - 1 else p
        v.append(np.c_[r, np.full(n, z)])
        c += [lin(col)] * n
    m.paint("#ffffff", "resin").add(np.vstack(v), [[r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i] for r in range(len(levels) - 1) for i in range(n)], cols=c, soft=False)
    mid = np.array(lake.representative_point().coords[0])
    far = np.linalg.norm(q - mid, axis=1).max()
    top = []
    for a in q:
        top.append(lin("#7fd3da"))
    m.add(np.c_[q, np.full(n, 0.565)], tessellate([[tuple(a) for a in q]]), cols=top, soft=False)
    return m, lake


BROOK = [(-1.2, -0.72), (-1.36, -0.88), (-1.42, -1.0), (-1.7, -1.35), (-1.62, -1.85), (-1.95, -2.3), (-2.1, -2.75), (-2.3, -3.15), (-2.4, -3.5)]


def carve_brook(f):
    p = spline([(*q, 0) for q in BROOK], 30)
    d2 = np.full(f["X"].shape, 1e9)
    for q in p:
        d2 = np.minimum(d2, (f["X"] - q[0]) ** 2 + (f["Y"] - q[1]) ** 2)
    d = np.sqrt(d2)
    f["brook"] = d
    f["H"] = np.where(f["dist"] > 0.2, f["H"] - 0.3 * np.clip(1.25 * (1 - d / 0.27), 0, 1) ** 0.8, f["H"])
    return f


def brook(f):
    """drawn like poured acrylic: smooth over the edges of the steps, with streaks along the current"""
    from scipy.ndimage import gaussian_filter1d, maximum_filter1d

    p = spline([(*q, 0) for q in BROOK], 40)[:, :2]
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    u = np.arange(0, L[-1], 0.018)
    p = np.c_[np.interp(u, L, p[:, 0]), np.interp(u, L, p[:, 1])]
    z = np.array([top_at(f, *q) for q in p])
    z = gaussian_filter1d(maximum_filter1d(z, 7), 2.6) + 0.045
    z = np.minimum.accumulate(z)
    r = np.random.default_rng(3)
    m = Mesh().paint("#ffffff", "resin", True)
    k = 13
    ph = r.random(6) * 6
    tone = r.random(k)
    t = np.gradient(np.c_[p, z], axis=0)
    fall = np.clip(-t[:, 2] / (np.hypot(t[:, 0], t[:, 1]) + 1e-9) / 3.5, 0, 1)
    t2 = np.c_[t[:, :2] / (np.linalg.norm(t[:, :2], axis=1, keepdims=True) + 1e-9)]
    n = np.c_[-t2[:, 1], t2[:, 0]]
    v, c = [], []
    for i in range(len(p)):
        w = 0.085 + 0.02 * math.sin(u[i] * 5 + ph[0]) + 0.05 * u[i] / u[-1]
        for j in range(k):
            s = -1 + 2 * j / (k - 1)
            edge = 1 + 0.12 * math.sin(u[i] * 21 + ph[1] + (3 if s > 0 else 0)) if abs(s) > 0.9 else 1
            q = p[i] + n[i] * s * w * edge
            v.append((q[0], q[1], z[i] - 0.03 * s * s + 0.006 * math.sin(s * 11 + 1.5 * math.sin(u[i] * 3)) + 0.004 * math.sin(u[i] * 30 + j)))
            foam = 0.12 + 0.75 * fall[i] * (0.5 + 0.5 * tone[j]) + 0.25 * (tone[j] - 0.5)
            c.append(mix("#36a9c4", "#e8f8ff", max(0, min(1, foam))))
    m.add(v, [[i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j] for i in range(len(p) - 1) for j in range(k - 1)], cols=c, soft=True)
    return m


def trail_mesh(f, parts=None):
    """the pink boardwalk: a band with rounded edges on short posts; gaps for the crevasse and the suspension bridge"""
    m = Mesh()
    P = trail(16)
    runs, run = [], []
    for p in P:
        gap = (-2.12 < p[0] < 0.07 and p[1] > 0.6) or abs(p[0] - CREVASSE) < 0.36 and p[1] < -1.5
        if gap:
            if len(run) > 2:
                runs.append(run)
            run = []
        else:
            run.append(p)
    runs.append(run)
    half, th = 0.115, 0.05
    prof = [(-half, 0.0), (-half + 0.014, 0.014), (half - 0.014, 0.014), (half, 0.0), (half, -th), (-half, -th)]
    for run in runs:
        run = np.array(run)
        n = len(run)
        tan = np.gradient(run, axis=0)
        tan[:, 2] = 0
        tan /= np.linalg.norm(tan, axis=1, keepdims=True)
        side = np.c_[-tan[:, 1], tan[:, 0], np.zeros(n)]
        k = len(prof)
        v = []
        for i in range(n):
            for s, z in prof:
                v.append(run[i] - side[i] * s + np.array([0, 0, z + 0.035]))
        faces = [[i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j] for i in range(n - 1) for j in range(k)]
        faces = [q[::-1] for q in faces]
        faces += [list(range(k)), [(n - 1) * k + j for j in range(k)][::-1]]
        m.paint("#e4127f", "path").add(v, faces, soft=False)
        # posts
        dist = np.r_[0, np.cumsum(np.linalg.norm(np.diff(run, axis=0), axis=1))]
        nxt = 0.1
        for i in range(n):
            if dist[i] < nxt:
                continue
            nxt = dist[i] + 0.3
            for s in (-0.085, 0.085):
                q = run[i] - side[i] * s
                z = top_at(f, q[0], q[1])
                h = q[2] - th + 0.03 - z
                if h > 0.03:
                    from mathutils import Matrix

                    m.paint("#b50f66", "path").cyl(0.016, h + 0.03, Matrix.Translation((q[0], q[1], z - 0.03)), 6)
    return m


def contours(f, levels, simplify=0.02):
    """contour lines for the drawings of the website"""
    gen = contour_generator(x=f["xs"], y=f["ys"], z=f["H"])
    block = box(X0, Y0, X1, Y1)
    out = []
    for z in levels:
        lines = []
        for p in gen.lines(z):
            g = LineString(p).intersection(block).simplify(simplify)
            for part in [g] if g.geom_type == "LineString" else getattr(g, "geoms", []):
                if part.length > 0.35:
                    lines.append(np.round(np.array(part.coords), 3).tolist())
        out.append((round(float(z), 2), lines))
    return out
