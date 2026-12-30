"""Everything that stands on the mountain: figures, trees, tents, huts, bridges, clouds.

Props stand on the origin and look towards -Y. A figure is 1 high in its own measure; HUMAN is its size in the scene.
"""
import math

import numpy as np
from mathutils import Matrix, Vector

from lib import Mesh, R, S, T, lin, mix, shared, spline

HUMAN = 0.43
PINK, PINKDARK = "#e4127f", "#b50f66"
OAK, PINE, NUT, BIRCH = "#c99a63", "#dcb27c", "#7a4d30", "#ecd9ba"
SKIN = ("#e6bd92", "#c98f5f", "#8a5a3a", "#f0cda8", "#a9714a")
SLATE, SNOW, SKY, NAVY, FIR, AMBER, STEEL = "#3b4f5e", "#f2f7fd", "#6ea8dc", "#1f3a5c", "#14493c", "#f39a16", "#aebccb"


def reach(a, b, l1, l2, pole):
    """elbow or knee of a limb from a to b that bends towards `pole`"""
    a, b, pole = Vector(a), Vector(b), Vector(pole)
    d = b - a
    L = min(d.length, (l1 + l2) * 0.999)
    d.normalize()
    x = (l1 * l1 - l2 * l2 + L * L) / (2 * L)
    h = math.sqrt(max(0.0, l1 * l1 - x * x))
    side = pole - d * pole.dot(d)
    side = side.normalized() if side.length > 1e-4 else d.orthogonal().normalized()
    return a + d * x + side * h, a + d * L


def figure(m, at, coat=SKY, legs=NAVY, skin=0, hat=None, hatcol=None, pack=None, hands=None, feet=None, hip=0.44, lean=0, side=0, look=(0, 0), seat=False, scarf=None, hair="#4a2f22", scale=HUMAN, pole=None):
    """wooden figure. hands and feet: (left, right) as points in its own measure, x is its left-hand side as seen from behind;
    lean: bend forward in degrees; look: turn and tilt of the head"""
    old = m.at
    m.at = old @ at @ S(scale)
    P = Vector((0, 0, hip))
    up = Matrix.Rotation(math.radians(lean), 3, "X") @ Matrix.Rotation(math.radians(side), 3, "Y") @ Vector((0, 0, 1))
    fwd = Vector((0, -1, 0))
    chest = P + up * 0.3
    neck = P + up * 0.37
    q = up.to_track_quat("Z", "Y").to_matrix().to_4x4() if False else Matrix.Rotation(math.radians(lean), 4, "X") @ Matrix.Rotation(math.radians(side), 4, "Y")
    body = T(P) @ q
    # legs
    feet = feet or ((0.07, 0.0, 0.0), (-0.07, 0.0, 0.0))
    for i, f in enumerate(feet):
        s = 1 if i == 0 else -1
        a = P + Vector((0.062 * s, 0, 0.0))
        b = Vector(f) + Vector((0, 0, 0.055))
        k, b = reach(a, b, 0.215, 0.215, (0.15 * s, -1, 0.1))
        m.paint(legs, "cloth").limb(a, k, 0.066, 0.052).limb(k, b, 0.052, 0.043)
        d = b - k
        boot = T(b + Vector((0, -0.028, -0.02)))
        m.paint("#3a2a24", "lack").ball(0.052, boot, 12, 8, ex=0.86, ey=1.5, ez=0.72)
    # body: jacket as a soft bell
    m.paint(coat, "cloth")
    m.lathe([(0.0, -0.05), (0.098, -0.045), (0.112, -0.02), (0.108, 0.06), (0.104, 0.16), (0.112, 0.25), (0.1, 0.315), (0.06, 0.355), (0.04, 0.37), (0.0, 0.375)], 18, body, ex=1.06, ey=0.8)
    m.paint(mix(coat, "#000000", 0.35), "cloth").lathe([(0.111, -0.03), (0.118, -0.024), (0.118, 0.0), (0.112, 0.006)], 18, body, ex=1.06, ey=0.8)
    # arms
    hands = hands or ((0.17, -0.03, 0.42), (-0.17, -0.03, 0.42))
    for i, h in enumerate(hands):
        s = 1 if i == 0 else -1
        a = P + up * 0.285 + Vector((0.1 * s, 0, 0))
        e, h = reach(a, h, 0.165, 0.16, (0.7 * s, 0.6, -0.5))
        m.paint(coat, "cloth").limb(a, e, 0.044, 0.036).limb(e, h, 0.036, 0.03)
        m.paint(SKIN[skin % 5], "wood").ball(0.036, T(h + (h - e).normalized() * 0.022), 12, 8)
    # head
    yaw, tilt = look
    H = T(neck + up * 0.105) @ R("Z", yaw) @ R("X", tilt)
    m.paint(SKIN[skin % 5], "wood").limb(neck - up * 0.03, neck + up * 0.05, 0.036)
    m.ball(0.098, H, 20, 14, ez=1.08)
    m.ball(0.014, H @ T((0, -0.099, -0.012)), 8, 6)
    m.paint("#1b1412", "lack")
    for x in (-0.034, 0.034):
        m.ball(0.0115, H @ T((x, -0.0925, 0.014)), 8, 6)
    hatcol = hatcol or coat
    if hat == "beanie":
        m.paint(hatcol, "cloth")
        m.lathe([(0.104, 0.018), (0.109, 0.03), (0.109, 0.058), (0.104, 0.062), (0.096, 0.082), (0.07, 0.118), (0.035, 0.138), (0.0, 0.143)], 18, H @ R("X", -12))
        m.ball(0.03, H @ R("X", -12) @ T((0, 0, 0.16)), 10, 8)
    elif hat == "helmet":
        m.paint(hatcol, "lack")
        m.lathe([(0.112, 0.012), (0.12, 0.02), (0.118, 0.05), (0.104, 0.092), (0.07, 0.124), (0.03, 0.138), (0.0, 0.14)], 20, H @ R("X", -10))
    elif hat == "brim":
        m.paint(hatcol, "cloth")
        m.lathe([(0.17, 0.048), (0.172, 0.056), (0.1, 0.066), (0.094, 0.1), (0.07, 0.128), (0.03, 0.132), (0.0, 0.126)], 20, H @ R("X", -8))
    else:
        m.paint(hair, "wood")
        m.lathe([(0.088, -0.02), (0.106, 0.0), (0.109, 0.035), (0.098, 0.075), (0.066, 0.108), (0.03, 0.12), (0.0, 0.122)], 18, H @ T((0, 0.014, 0.004)) @ R("X", -16))
        if hat == "bun":
            m.ball(0.042, H @ T((0, 0.075, 0.088)), 12, 8)
        if hat == "bob":
            m.lathe([(0.0, -0.09), (0.085, -0.09), (0.108, -0.06), (0.108, 0.02)], 18, H @ T((0, 0.03, 0.0)), ey=0.82)
    if scarf:
        m.paint(scarf, "cloth").lathe([(0.052, -0.018), (0.07, -0.012), (0.076, 0.004), (0.07, 0.022), (0.05, 0.026)], 16, T(neck + up * 0.018) @ q)
        m.beam(neck + up * 0.0 + Vector((0.05, -0.066, 0)), neck - up * 0.13 + Vector((0.065, -0.1, 0)), 0.045, 0.016)
    if pack:
        col, big = pack if isinstance(pack, tuple) else (pack, 1.0)
        B = body @ T((0, 0.135, 0.06))
        m.paint(col, "cloth").box(0.17 * big, 0.1 * big, 0.26 * big, B, 0.032)
        m.box(0.11 * big, 0.04, 0.11 * big, B @ T((0, 0.065 * big, 0.02)), 0.015)
        m.paint(mix(col, "#000000", 0.4), "cloth").box(0.178 * big, 0.106 * big, 0.05, B @ T((0, 0, 0.215 * big)), 0.02)
        m.paint(SNOW if col != SNOW else AMBER, "cloth").limb((-0.095, 0, 0), (0.095, 0, 0), 0.036, m=B @ T((0, 0, 0.3 * big)))
        m.paint(mix(col, "#000000", 0.45), "cloth")
        for x in (-0.062, 0.062):
            m.tube([body @ Vector(p) for p in ((x, 0.09, 0.3), (x, 0.0, 0.365), (x * 1.05, -0.088, 0.29), (x * 1.15, -0.09, 0.17), (x * 1.3, 0.02, 0.08))], 0.011, 6)
    if pole is not None:
        for h in pole:
            h = Vector(hands[h]) if isinstance(h, int) else Vector(h)
            m.paint(STEEL, "metal").limb(h + Vector((0, 0.0, 0.04)), (h.x * 1.12, h.y - 0.06, 0.0), 0.008, segs=6)
            m.paint("#1b1412", "lack").limb(h + Vector((0, 0, 0.045)), h + Vector((0, 0, -0.02)), 0.014, segs=6)
    m.at = old


WALK = ((0.062, -0.15, 0.0), (-0.062, 0.14, 0.012))
WALK2 = ((0.062, 0.14, 0.012), (-0.062, -0.15, 0.0))


# ------------------------------------------------------------------ plants
def fir(seed, snow=0.0):
    """a tree from stacked, scalloped cones"""
    r = np.random.default_rng(seed)
    m = Mesh()
    h = 1.0
    m.paint("#5b3b27", "wood").cyl(0.035, 0.3, None, 8)
    n = 6 + seed % 2
    green = [mix("#0f4032", "#2a6a48", r.random() * 0.8) for _ in range(n)]
    for i in range(n):
        t = i / n
        z = 0.14 + 0.78 * t
        r0 = 0.27 * (1 - t) ** 0.86 + 0.03
        hh = 0.2 * (1 - 0.35 * t) + 0.02
        k = max(8, int(15 - 6 * t))
        turn = r.random() * 6
        segs = k * 4
        rows = []
        for rr, dz in ((0.28, hh * 0.18), (0.94, -0.012), (1.0, 0.004), (0.55, hh * 0.52), (0.0, hh)):
            row = []
            for j in range(segs):
                a = 2 * math.pi * j / segs + turn
                sc = 1 + (0.13 * (abs(math.sin(a * k / 2)) - 0.6) if rr > 0.5 else 0)
                row.append((r0 * rr * sc * math.cos(a), r0 * rr * sc * math.sin(a), z + dz + (0.02 * (abs(math.sin(a * k / 2))) if rr > 0.9 else 0)))
            rows.append(row)
        v = np.array(rows).reshape(-1, 3)
        f = [[a * segs + j, a * segs + (j + 1) % segs, (a + 1) * segs + (j + 1) % segs, (a + 1) * segs + j] for a in range(4) for j in range(segs)]
        base = np.array(lin(green[i]))
        white = np.array(lin("#eef5fd"))
        c = np.tile(base, (len(v), 1))
        c[:segs] *= 0.55
        c[segs : segs * 2] *= 0.8
        c[segs * 2 : segs * 3] = base * 1.35
        if snow:
            c[segs * 3 :] = base * (1 - snow) + white * snow
            c[segs * 2 : segs * 3] = base * 1.2 * (1 - snow * 0.35) + white * snow * 0.35
        m.paint("#ffffff", "matt").add(v, f, cols=c, soft=False)
    return m


def tree(seed, snow=False):
    return shared(("fir", seed, snow), lambda: fir(seed, 0.9 if snow else 0.0))


def rock(seed):
    def build():
        from mathutils.geometry import convex_hull_2d  # noqa: F401
        import bmesh
        import bpy

        r = np.random.default_rng(seed)
        bm = bmesh.new()
        for p in r.normal(size=(26, 3)):
            p = p / np.linalg.norm(p) * (0.75 + 0.25 * r.random()) * np.array((1, 0.8, 0.62))
            bm.verts.new(p)
        bmesh.ops.convex_hull(bm, input=bm.verts)
        v = [tuple(x.co) for x in bm.verts]
        bm.verts.index_update()
        f = [[x.index for x in q.verts] for q in bm.faces]
        bm.free()
        g = 0.75 + 0.5 * r.random()
        return Mesh().paint(tuple(x * g for x in lin("#7b90a1")), "matt").add(v, f, soft=False)

    return shared(("rock", seed), build)


def bush(m, at, s=0.1, col="#2f7a4d", seed=1):
    r = np.random.default_rng(seed)
    for _ in range(5):
        p = r.normal(size=3) * 0.45
        c = mix(col, "#7fb65f", r.random() * 0.4)
        m.paint(c, "cloth").ball(s * (0.55 + 0.35 * r.random()), at @ T((p[0] * s, p[1] * s, abs(p[2]) * s * 0.7 + s * 0.25)), 10, 7)


# ------------------------------------------------------------------ camp
def tent(m, at, w=0.62, d=0.72, h=0.5, col=SNOW, trim=AMBER, lit=True, opening=0.5):
    """ridge tent with open flaps"""
    old = m.at
    m.at = old @ at
    n = 9
    def shell(s, sag=0.035):
        rows = []
        for i in range(n):
            t = i / (n - 1)
            x = s * w / 2 * (1 - t)
            z = h * t
            row = []
            for j in range(7):
                u = j / 6
                k = 4 * t * (1 - t) * sag + 0.02 * math.sin(math.pi * u) * t
                row.append((x - s * k * 0.75, -d / 2 + d * u, z - k * 0.7))
            rows.append(row)
        return rows
    for s in (-1, 1):
        m.paint(col, "cloth").sheet(shell(s), thick=0.008 * s)
        # guy ropes and pegs
        for y in (-d / 2 + 0.04, d / 2 - 0.04):
            a = Vector((s * w * 0.27, y, h * 0.46))
            b = Vector((s * w * 0.72, y * 1.15, 0.0))
            m.paint("#e9eef4", "lack").limb(a, b, 0.0035, segs=5)
            m.paint(OAK, "wood").limb(b + Vector((0, 0, 0.03)), b - Vector((0, 0, 0.02)), 0.007, segs=6)
        m.paint(trim, "cloth").beam((s * w / 2 * 1.005, -d / 2, 0.012), (s * w / 2 * 1.005, d / 2, 0.012), 0.012, 0.03)
    # back wall, front flaps folded to the side
    m.paint(mix(col, "#7b8c9c", 0.18), "cloth").add([(-w / 2, d / 2 - 0.02, 0), (w / 2, d / 2 - 0.02, 0), (0, d / 2 - 0.02, h - 0.01)], [[0, 1, 2]], soft=False)
    for s in (-1, 1):
        g = []
        for i in range(6):
            t = i / 5
            x0 = s * w / 2 * (1 - t)
            x1 = s * w / 2 * (1 - t) * (1 - opening) + s * 0.01
            g.append([(x0 + (x1 - x0) * u, -d / 2 - 0.05 * math.sin(math.pi * u) * (1 - t) - 0.004, h * t * 0.99) for u in (0, 0.33, 0.66, 1)])
        m.paint(mix(col, "#ffffff", 0.3), "cloth").sheet(g, thick=0.006 * s)
    m.paint(trim, "lack").limb((0, -d / 2 - 0.02, 0), (0, -d / 2 - 0.02, h + 0.05), 0.012, segs=8)
    m.limb((0, d / 2, 0), (0, d / 2, h + 0.05), 0.012, segs=8)
    m.paint("#3e6f8c", "cloth").box(0.2, 0.5, 0.05, T((-0.1, 0.02, 0)), 0.02)
    m.paint(AMBER, "cloth").box(0.2, 0.16, 0.06, T((-0.1, 0.2, 0.02)), 0.02)
    if lit:
        m.paint("#ffc777", "lamp").ball(0.022, T((0.02, 0.02, h * 0.62)), 10, 8)
    m.at = old


def dome(m, at, r=0.36, h=0.32, col=SKY, trim=SNOW):
    old = m.at
    m.at = old @ at
    n = 24
    gores = 8
    rows = []
    for i in range(9):
        t = i / 8
        rr = r * math.cos(t * math.pi / 2) ** 0.8
        z = h * math.sin(t * math.pi / 2)
        row = []
        for j in range(n + 1):
            a = 2 * math.pi * j / n
            k = 1 - 0.05 * abs(math.sin(a * gores / 2)) * math.sin(math.pi * min(1, t * 1.1))
            row.append((rr * k * math.sin(a), -rr * k * math.cos(a), z))
        rows.append(row)
    keep = np.array(rows)
    door = [j for j in range(n + 1) if min(j, n - j) <= 2]
    m.paint(col, "cloth").sheet(keep[:, 2 : n - 1], soft=True)
    m.sheet(keep[4:, :3], soft=True).sheet(keep[4:, n - 2 :], soft=True)
    # door: dark inside with a rolled flap
    m.paint("#16323f", "cloth").sheet(keep[:5, :3] * np.array((0.96, 0.96, 1))).sheet(keep[:5, n - 2 :] * np.array((0.96, 0.96, 1)))
    m.paint(trim, "cloth").limb(tuple(keep[4, 2] * 1.02), tuple(keep[4, n - 2] * 1.02), 0.018)
    for g in range(gores):
        a = 2 * math.pi * (g + 0.5) / gores + math.pi / gores
        p = [(rr * math.sin(a) * 1.01, -rr * math.cos(a) * 1.01, z) for rr, z in ((r * math.cos(t * math.pi / 2) ** 0.8, h * math.sin(t * math.pi / 2)) for t in np.linspace(0, 1, 9))]
        m.paint(trim, "lack").tube(p, 0.008, 6)
    m.at = old


def signpost(m, at, h=0.8, arms=((20, PINE), (-150, PINE), (65, PINK), (-60, PINE))):
    old = m.at
    m.at = old @ at
    m.paint(NUT, "wood").cyl(0.026, h, None, 12, 0.006)
    m.paint(PINK, "path").ball(0.036, T((0, 0, h + 0.02)), 14, 10)
    for i, (a, col) in enumerate(arms):
        z = h - 0.1 - i * 0.105
        L = 0.3 + 0.05 * ((i * 7) % 3)
        o = [(0.03, -0.038), (L - 0.05, -0.038), (L, 0), (L - 0.05, 0.038), (0.03, 0.038), (0.012, 0)]
        mm = R("Z", a) @ T((0, -0.028, z)) @ R("X", 90)
        m.paint(col, "path" if col == PINK else "plank").prism(o, 0.018, mm, 0.003)
        m.paint(NUT if col != PINK else SNOW, "lack")
        for u in range(2 + i % 2):  # painted lines instead of words
            m.box(0.09 - 0.02 * u, 0.0022, 0.009, mm @ T((0.075 + u * 0.1 + (0.0 if u else 0.0), 0.0, 0.0195)) @ R("X", 90))
    m.at = old


def table(m, at, w=0.62, d=0.4, h=0.26, map_=True):
    old = m.at
    m.at = old @ at
    m.paint(OAK, "plank")
    for i in range(4):
        m.box(w, d / 4 - 0.006, 0.022, T((0, -d / 2 + d / 8 + i * d / 4, h - 0.022)), 0.004)
    for s in (-1, 1):
        m.beam((s * w * 0.4, -d * 0.42, 0), (s * w * 0.4, d * 0.36, h - 0.02), 0.022, 0.03)
        m.beam((s * w * 0.4, d * 0.42, 0), (s * w * 0.4, -d * 0.36, h - 0.02), 0.022, 0.03)
    m.beam((-w * 0.4, 0, h * 0.48), (w * 0.4, 0, h * 0.48), 0.02)
    if map_:
        # the map: contour lines and the pink trail
        m.paint("#f4f8fb", "matt").sheet([[(x * w * 0.4, y * d * 0.4, h + 0.004 + 0.006 * abs(x) ** 3) for y in np.linspace(-1, 1, 5)] for x in np.linspace(-1, 1, 9)], thick=0.003)
        for k, rr in enumerate((0.13, 0.1, 0.072, 0.046, 0.022)):
            p = [(0.03 + rr * 1.15 * math.cos(a) * (1 + 0.16 * math.sin(3 * a + 0.5 * k)), 0.01 + rr * 0.95 * math.sin(a) * (1 + 0.12 * math.cos(2 * a)), h + 0.009) for a in np.linspace(0, 2 * math.pi, 40)]
            m.paint(("#2d7a52", "#3f8d5e", "#6d8ea6", "#7d9fb8", "#9ab7cc")[k], "lack").tube(p, 0.0022, 4, flat=0.6)
        m.paint(PINK, "path").tube(spline([(-0.2, -0.1, h + 0.012), (-0.1, -0.05, h + 0.011), (-0.02, -0.075, h + 0.011), (0.06, -0.03, h + 0.011), (0.0, 0.01, h + 0.011), (0.03, 0.012, h + 0.011)], 8), 0.0046, 6, flat=0.7)
        m.paint(NUT, "wood").cyl(0.022, 0.05, T((-0.24, 0.12, h)), 12, 0.004)
        m.paint(AMBER, "lack").limb((0.12, -0.12, h + 0.008), (0.22, -0.09, h + 0.008), 0.006, segs=6)
        m.paint(STEEL, "metal").cyl(0.028, 0.012, T((0.22, 0.1, h)), 16, 0.003)
    m.at = old


def crate(m, at, x=0.22, y=0.18, z=0.16, col=PINE, open_=False):
    old = m.at
    m.at = old @ at
    m.paint(mix(col, "#000000", 0.25), "plank").box(x - 0.02, y - 0.02, z - 0.012, T((0, 0, 0.006)))
    m.paint(col, "plank")
    k = 3
    for i in range(k):
        zz = 0.006 + (z - 0.012) * i / k
        hh = (z - 0.012) / k - 0.007
        for s in (-1, 1):
            m.box(x, 0.012, hh, T((0, s * (y / 2 - 0.005), zz)), 0.002)
            m.box(0.012, y, hh, T((s * (x / 2 - 0.005), 0, zz)), 0.002)
    for sx in (-1, 1):
        for sy in (-1, 1):
            m.box(0.024, 0.024, z, T((sx * (x / 2), sy * (y / 2), 0)), 0.003)
    if not open_:
        m.box(x + 0.02, y + 0.02, 0.014, T((0, 0, z)), 0.003)
    m.at = old


def rucksack(m, at, col=AMBER, s=1.0):
    old = m.at
    m.at = old @ at @ S(s)
    m.paint(col, "cloth").box(0.17, 0.12, 0.23, None, 0.042)
    m.box(0.12, 0.05, 0.1, T((0, -0.075, 0.02)), 0.02)
    m.paint(mix(col, "#000000", 0.38), "cloth").box(0.182, 0.135, 0.055, T((0, -0.004, 0.19)), 0.024)
    m.box(0.018, 0.14, 0.1, T((-0.045, -0.006, 0.13)), 0.004).box(0.018, 0.14, 0.1, T((0.045, -0.006, 0.13)), 0.004)
    m.paint(SKY if col != SKY else SNOW, "cloth").limb((-0.1, 0, 0.27), (0.1, 0, 0.27), 0.036)
    m.paint("#e9eef4", "cloth").tube([(0.09, -0.02, 0.2), (0.115, -0.03, 0.12), (0.1, -0.05, 0.05), (0.12, -0.03, 0.12)], 0.01, 6)
    m.at = old


def coil(m, at, r=0.07, col=SNOW, n=5):
    for i in range(n):
        p = [(math.cos(a) * r * (1 + 0.05 * math.sin(i * 3 + a * 2)), math.sin(a) * r, 0.012 + i * 0.014 + 0.004 * math.sin(a * 3 + i)) for a in np.linspace(0, 2 * math.pi, 26)]
        m.paint(col, "cloth").tube(p, 0.0095, 6, m=at)


def fire(m, at):
    old = m.at
    m.at = old @ at
    for i in range(9):
        a = 2 * math.pi * i / 9
        m.paint(mix("#7b90a1", "#4d6675", (i * 5 % 9) / 9), "matt").ball(0.03 + 0.006 * (i % 3), T((0.105 * math.cos(a), 0.105 * math.sin(a), 0.012)), 9, 6, ez=0.75)
    for i in range(5):
        a = 2 * math.pi * i / 5 + 0.3
        m.paint(NUT, "wood").limb((0.085 * math.cos(a), 0.085 * math.sin(a), 0.012), (-0.012 * math.cos(a), -0.012 * math.sin(a), 0.095), 0.012, segs=7)
    for rr, hh, c in ((0.045, 0.17, "#ff7a1a"), (0.03, 0.12, "#ffb02e"), (0.017, 0.08, "#ffe08a")):
        m.paint(c, "glow").lathe([(0, 0.01), (rr, 0.035), (rr * 0.8, 0.075), (rr * 0.35, hh * 0.75), (0, hh)], 10)
    m.at = old


def lantern(m, at, h=0.16):
    old = m.at
    m.at = old @ at
    m.paint("#2a3b46", "lack").cyl(0.036, 0.018, None, 12, 0.004).cyl(0.036, 0.02, T((0, 0, h * 0.62)), 12, 0.004, r2=0.02)
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        m.limb((0.03 * math.cos(a), 0.03 * math.sin(a), 0.01), (0.03 * math.cos(a), 0.03 * math.sin(a), h * 0.64), 0.004, segs=5)
    m.paint("#ffc777", "lamp").cyl(0.02, h * 0.46, T((0, 0, 0.018)), 10, 0.006)
    m.paint("#2a3b46", "lack").tube([(0.026 * math.cos(a), 0, h * 0.74 + 0.045 * math.sin(a)) for a in np.linspace(0, math.pi, 10)], 0.0035, 5)
    m.at = old


def sled(m, at):
    old = m.at
    m.at = old @ at
    for s in (-1, 1):
        m.paint(OAK, "wood").tube([(s * 0.1, 0.26, 0.012), (s * 0.1, -0.1, 0.012), (s * 0.1, -0.22, 0.03), (s * 0.1, -0.28, 0.09), (s * 0.1, -0.25, 0.14)], 0.013, 8)
        for y in (-0.12, 0.05, 0.2):
            m.beam((s * 0.1, y, 0.01), (s * 0.1, y, 0.09), 0.016)
    for i in range(5):
        m.box(0.24, 0.05, 0.014, T((0, -0.15 + i * 0.09, 0.088)), 0.003)
    crate(m, T((0.0, 0.1, 0.102)), 0.2, 0.2, 0.13)
    m.paint(SKY, "cloth").box(0.19, 0.14, 0.1, T((0, -0.08, 0.102)), 0.035)
    m.paint(AMBER, "cloth").limb((-0.09, 0.1, 0.275), (0.09, 0.1, 0.275), 0.034)
    m.at = old


def hut(m, at, w=0.9, d=0.7, h=0.42, col="#6d4630", roof="#2b3f4c", snow=False, stone=True):
    """log cabin with lit windows"""
    old = m.at
    m.at = old @ at
    if stone:
        for i in range(14):
            x = -w / 2 + (i % 7 + 0.5) * w / 7
            m.paint(mix("#8a9dac", "#5f7484", (i * 7 % 10) / 10), "matt").box(w / 7 - 0.008, d + 0.03, 0.07, T((x, 0, (i // 7) * 0.075)), 0.014)
        z0 = 0.15
    else:
        z0 = 0.0
    k = 7
    for i in range(k):
        z = z0 + (i + 0.5) * h / k
        r = h / k / 2 * 1.02
        c = mix(col, "#a8744a", (i * 3 % 5) / 8)
        m.paint(c, "wood")
        for s in (-1, 1):
            m.limb((-w / 2 - 0.03, s * d / 2, z), (w / 2 + 0.03, s * d / 2, z), r, segs=10)
            m.limb((s * w / 2, -d / 2 - 0.03, z + r * 0.6), (s * w / 2, d / 2 + 0.03, z + r * 0.6), r, segs=10)
    zt = z0 + h
    gable = 0.36
    for s in (-1, 1):
        m.paint(mix(col, "#a8744a", 0.4), "plank").add([(s * w / 2, -d / 2, zt), (s * w / 2, d / 2, zt), (s * w / 2, 0, zt + gable)], [[0, 1, 2] if s > 0 else [0, 2, 1]], soft=False)
    # roof with shingle rows
    ov = 0.1
    L = math.hypot(d / 2 + ov, gable * (d / 2 + ov) / (d / 2))
    ang = math.atan2(gable, d / 2)
    for s in (-1, 1):
        rows = 6
        for i in range(rows):
            u = (i + 0.5) / rows
            y = s * (d / 2 + ov) * (1 - u)
            z = zt + gable + 0.02 - (d / 2 + ov) * (1 - u) * gable / (d / 2)
            mm = T((0, y, z)) @ R("X", -s * math.degrees(ang) + s * -4)
            c = mix(roof, "#4d6675", (i % 3) * 0.18)
            m.paint(SNOW if snow and i > 0 else c, "matt" if snow else "plank").box(w + 0.18, L / rows + 0.035, 0.022 + (0.03 if snow and i > 0 else 0), mm, 0.006)
    m.paint(roof, "plank").beam((-w / 2 - 0.1, 0, zt + gable + 0.035), (w / 2 + 0.1, 0, zt + gable + 0.035), 0.05)
    # door, windows, chimney
    m.paint("#2a5a4a", "plank").box(0.15, 0.03, 0.29, T((w * 0.24, -d / 2 - 0.035, z0)), 0.006)
    m.paint(AMBER, "metal").ball(0.01, T((w * 0.24 - 0.05, -d / 2 - 0.056, z0 + 0.14)), 8, 6)
    for x in (-w * 0.26, -w * 0.02):
        m.paint(SNOW, "lack").box(0.17, 0.03, 0.17, T((x, -d / 2 - 0.03, z0 + 0.12)), 0.004)
        m.paint("#ffc36b", "window").box(0.135, 0.034, 0.135, T((x, -d / 2 - 0.031, z0 + 0.1375)))
        m.paint(SNOW, "lack").box(0.012, 0.04, 0.14, T((x, -d / 2 - 0.031, z0 + 0.135))).box(0.14, 0.04, 0.012, T((x, -d / 2 - 0.031, z0 + 0.2)))
        for s in (-1, 1):
            m.paint("#2a5a4a", "plank").box(0.05, 0.014, 0.17, T((x + s * 0.113, -d / 2 - 0.044, z0 + 0.12)), 0.003)
    m.paint("#ffc36b", "window").box(0.03, 0.15, 0.13, T((w / 2 + 0.032, 0, z0 + 0.16)))
    m.paint("#7d909f", "matt").box(0.11, 0.11, 0.34, T((-w * 0.28, d * 0.12, zt + gable * 0.5)), 0.01)
    m.paint("#54707f", "matt").box(0.14, 0.14, 0.03, T((-w * 0.28, d * 0.12, zt + gable * 0.5 + 0.34)), 0.008)
    m.at = old


def bench(m, at, w=0.46):
    old = m.at
    m.at = old @ at
    m.paint(OAK, "plank")
    for i in range(2):
        m.box(w, 0.058, 0.02, T((0, -0.035 + i * 0.066, 0.16)), 0.004)
        m.box(w, 0.018, 0.045, T((0, 0.078 + i * 0.01, 0.225 + i * 0.06)) @ R("X", -10), 0.004)
    m.paint(SLATE, "lack")
    for s in (-1, 1):
        m.beam((s * w * 0.4, -0.055, 0), (s * w * 0.4, -0.055, 0.16), 0.022)
        m.beam((s * w * 0.4, 0.055, 0), (s * w * 0.4, 0.1, 0.33), 0.022)
    m.at = old


def ladder(m, a, b, w=0.13, col=PINE, rungs=None):
    a, b = Vector(a), Vector(b)
    d = b - a
    n = rungs or int(d.length / 0.075)
    x = d.cross(Vector((0, 0, 1)))
    if x.length < 0.01:
        x = Vector((1, 0, 0))
    x.normalize()
    m.paint(col, "wood")
    for s in (-1, 1):
        m.beam(a + x * s * w / 2, b + x * s * w / 2, 0.018, 0.026, bev=0.003)
    for i in range(1, n):
        p = a + d * i / n
        m.limb(p - x * w / 2, p + x * w / 2, 0.008, segs=6)


def flag(m, at, h=0.95, w=0.5, hh=0.3, wave=1.0):
    """pink flag with the two dots of the company's name"""
    old = m.at
    m.at = old @ at
    m.paint(SNOW, "lack").cyl(0.014, h, None, 10, 0.003)
    m.paint("#d9a441", "metal").ball(0.026, T((0, 0, h + 0.015)), 12, 8)
    n = 26
    def pt(u, v):
        x = 0.014 + w * u
        y = wave * 0.055 * math.sin(u * 7.2 + v * 0.7) * (0.25 + u)
        return (x * (1 - 0.03 * u), y, h - 0.03 - hh * v - 0.05 * u * u)
    m.paint(PINK, "path").sheet([[pt(i / n, j / 8) for j in range(9)] for i in range(n + 1)], thick=0.006, soft=True)
    m.paint("#ffffff", "lack")
    for v0 in (0.17, 0.59):
        for off in (0.0065, -0.0125):
            g = [[np.array(pt(0.4 + 0.145 * a / 4, v0 + 0.24 * b / 2)) + (0, off, 0) for b in range(3)] for a in range(5)]
            m.sheet(g, soft=True)
    m.at = old


def rail(m, pts, h=0.17, every=0.22, col=PINE, rope=SNOW, r=0.0065):
    """posts with a rope along a line"""
    P = np.asarray(pts, float)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    n = max(2, int(L[-1] / every) + 1)
    at = [np.array([np.interp(u, L, P[:, k]) for k in range(3)]) for u in np.linspace(0, L[-1], n)]
    m.paint(col, "wood")
    for p in at:
        m.cyl(0.011, h, T(p), 7, 0.002)
    m.paint(rope, "lack")
    for z in (h * 0.92, h * 0.5):
        line = []
        for a, b in zip(at, at[1:]):
            for t in (0, 0.25, 0.5, 0.75):
                q = a + (b - a) * t
                line.append((q[0], q[1], q[2] + z - 0.05 * every * 4 * t * (1 - t)))
        line.append((*at[-1][:2], at[-1][2] + z))
        m.tube(line, r, 5)


def cloud(seed, n=9, flat=0.62):
    """a tuft of cotton"""

    def build():
        from skimage.measure import marching_cubes

        r = np.random.default_rng(seed)
        res = 0.045
        lo = np.array((-1.6, -0.9, -0.6))
        g = np.stack(np.meshgrid(np.arange(-1.6, 1.6, res), np.arange(-0.9, 0.9, res), np.arange(-0.6, 1.0, res), indexing="ij"), -1)
        d = np.full(g.shape[:3], 9.0)
        for i in range(n):
            x = -1.05 + 2.1 * i / (n - 1)
            rr = (0.24 + 0.26 * r.random()) * (1 - 0.45 * abs(x) ** 1.6)
            c = np.array((x, r.normal() * 0.18, (r.random() - 0.3) * 0.22))
            e = np.linalg.norm((g - c) * (1, 1.05, 1 / 0.85), axis=-1) - rr
            h = np.clip(0.5 + 0.5 * (d - e) / 0.1, 0, 1)
            d = d + (e - d) * h - 0.1 * h * (1 - h)
        w = np.zeros(d.shape)
        for k, a in ((6.0, 0.045), (12.0, 0.014)):
            ph = r.random(6) * 6
            w += a * np.sin(g[..., 0] * k + ph[0] + 1.6 * np.sin(g[..., 1] * k * 0.7 + ph[1])) * np.sin(g[..., 1] * k + ph[2] + 1.3 * np.sin(g[..., 2] * k * 0.8 + ph[3])) * np.sin(g[..., 2] * k + ph[4])
        d = d + w
        d = np.maximum(d, -0.34 - g[..., 2])
        v, f, _, _ = marching_cubes(d, 0.0)
        return Mesh().paint("#ffffff", "cotton").add(v * res + lo, f[:, ::-1], soft=True)

    return shared(("cloud", seed), build)


def suspension(m, a, b, sag=0.24, w=0.24, lamps=True, plank=PINK, posts=(0.62, 0.62), old_side=None):
    """rope bridge: boards on two ropes, hand ropes with hangers, towers, a string of lamps"""
    a, b = Vector(a), Vector(b)
    d = b - a
    flat = Vector((d.x, d.y, 0)).normalized()
    side = Vector((-flat.y, flat.x, 0))
    L = d.length
    def deck(t):
        p = a + d * t
        return p - Vector((0, 0, sag * 4 * t * (1 - t)))
    n = int(L / 0.062)
    for i in range(n + 1):
        t = i / n
        p = deck(t)
        q = deck(min(1, t + 0.01)) - deck(max(0, t - 0.01))
        pitch = math.degrees(math.atan2(q.z, Vector((q.x, q.y, 0)).length))
        yaw = math.degrees(math.atan2(flat.y, flat.x))
        m.paint(plank, "path").box(0.046, w, 0.016, T(p) @ R("Z", yaw) @ R("Y", -pitch), 0.004)
    m.paint("#e9eef4", "lack")
    for s in (-1, 1):
        m.tube([deck(t) + side * s * w * 0.44 - Vector((0, 0, 0.012)) for t in np.linspace(0, 1, 30)], 0.009, 6)
        hand = lambda t: deck(t) + side * s * (w * 0.5 + 0.02) + Vector((0, 0, 0.2 + 0.16 * (2 * t - 1) ** 2))
        m.tube([hand(t) for t in np.linspace(0, 1, 30)], 0.01, 6)
        k = int(L / 0.16)
        for i in range(1, k):
            t = i / k
            m.limb(hand(t), deck(t) + side * s * w * 0.46, 0.0045, segs=5)
    for e, (p, z) in enumerate(((a, posts[0]), (b, posts[1]))):
        out = flat * (-0.05 if e == 0 else 0.05)
        for s in (-1, 1):
            q = p + out + side * s * (w * 0.5 + 0.035)
            m.paint(NUT, "wood").limb(q - Vector((0, 0, 0.3)), q + Vector((0, 0, z)), 0.03, 0.026)
        m.beam(p + out - side * (w * 0.5 + 0.1) + Vector((0, 0, z - 0.05)), p + out + side * (w * 0.5 + 0.1) + Vector((0, 0, z - 0.05)), 0.045, 0.05, bev=0.006)
    if lamps:
        for s in (-1, 1):
            A = a + side * s * (w * 0.5 + 0.035) + Vector((0, 0, posts[0] - 0.06))
            B = b + side * s * (w * 0.5 + 0.035) + Vector((0, 0, posts[1] - 0.06))
            line = lambda t: A + (B - A) * t - Vector((0, 0, sag * 1.3 * 4 * t * (1 - t)))
            m.paint("#33454f", "lack").tube([line(t) for t in np.linspace(0, 1, 24)], 0.004, 5)
            k = int(L / 0.2)
            for i in range(1, k):
                p = line(i / k)
                m.paint("#33454f", "lack").limb(p, p - Vector((0, 0, 0.02)), 0.007, segs=6)
                m.paint("#ffcf8a", "lamp").ball(0.021, T(p - Vector((0, 0, 0.04))), 10, 8)
    return deck


def stairs(m, a, b, w=0.24, steps=None, rail_=True):
    """steep flight with pink treads"""
    a, b = Vector(a), Vector(b)
    d = b - a
    flat = Vector((d.x, d.y, 0))
    run = flat.length
    flat.normalize()
    side = Vector((-flat.y, flat.x, 0))
    n = steps or max(4, int(d.z / 0.07))
    yaw = math.degrees(math.atan2(flat.y, flat.x))
    for s in (-1, 1):
        m.paint(PINE, "wood").beam(a + side * s * w / 2, b + side * s * w / 2, 0.022, 0.07, bev=0.004)
    for i in range(1, n + 1):
        p = a + d * (i / n) - flat * run / n * 0.5 + Vector((0, 0, 0.012))
        m.paint(PINK, "path").box(run / n * 1.02 + 0.02, w - 0.02, 0.018, T(p) @ R("Z", yaw), 0.004)
    if rail_:
        for s in (-1, 1):
            pts = [a + side * s * (w / 2 + 0.015) + d * t for t in np.linspace(0, 1, 5)]
            rail(m, pts, 0.2, 0.2)
