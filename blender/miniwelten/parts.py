"""Buildings, people, trees, railway: every part once as a mesh. Planet radius 1, a person is 0.105 high."""
import functools
import math

import numpy as np
from shapely.geometry import Polygon, box as sbox
from shapely.ops import unary_union

from kit import TAU, Part, band, disc, mat, rounded, rotm

PINK, INK, WHITE = "#EC55B2", "#1C1533", "#F6F4F2"
GLASS = "#23305A"
SKIN = ("#F0C3A0", "#C98A62", "#8A5638", "#E3AC84")
HAIR = ("#2B1B18", "#6B3F22", "#D9A44A", "#1B1620", "#B5532E")


def part(fn):
    """parts are built once and shared"""
    return functools.lru_cache(maxsize=None)(fn)


# ---------------------------------------------------------------- people
POSES = {
    # left hand, right hand (x, y, z), feet (x, y) left and right
    "stand": ((-.021, -.004, .044), (.021, -.004, .044), (-.0085, 0), (.0085, 0)),
    "talk": ((-.021, -.004, .044), (.02, -.026, .068), (-.009, 0), (.009, .002)),
    "wave": ((-.021, -.004, .044), (.03, -.004, .112), (-.009, 0), (.009, 0)),
    "walk": ((-.02, -.02, .05), (.02, .018, .05), (-.008, .016), (.008, -.016)),
    "carry": ((-.014, -.03, .062), (.014, -.03, .062), (-.009, .004), (.009, -.008)),
    "point": ((-.021, .004, .044), (.022, -.04, .09), (-.009, 0), (.009, 0)),
    "cheer": ((-.028, -.002, .114), (.028, -.002, .114), (-.011, 0), (.011, 0)),
    "sit": ((-.017, -.026, .052), (.017, -.026, .052), (-.009, -.034), (.009, -.034)),
    "climb": ((-.022, -.018, .112), (.018, -.018, .092), (-.014, -.012), (.013, -.012)),
}


@part
def person(pose="stand", top="#ED4FAF", legs="#2A2150", skin=0, hair=0, long=False, bend=1.0):
    p = Part()
    body(p, pose, top, legs, skin, hair, long)
    return p.mesh(f"person-{pose}", bend)


EYES = False  # only for people seen from close by


def body(p, pose, top, legs, skin=0, hair=0, long=False):
    a, c, fl, fr = POSES[pose]
    T, L, S, H, K = mat(top, rough=.6), mat(legs, rough=.6), mat(SKIN[skin % 4], rough=.55), mat(HAIR[hair % 5], rough=.6), mat("#1B1626")
    hip = .048 if pose != "sit" else .034
    lift = (.022, .012) if pose == "climb" else (0, 0)
    for (fx, fy), sx, up in ((fl, -1, lift[0]), (fr, 1, lift[1])):
        hp = (sx * .0078, 0, hip)
        if pose == "sit":
            p.tube([hp, (sx * .0085, -.026, hip), (sx * .0085, -.03, .008)], .0062, L, 8)
        else:
            knee = ((fx + hp[0]) / 2, fy * .5 - (.006 if pose in ("walk", "climb") else 0), hip * .52 + up * .5)
            p.tube([hp, knee, (fx, fy, .007 + up)], .0066, L, 8, r2=.0054)
        p.ball(.0072, K, fx, fy - .003, .005 + up, 8, sz=.7)
    d = hip - .048
    p.lathe([(1e-6, .044 + d), (.0118, .046 + d), (.0132, .056 + d), (.0142, .072 + d), (.0118, .0815 + d), (.005, .085 + d), (1e-6, .0855 + d)], T, 12)
    for h, sx in ((a, -1), (c, 1)):
        sh = np.array([sx * .0135, 0, .0785 + d])
        e = np.array(h) + (0, 0, d if pose == "sit" else 0)
        mid = (sh + e) / 2 + (sx * .005, .006, -.003)
        p.tube([sh, mid, e], .0046, T, 7, r2=.0038)
        p.ball(.005, S, *e, 8)
    z = .097 + d
    p.cyl(.0048, .008, S, 0, 0, z - .017, 8)
    p.ball(.0132, S, 0, 0, z, 14, sz=1.08)
    # hair: a cap slightly behind the head
    p.ball(.0142, H, 0, .0024, z + .0022, 14, sz=1.02)
    p.ball(.0126, S, 0, -.0042, z - .0015, 14, sz=1.02)
    if EYES:
        for sx in (-1, 1):
            p.ball(.0019, K, sx * .0047, -.0157, z + .0002, 10, sz=1.25)
    if long:
        p.ball(.0118, H, 0, .0085, z - .009, 10, sz=1.4)


@part
def crowd(seed, bend=1.0, n=3, spread=.05, poses=("stand", "talk", "wave", "walk")):
    """small group facing each other"""
    r = np.random.default_rng(seed)
    p = Part()
    for i in range(n):
        a = 360 * i / n + r.uniform(-14, 14)
        with p.at(math.sin(math.radians(a)) * spread, -math.cos(math.radians(a)) * spread, rz=a + 180, s=r.uniform(.94, 1.06)):
            body(p, poses[r.integers(len(poses))], TOPS[r.integers(len(TOPS))], LEGS[r.integers(len(LEGS))], r.integers(4), r.integers(5), r.random() < .4)
    return p.mesh("crowd", bend)


TOPS = ("#EC55B2", "#FFC21A", "#F6F4F2", "#2F7BEA", "#FF6B3D", "#1FA77A", "#7B5BE0", "#1C1533")
LEGS = ("#2A2150", "#3B4C7A", "#5B4636", "#1C1533", "#D8D3CC")


def anyone(r, pose=None, bend=1.0):
    ps = ("stand", "talk", "walk", "walk", "wave", "stand")
    return person(pose or ps[r.integers(len(ps))], TOPS[r.integers(len(TOPS))], LEGS[r.integers(len(LEGS))], int(r.integers(4)), int(r.integers(5)), bool(r.random() < .4), bend)


@part
def robot(pose="stand", color="#FFFFFF", light="#4FE3CF", bend=1.0):
    p = Part()
    robot_body(p, pose, color, light)
    return p.mesh(f"robot-{pose}", bend)


def robot_body(p, pose="stand", color="#FFFFFF", light="#4FE3CF"):
    W, D, G, J = mat(color, rough=.3), mat("#1C1533", rough=.25), mat(light, "glow", emit=2.6), mat("#8E86B8", "metal")
    P = mat(PINK, rough=.35)
    p.cyl(.017, .012, D, n=16)
    p.lathe([(.012, .01), (.021, .016), (.023, .034), (.019, .05), (.008, .055), (1e-6, .056)], W, 18)
    p.lathe([(.0232, .03), (.0236, .032), (.0232, .034)], P, 18)
    p.cyl(.005, .008, J, 0, 0, .054, 8)
    with p.at(0, 0, .061):
        p.box(.044, .032, .03, W, b=.009)
        p.box(.034, .004, .019, D, 0, -.0155, .0055, b=.002)
        for x in (-.008, .008):
            p.ball(.0034, G, x, -.0178, .0155, 10)
        p.cyl(.0014, .014, J, .012, 0, .03, 6)
        p.ball(.0042, G, .012, 0, .046, 8)
        for sx in (-1, 1):
            p.cyl(.006, .004, P, sx * .024, 0, .01, 10)
    hands = {"stand": ((-.03, -.006, .02), (.03, -.006, .02)), "carry": ((-.018, -.036, .032), (.018, -.036, .032)),
             "wave": ((-.03, -.006, .02), (.038, -.004, .08)), "point": ((-.03, -.006, .02), (.03, -.044, .05))}[pose]
    for h, sx in zip(hands, (-1, 1)):
        s = np.array([sx * .021, 0, .042])
        p.tube([s, (s + np.array(h)) / 2 + (sx * .008, .004, 0), h], .0036, J, 7)
        p.ball(.0058, W, *h, 9)


# ---------------------------------------------------------------- trees
def blob(p, r, m, x=0, y=0, z=0, seed=0, amp=.12, n=22, sz=1.0):
    """foam flock ball: a sphere with an uneven surface"""
    g = np.random.default_rng(seed)
    K = g.normal(size=(7, 3)) * 3.2
    ph = g.uniform(0, TAU, 7)
    k = n * 2 // 3
    v = []
    for i in range(k + 1):
        for j in range(n):
            a, b = math.pi * i / k, TAU * j / n
            d = np.array([math.sin(a) * math.cos(b), math.sin(a) * math.sin(b), -math.cos(a)])
            e = 1 + amp * sum(math.sin(q @ d + f) for q, f in zip(K, ph)) / 2.6
            v.append(d * r * e * (1, 1, sz) + (x, y, z))
    f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(k) for j in range(n)]
    p.add(v, f, m)


GREENS = ("#2F8F57", "#3FA163", "#247A4C", "#5DB56B")


@part
def tree(kind="round", color="#2F8F57", seed=0, bend=0.0, s=1.0):
    p = Part()
    B = mat("#8A5A36", "wood", grain=(24, 24, 4))
    F, F2 = mat(color, "flock"), None
    with p.at(s=s):
        if kind == "round":
            p.tube([(0, 0, 0), (.002, 0, .06), (0, 0, .11)], .0085, B, 8, r2=.006)
            blob(p, .062, F, 0, 0, .145, seed)
        elif kind == "cloud":
            p.tube([(0, 0, 0), (.004, 0, .05), (0, .002, .1)], .0095, B, 8, r2=.006)
            for i, (x, y, z, r) in enumerate(((-.03, 0, .12, .042), (.032, .006, .125, .04), (0, -.012, .155, .048), (.004, .02, .118, .042))):
                blob(p, r, F, x, y, z, seed + i, n=18)
        elif kind == "cone":
            p.cyl(.008, .05, B, n=8)
            for i, (z, r, h) in enumerate(((.035, .062, .075), (.085, .05, .07), (.13, .036, .07))):
                p.lathe([(r * .55, z - .004), (r, z), (r * .93, z + .012), (r * .45, z + h * .62), (.002, z + h)], F, 18)
        elif kind == "poplar":
            p.cyl(.0075, .05, B, n=8)
            blob(p, .036, F, 0, 0, .15, seed, .10, 18, sz=3.0)
        elif kind == "hedge":
            p.box(.12, .032, .042, F, b=.012, div=6)
        elif kind == "bush":
            blob(p, .03, F, 0, 0, .018, seed, .14, 16, sz=.85)
            blob(p, .022, F, .03, .006, .014, seed + 4, .14, 14, sz=.85)
        elif kind == "clip":
            # clipped trees of the orderly town: two balls on a stem in a planter
            p.box(.042, .042, .026, mat("#F6F4F2"), b=.004)
            p.cyl(.0045, .1, B, 0, 0, .02, 8)
            p.ball(.036, F, 0, 0, .078, 18)
            p.ball(.024, F, 0, 0, .13, 16)
    return p.mesh(f"tree-{kind}", bend)


@part
def glowtree(color="#FFB52E", seed=0, s=1.0):
    """tree of the next world: bare branches with small lights"""
    p = Part()
    B, G = mat("#5A4CA8", "plain", rough=.5), mat(color, "glow", emit=2.0)
    g = np.random.default_rng(seed)
    with p.at(s=s):
        p.tube([(0, 0, 0), (.003, .002, .05), (0, 0, .09)], .008, B, 8, r2=.0055)
        for i in range(9):
            a, e = TAU * i / 9 + g.uniform(-.2, .2), g.uniform(.2, 1.2)
            L = g.uniform(.055, .085)
            q = np.array([math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)]) * L + (0, 0, .085)
            m = np.array([math.cos(a) * .02, math.sin(a) * .02, .11])
            p.tube([(0, 0, .082), m, q], .0036, B, 6, r2=.002)
            p.ball(.0115, G, *q, 10)
        p.ball(.0125, G, 0, 0, .185, 10)
        p.tube([(0, 0, .085), (0, 0, .18)], .0034, B, 6)
    return p.mesh("glowtree")


# ---------------------------------------------------------------- street furniture
@part
def lamp(lit=False, h=.13, color="#1C1533"):
    p = Part()
    D = mat(color, rough=.35)
    p.cyl(.009, .008, D, n=10)
    p.cyl(.003, h, D, n=8)
    p.cyl(.012, .006, D, 0, 0, h + .02, 10)
    p.ball(.0115, mat("#FFC24A" if lit else "#FFE9A8", "glow", emit=2.6 if lit else .7), 0, 0, h + .009, 12)
    return p.mesh("lamp")


@part
def bench(color="#C98A4B"):
    p = Part()
    W, D = mat(color, "wood"), mat(INK)
    for y in (-.012, 0, .012):
        p.box(.085, .01, .005, W, 0, y, .026, b=.0015)
    p.box(.085, .005, .012, W, 0, .02, .036, b=.0015)
    p.box(.085, .005, .012, W, 0, .022, .053, b=.0015)
    for x in (-.032, .032):
        p.box(.005, .034, .026, D, x, 0, 0, b=.001)
        p.rod((x, .018, .02), (x, .024, .068), .005, D)
    return p.mesh("bench")


@part
def crates(seed=0):
    p = Part()
    g = np.random.default_rng(seed)
    C = [mat(c, "wood") for c in ("#D9A05B", "#C98A4B", "#E3B36F")]
    for x, y, z, s in ((-.026, 0, 0, .046), (.026, .004, 0, .044), (0, -.002, .046, .042)):
        m = C[g.integers(3)]
        with p.at(x, y, z, rz=g.uniform(-9, 9)):
            p.box(s, s, s * .94, m, b=.002)
            for q in (-1, 1):
                p.box(s * 1.04, .006, .006, C[1], 0, q * s * .5, s * .18, b=.001)
                p.box(s * 1.04, .006, .006, C[1], 0, q * s * .5, s * .66, b=.001)
    return p.mesh("crates")


@part
def flag(color=PINK, h=.2):
    p = Part()
    p.cyl(.0035, h, mat(WHITE), n=8)
    p.ball(.006, mat("#FFC21A", "metal"), 0, 0, h, 8)
    n = 9
    v = [(.004 + .075 * i / n, .008 * math.sin(i * .95), z) for i in range(n + 1) for z in (h - .052, h - .006)]
    p.add(v, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)], mat(color, rough=.7))
    return p.mesh("flag")


def window(p, w, h, x, y, z, side=-1, lit=False, frame_="#F6F4F2", bar=True, glass=None):
    """window on a wall that looks to -y (side -1) or +y"""
    F = mat(frame_)
    G = mat("#FFB02E", "glow", emit=1.7) if lit else mat(glass or GLASS, "glass")
    p.box(w + .012, .006, h + .012, F, x, y + side * .002, z - .006, b=.0015)
    p.box(w, .004, h, G, x, y + side * .0045, z, b=.0008)
    if bar:
        p.box(.003, .003, h, F, x, y + side * .0065, z, b=.0005)
        p.box(w, .003, .003, F, x, y + side * .0065, z + h * .55, b=.0005)
    p.box(w + .022, .012, .005, F, x, y + side * .005, z - .010, b=.001)


def gable_roof(p, w, d, z, h, m, over=.012, t=.012, ridge="#1C1533"):
    """roof with the ridge along y"""
    L = math.hypot(w / 2 + over, h * (1 + 2 * over / w))
    a = math.degrees(math.atan2(h, w / 2))
    for s in (-1, 1):
        with p.at(0, 0, z + h, ry=s * a):
            p.box(L, d + 2 * over, t, m, s * L / 2, 0, -t * .1, b=.003)
    p.box(.014, d + 2 * over + .004, .012, mat(ridge), 0, 0, z + h - .001, b=.003)


@part
def townhouse(kind=0, wall="#B9482F", roof="#2D3A66", w=.2, d=.18, floors=2, lit=0, door="#1FA77A", brick=True):
    """brick house with its gable to the front; kind 0 plain, 1 stepped, 2 curved, 3 bay with flat roof"""
    p = Part()
    B = mat(wall, "brick") if brick else mat(wall, rough=.6)
    W, R = mat(WHITE), mat(roof, "tiles")
    fh = .105
    H = fh * floors + .02
    p.box(w + .014, d + .014, .02, mat("#D9D2C8", "stone"), 0, 0, -.012, b=.003)
    p.box(w, d, H, B, 0, 0, .004, b=.002)
    gh = w * .62
    top = H + .004
    if kind != 3:
        body_ = [(-w / 2, top - .001), (w / 2, top - .001), (0, top + gh)]
        p.prism(body_, d - .004, B)
        gable_roof(p, w, d if kind == 0 else d - .02, top - .004, gh, R, over=.012 if kind == 0 else .002)
    if kind == 1:
        n = 4
        poly = []
        for i in range(n + 1):
            x = w / 2 + .006 - i * (w / 2 - .012) / n
            poly += [(x, top - .02 + gh * (i + .75) / n)] if i == 0 else [(x, top - .02 + gh * (i - .25) / n), (x, top - .02 + gh * (i + .75) / n)]
        half = [(w / 2 + .006, top - .03)] + poly
        full = half + [(-x, z) for x, z in half[::-1]]
        for y in (-d / 2 + .002, d / 2 - .002):
            p.prism(full, .018, B, y=y)
        for x, z in poly[::2]:
            for sx in (-1, 1):
                for y in (-d / 2 + .002, d / 2 - .002):
                    p.box(.03, .024, .006, W, sx * (x - .012), y, z, b=.001)
    if kind == 2:
        t = np.linspace(0, math.pi, 15)
        full = [(w / 2 + .006, top - .03)] + [(math.cos(a) * (w / 2 + .006) * (.72 if .5 < a < 2.64 else 1), top + math.sin(a) * gh * 1.02) for a in t] + [(-w / 2 - .006, top - .03)]
        for y in (-d / 2 + .002, d / 2 - .002):
            p.prism(full, .018, mat(WHITE) if not brick else B, y=y)
    if kind == 3:
        p.box(w + .02, d + .02, .016, W, 0, 0, top - .004, b=.004)
        p.box(w - .02, d - .02, .012, mat("#4B5480"), 0, 0, top + .006, b=.002)
        p.box(.05, .04, .04, W, w * .2, d * .15, top + .014, b=.004)
        p.box(w * .5, .03, fh * 1.05, W, 0, -d / 2 - .012, fh * .95, b=.004)
        window(p, w * .36, fh * .62, 0, -d / 2 - .027, fh * 1.14, lit=bool(lit))
    g = np.random.default_rng(kind * 7 + floors * 3 + lit)
    for side in (-1, 1):
        y = side * d / 2
        for fl in range(floors):
            for i, x in enumerate((-w * .28, w * .28) if fl or kind == 3 else (-w * .28, w * .28)):
                if fl == 0 and i == 1 and side == -1:
                    continue
                if kind == 3 and fl == 1 and side == -1:
                    continue
                window(p, .036, .05, x, y, .034 + fl * fh, side, lit=g.random() < lit)
        if kind != 3:
            window(p, .03, .036, 0, y - side * (.0 if kind == 0 else -.007), top + gh * .22, side, lit=g.random() < lit)
    # side windows
    for sx in (-1, 1):
        with p.at(sx * w / 2, 0, 0, rz=90 * sx):
            for fl in range(floors):
                for x in (-d * .25, d * .25):
                    window(p, .032, .046, x, 0, .036 + fl * fh, lit=g.random() < lit)
    # door with steps and canopy
    x = w * .24
    p.box(.044, .008, .074, W, x, -d / 2 - .001, .004, b=.0015)
    p.box(.034, .008, .066, mat(door), x, -d / 2 - .004, .004, b=.0015)
    p.ball(.0025, mat("#FFC21A", "metal"), x + .01, -d / 2 - .009, .034, 6)
    p.box(.06, .03, .008, mat("#D9D2C8", "stone"), x, -d / 2 - .02, 0, b=.002)
    p.box(.058, .026, .006, mat(roof), x, -d / 2 - .012, .083, b=.002)
    if kind != 3:
        p.box(.026, .026, .075, B, -w * .24, d * .18, top + gh * .3, b=.002)
        p.box(.034, .034, .01, W, -w * .24, d * .18, top + gh * .3 + .07, b=.002)
    return p.mesh(f"townhouse-{kind}")


@part
def factory(wall="#B9482F", w=.36, d=.24):
    """hall with a saw-tooth roof and a chimney"""
    p = Part()
    B, W, G = mat(wall, "brick"), mat(WHITE), mat("#8FD3FF", "glass")
    p.box(w + .014, d + .014, .02, mat("#D9D2C8", "stone"), 0, 0, -.014, b=.003)
    p.box(w, d, .13, B, 0, 0, .002, b=.002)
    n = 3
    for i in range(n):
        x0 = -w / 2 + i * w / n
        t = w / n
        p.prism([(x0, .13), (x0 + t, .13), (x0 + .012, .205), (x0, .205)], d, B)
        with p.at(x0 + t, 0, .131, ry=math.degrees(math.atan2(.075, t - .012))):
            p.box(math.hypot(t - .012, .075) + .01, d + .016, .008, mat("#2D3A66"), -math.hypot(t - .012, .075) / 2, 0, 0, b=.002)
        for j in range(4):
            p.box(.004, d / 4 - .014, .055, G, x0 - .001, -d / 2 + (j + .5) * d / 4, .14, b=.001)
    for i in range(4):
        window(p, .05, .055, -w / 2 + .055 + i * .083, -d / 2, .046)
        window(p, .05, .055, -w / 2 + .055 + i * .083, d / 2, .046, 1)
    with p.at(w / 2, 0, 0, rz=90):
        p.box(.1, .008, .095, mat("#FFC21A"), 0, -.002, .002, b=.002)
        for z in (.02, .04, .06, .08):
            p.box(.1, .003, .002, mat(INK), 0, -.007, z, b=.0005)
    with p.at(-w / 2 - .04, d * .22, 0):
        p.lathe([(.034, -.02), (.03, .05), (.022, .33), (.026, .335), (.026, .35), (.018, .35)], mat(wall, "brick"), 18)
        p.lathe([(.0245, .27), (.0245, .30)], W, 18)
    return p.mesh("factory")


@part
def clocktower(wall="#B9482F", h=.46):
    p = Part()
    B, W, G, K = mat(wall, "brick"), mat(WHITE), mat("#2FA98C", "plain", rough=.45), mat(INK)
    s = .13
    p.box(s + .05, s + .05, .03, mat("#D9D2C8", "stone"), 0, 0, -.018, b=.004)
    p.box(s, s, h, B, 0, 0, .01, b=.002)
    for x in (-1, 1):
        for y in (-1, 1):
            p.box(.018, .018, h, W, x * s * .47, y * s * .47, .01, b=.002)
    for z in (h * .33, h * .68, h):
        p.box(s + .024, s + .024, .012, W, 0, 0, z, b=.003)
    # clock storey
    p.box(s + .01, s + .01, .11, B, 0, 0, h + .012, b=.002)
    for a in (0, 90, 180, 270):
        with p.at(rz=a):
            with p.at(0, -(s + .01) / 2 - .002, h + .068, rx=90):
                p.cyl(.044, .008, K, n=28)
                p.cyl(.039, .011, W, n=28)
                for i in range(12):
                    t = TAU * i / 12
                    p.box(.0035, .008, .002, K, math.sin(t) * .031, math.cos(t) * .031, .011, b=.0002, rz=-math.degrees(t))
                p.rod((0, 0, .013), (.014, .014, .013), .005, K, .002)
                p.rod((0, 0, .0145), (-.009, .027, .0145), .004, K, .002)
                p.cyl(.004, .017, mat(PINK), n=8)
            for z in (.05, h * .42, h * .76):
                window(p, .03, .06 if z > .1 else .05, 0, -s / 2, z)
    p.box(s + .036, s + .036, .014, W, 0, 0, h + .122, b=.004)
    q = s / 2 + .012
    v = [(-q, -q, 0), (q, -q, 0), (q, q, 0), (-q, q, 0), (-.03, -.03, .07), (.03, -.03, .07), (.03, .03, .07), (-.03, .03, .07), (0, 0, .19)]
    with p.at(0, 0, h + .136):
        p.add(v, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 8), (5, 6, 8), (6, 7, 8), (7, 4, 8)], G)
        p.cyl(.003, .06, mat("#FFC21A", "metal"), 0, 0, .18, 8)
        p.ball(.009, mat("#FFC21A", "metal"), 0, 0, .215, 10)
    return p.mesh("clocktower")


@part
def towercrane(color="#FF6B3D", h=.56, jib=.42, hook=.2):
    p = Part()
    C, D, W = mat(color), mat(INK), mat(WHITE)
    p.box(.13, .13, .024, mat("#CFC8BE", "stone"), 0, 0, -.012, b=.004)
    for x, y in ((-.045, -.045), (.045, -.045), (.045, .045), (-.045, .045)):
        p.box(.03, .03, .016, W, x, y, .012, b=.002)
    p.truss((0, 0, .01), (0, 0, h), .046, 11, .0055, C, up=(0, 1, 0))
    p.cyl(.036, .012, D, 0, 0, h, 16)
    p.box(.05, .05, .05, C, 0, 0, h + .012, b=.004)
    with p.at(.012, -.04, h + .004):
        p.box(.046, .04, .05, W, b=.005)
        p.box(.036, .004, .028, mat(GLASS, "glass"), 0, -.02, .014, b=.001)
        p.box(.004, .03, .028, mat(GLASS, "glass"), .0235, 0, .014, b=.001)
    p.truss((0, 0, h + .062), (0, 0, h + .14), .03, 2, .005, C, up=(0, 1, 0))
    p.truss((.02, 0, h + .05), (jib, 0, h + .05), .032, 12, .0045, C)
    p.truss((-.02, 0, h + .05), (-.17, 0, h + .05), .032, 4, .0045, C)
    p.box(.05, .05, .046, mat("#8C8698", "stone"), -.15, 0, h + .004, b=.004)
    for x in (jib * .72, -.15):
        p.rod((0, 0, h + .145), (x, 0, h + .07), .0028, D)
    x = jib * .66
    p.box(.034, .03, .01, D, x, 0, h + .024, b=.002)
    for dx in (-.007, .007):
        p.rod((x + dx, 0, h + .026), (x + dx, 0, h + .03 - hook), .0018, D)
    p.box(.022, .01, .016, C, x, 0, h + .016 - hook, b=.002)
    return p.mesh("towercrane")


@part
def ship():
    """a hull on the slipway: planked at the stern, still open ribs at the bow"""
    p = Part()
    W, R, K, D = mat("#D9A05B", "wood"), mat("#B9482F"), mat("#2D3A66"), mat("#A5713F", "wood")
    L = .58

    def half(t, u):
        """t along the ship 0..1, u from the keel 0 to the rail 1"""
        full = math.sin(math.pi * min(1, .16 + .84 * (1 - t) ** .9 if t > .5 else .55 + t * .9) * .5) if t > .5 else .62 + .38 * math.sin(math.pi * t)
        wid = .088 * full * (1 - .55 * max(0, 1 - u) ** 2.2)
        z = .035 + u * (.115 + .05 * abs(t - .45) ** 1.6)
        return wid, z

    xs = lambda t: -L / 2 + L * t + 0
    n, k = 26, 8
    # planking
    for s in (-1, 1):
        for lv in range(k):
            top = 1.0 if lv < 5 else .62 if lv < 7 else .4
            v = []
            for i in range(n + 1):
                t = top * i / n
                for u in (lv / k + .004, (lv + 1) / k - .006):
                    w, z = half(t, u)
                    v.append((xs(t), s * w, z))
            p.add(v, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)], R if lv < 3 else W)
    # ribs
    for i in range(15):
        t = .04 + .93 * i / 14
        pts = [(xs(t), -half(t, u)[0] * .97, half(t, u)[1]) for u in np.linspace(1.06, 0, 7)] + [(xs(t), half(t, u)[0] * .97, half(t, u)[1]) for u in np.linspace(0, 1.06, 7)]
        p.tube(pts, .0042, D, 6)
    p.rod((xs(0), 0, .034), (xs(1.0), 0, .034), .012, D)
    p.rod((xs(1.0), 0, .03), (xs(1.05), 0, .215), .011, D)
    # deck, wheelhouse and funnel at the stern
    deck = Polygon([(xs(t), -half(t, 1)[0] * .95) for t in np.linspace(.01, .6, 12)] + [(xs(t), half(t, 1)[0] * .95) for t in np.linspace(.6, .01, 12)])
    p.slab(deck, .006, W, z=.143, base=0)
    p.box(.11, .1, .05, mat(WHITE), xs(.2), 0, .15, b=.004)
    p.box(.08, .084, .045, mat(WHITE), xs(.19), 0, .2, b=.004)
    p.box(.1, .1, .007, K, xs(.19), 0, .245, b=.002)
    for y in (-.026, 0, .026):
        p.box(.004, .02, .022, mat(GLASS, "glass"), xs(.19) + .041, y, .213, b=.001)
    for s in (-1, 1):
        for x in (-.024, 0, .024):
            p.box(.018, .004, .022, mat(GLASS, "glass"), xs(.19) + x, s * .043, .213, b=.001)
        for x in (-.034, -.008, .02):
            with p.at(xs(.2) + x, s * .051, .176, rx=90):
                p.cyl(.008, .004, mat(GLASS, "glass"), n=12, z=-.002)
    with p.at(xs(.13), 0, .25):
        p.lathe([(.019, 0), (.017, .06), (.013, .06)], mat("#FFC21A"), 16)
        p.lathe([(.0185, .036), (.0182, .048)], K, 16)
    # cradle and scaffold with planks
    for t in (.1, .3, .5, .7, .88):
        w = half(t, .3)[0]
        p.box(.02, .2, .03, D, xs(t), 0, 0, b=.002)
        for s in (-1, 1):
            p.rod((xs(t), s * .09, .02), (xs(t), s * (w + .006), half(t, .34)[1]), .01, D)
    Y = mat("#FFC21A")
    for s in (-1, 1):
        y = s * .128
        for x in np.linspace(-L / 2 + .06, L / 2, 6):
            for q in (0, s * .036):
                p.rod((x, y + q, 0), (x, y + q, .19), .0045, Y)
            p.rod((x, y, .115), (x, y + s * .036, .115), .004, Y)
        for z in (.06, .115):
            p.box(L - .05, .034, .005, W, .03, y + s * .018, z, b=.001)
        for z in (.15, .185):
            p.rod((-L / 2 + .06, y + s * .036, z), (L / 2, y + s * .036, z), .0035, Y)
    for x, y, z, ps, tp in ((-.1, -.146, .12, "carry", 1), (.07, -.146, .12, "point", 4), (.2, .146, .12, "wave", 3), (.13, 0, .1, "carry", 0)):
        with p.at(x, y, z, rz=90 if y == 0 else 180 if y < 0 else 0, s=.92):
            body(p, ps, TOPS[tp], LEGS[tp % 5], tp, tp)
            p.lathe([(.0158, .0985), (.0148, .108), (.009, .1145), (1e-6, .1155)], mat("#FFC21A"), 12)
    return p.mesh("ship", 1.0)


@part
def conveyor(n=9, belt="#2A2150"):
    """belt with parcels that runs through two machines"""
    p = Part()
    L = .74
    G, K, W, Y, T = mat("#8C93B5", "metal"), mat(belt, rough=.6), mat(WHITE), mat("#FFC21A"), mat("#2FA98C")
    p.box(L, .062, .012, K, 0, 0, .06, b=.004, div=16)
    for s in (-1, 1):
        p.box(L, .008, .022, Y, 0, s * .036, .055, b=.002, div=16)
    for x in np.linspace(-L / 2 + .02, L / 2 - .02, 9):
        for s in (-1, 1):
            p.box(.01, .008, .06, G, x, s * .034, -.004, b=.001)
        with p.at(x, -.04, .062, rx=-90):
            p.cyl(.008, .004, W, n=10)
    for x, c in ((-.13, "#F6F4F2"), (.17, "#2FA98C")):
        m = mat(c)
        p.box(.13, .15, .15, m, x, 0, 0, b=.006)
        for s in (-1, 1):
            p.box(.005, .07, .06, mat(INK), x + s * .064, 0, .068, b=.002)
        p.box(.14, .16, .012, mat(INK), x, 0, .148, b=.004)
        p.box(.07, .006, .04, mat("#8FF0D2", "glow", emit=1.6), x - .015, -.076, .09, b=.002)
        for i, c2 in enumerate((PINK, "#FFC21A", "#7CC6FF")):
            with p.at(x + .04, -.075, .095 + i * .014, rx=90):
                p.cyl(.005, .005, mat(c2, "glow", emit=.8), n=10)
        p.cyl(.013, .04, mat(PINK), x + .03, .03, .158, 14)
    p.cyl(.008, .05, G, -.15, .02, .158, 10)
    g = np.random.default_rng(3)
    for i, x in enumerate(np.linspace(-L / 2 + .035, L / 2 - .04, n)):
        if abs(x + .13) < .07 or abs(x - .17) < .07:
            continue
        c = ("#D9A05B", "#D9A05B", PINK, "#7CC6FF", "#D9A05B", "#FFC21A")[i % 6]
        s = g.uniform(.038, .05)
        with p.at(x, 0, .072, rz=g.uniform(-14, 14)):
            p.box(s, s, s * .82, mat(c, "wood") if c == "#D9A05B" else mat(c), b=.0025)
            p.box(s * 1.01, .009, s * .83, W, b=.0025)
    return p.mesh("conveyor", 1.0)


@part
def rack(n=5, levels=4):
    """high-bay shelf with labelled boxes"""
    p = Part()
    w = .075
    C, W = mat("#2F7BEA"), mat("#D9A05B", "wood")
    lvl = .075
    for i in range(n + 1):
        x = (i - n / 2) * w
        for y in (-.034, .034):
            p.box(.007, .007, levels * lvl + .03, C, x, y, -.01, b=.001)
        for z in range(levels):
            p.rod((x, -.034, .02 + z * lvl), (x, .034, .02 + z * lvl + lvl * .7), .003, C)
    g = np.random.default_rng(5)
    for z in range(levels):
        for y in (-.034, .034):
            p.box(n * w + .008, .007, .009, mat("#FF6B3D"), 0, y, .016 + z * lvl, b=.001, div=n * 2)
        p.box(n * w, .062, .004, mat("#CBD0E4"), 0, 0, .024 + z * lvl, b=.001, div=n * 2)
        for i in range(n):
            if g.random() < .12:
                continue
            x = (i - n / 2 + .5) * w
            c = ("#D9A05B", "#E3B36F", "#F6F4F2", "#2FA98C", "#FFC21A", PINK, "#B9482F")[g.integers(7)]
            m = mat(c, "wood") if c in ("#D9A05B", "#E3B36F") else mat(c)
            if g.random() < .4:
                for dx in (-.016, .016):
                    p.box(.028, .05, g.uniform(.032, .05), m, x + dx, 0, .028 + z * lvl, b=.002)
            else:
                p.box(.058, .052, g.uniform(.036, .054), m, x, 0, .028 + z * lvl, b=.002)
            for s in (-1, 1):
                p.box(.022, .002, .013, mat(WHITE), x, s * .027, .038 + z * lvl, b=.0005)
    return p.mesh("rack", 1.0)


@part
def planboard(w=.24, h=.15, kind="plan"):
    """free-standing board: plan with lines and boxes, or notes in three columns"""
    p = Part()
    W, D, F = mat(WHITE, rough=.35), mat(INK), mat("#D9A05B", "wood")
    z = .06
    for s in (-1, 1):
        p.rod((s * w * .42, .02, 0), (s * w * .42, 0, z + h + .012), .009, F)
        p.rod((s * w * .42, -.03, 0), (s * w * .42, 0, z + h * .6), .008, F)
    p.box(w + .016, .01, h + .016, F, 0, 0, z - .008, b=.003)
    p.box(w, .008, h, W, 0, -.004, z, b=.002)
    y = -.009
    if kind == "plan":
        for i, (x0, x1, c) in enumerate(((-.44, -.1, "#2F7BEA"), (-.24, .12, "#FFC21A"), (-.02, .3, "#2FA98C"), (.14, .44, PINK))):
            p.box((x1 - x0) * w, .003, .016, mat(c), (x0 + x1) / 2 * w, y, z + h * (.76 - i * .19), b=.001)
        for i in range(6):
            p.box(.0014, .002, h * .82, mat("#C9C4DA"), (i / 5 - .5) * w * .88, y + .001, z + h * .08, b=.0003)
        for i, x in enumerate((-.1, .12, .3)):
            with p.at(x * w, y - .001, z + h * (.76 - i * .19) + .008, rx=90):
                p.cyl(.006, .003, D, n=4)
    else:
        for i in (-1, 1):
            p.box(.002, .002, h * .86, mat("#C9C4DA"), i * w / 6, y + .001, z + h * .06, b=.0003)
        g = np.random.default_rng(4)
        for c in range(3):
            p.box(w * .22, .002, .007, D, (c - 1) * w / 3, y + .001, z + h * .86, b=.0003)
            for r in range((4, 3, 2)[c]):
                for q in (-1, 1):
                    if g.random() < .8:
                        p.box(.026, .002, .023, mat(("#FFC21A", PINK, "#7CC6FF", "#6FD8A8", "#FF6B3D")[g.integers(5)]), (c - 1) * w / 3 + q * .0165, y, z + h * (.64 - r * .19), b=.0005, rz=0)
    return p.mesh(f"board-{kind}")


# ---------------------------------------------------------------- modern world
@part
def container(color="#FFC21A", w=.24, d=.105, h=.105, open_=True, lit=False, end="#F6F4F2"):
    """studio in a container: ribbed walls, a glazed front"""
    p = Part()
    C, W, D = mat(color, rough=.38), mat(end), mat(INK)
    p.box(w, d, h, C, b=.004)
    n = 15
    for s in ((1,) if open_ else (-1, 1)):
        for i in range(n):
            p.box(w / n * .5, .006, h - .02, C, -w / 2 + (i + .5) * w / n, s * d / 2, .01, b=.0015)
    for x in (-1, 1):
        for y in (-1, 1):
            p.box(.01, .01, h + .004, C, x * (w / 2 - .003), y * (d / 2 - .003), -.002, b=.002)
        with p.at(x * w / 2, 0, 0, rz=90 * x):
            for i in range(7):
                p.box(.006, .005, h - .02, C, (i - 3) * d / 7, 0, .01, b=.0015)
    if open_:
        G = mat("#FFB02E", "glow", emit=1.6) if lit else mat("#9FDCFF", "glass", rough=.08)
        p.box(w - .024, .006, h - .022, W, 0, -d / 2, .011, b=.002)
        for i in range(4):
            p.box((w - .036) / 4 - .005, .006, h - .034, G, (i - 1.5) * (w - .036) / 4, -d / 2 - .002, .017, b=.001)
    return p.mesh("container")


@part
def windmill(h=.5, r=.16, turn=12, color=WHITE):
    p = Part()
    W = mat(color, rough=.35)
    p.cyl(.03, .01, mat("#CFC8BE", "stone"), 0, 0, -.004, 18)
    p.lathe([(.0135, 0), (.0075, h)], W, 14)
    p.box(.022, .06, .024, W, 0, .004, h - .006, b=.006)
    with p.at(0, -.034, h + .006, rx=90):
        p.lathe([(.0135, -.004), (.0125, .01), (.006, .02), (1e-6, .022)], mat(PINK), 14)
        for k in range(3):
            with p.at(rz=turn + 120 * k):
                v = []
                for i in range(9):
                    t = i / 8
                    c = (.008 + .021 * math.sin(math.pi * min(1, t * 1.6 + .15)) * (1 - t) + .0035)
                    a = math.radians(24 * (1 - t))
                    y = .012 + t * (r - .012)
                    v += [(-c * .35 * math.cos(a), y, .008 - c * .35 * math.sin(a)), (c * .9 * math.cos(a), y, .008 + c * .9 * math.sin(a)), (0, y, .0125)]
                f = []
                for i in range(8):
                    q = 3 * i
                    f += [(q, q + 1, q + 4, q + 3), (q + 1, q + 2, q + 5, q + 4), (q + 2, q, q + 3, q + 5)]
                p.add(v, f + [(0, 2, 1), (24, 25, 26)], W)
    return p.mesh("windmill")


@part
def climbingwall(h=.3):
    p = Part()
    W, O, D = mat("#F6F4F2"), mat("#FF6B3D"), mat(INK)
    face = [(-.1, 0), (.1, 0), (.115, h * .45), (.07, h), (-.05, h * 1.06), (-.115, h * .55)]
    p.prism([(x, z) for x, z in face], .05, O, y=.03)
    # facets in lighter tones, slightly proud of the wall
    fac = [([(-.1, 0), (.0, 0), (-.02, h * .4), (-.115, h * .55)], "#FF8A4C"), ([(.0, 0), (.1, 0), (.115, h * .45), (-.02, h * .4)], "#F6F4F2"),
           ([(-.02, h * .4), (.115, h * .45), (.07, h), (-.0, h * .8)], "#FFB038"), ([(-.115, h * .55), (-.02, h * .4), (0, h * .8), (-.05, h * 1.06)], "#F6F4F2")]
    for q, c in fac:
        k = np.array(q)
        m = k.mean(0)
        p.prism((k - m) * .97 + m, .008, mat(c), y=.003)
    g = np.random.default_rng(8)
    for i in range(34):
        x, z = g.uniform(-.09, .09), g.uniform(.02, h * .96)
        with p.at(x, -.001, z, rx=90):
            p.ball(g.uniform(.0045, .0075), mat((PINK, "#2F7BEA", "#FFC21A", "#1FA77A", "#7B5BE0")[g.integers(5)]), n=8, sz=.7)
    for x, z, t, a in ((-.045, .13, 3, 0), (.04, .05, 1, 1)):
        with p.at(x, -.022, z, rz=180, s=.95):
            body(p, "climb", TOPS[t], LEGS[a], a, a + 1)
        p.tube([(x, -.02, z + .07), (x * .8, -.012, h * .7), (x * .5, 0, h * 1.02)], .0014, D, 5)
    p.slab(disc(.13, sx=1.15), .012, mat("#2F7BEA", rough=.8), y=-.07)
    return p.mesh("climbingwall", 1.0)


@part
def amphitheatre(n=3, seat="#D9A05B", floor="#F6F4F2", people=True, seed=2):
    """half circle of steps with an audience in front of a board"""
    p = Part()
    S = mat(seat, "wood")
    g = np.random.default_rng(seed)
    p.slab(disc(.105), .01, mat(floor, "stone"))
    for i in range(n):
        r0, r1 = .125 + i * .042, .125 + (i + 1) * .042
        a = np.radians(np.linspace(-8, 188, 40))
        ring = Polygon([(math.cos(t) * r0, math.sin(t) * r0) for t in a] + [(math.cos(t) * r1, math.sin(t) * r1) for t in a[::-1]])
        p.slab(ring, .024 * (i + 1), S if i % 2 == 0 else mat("#F6F4F2"), b=.003, s=.05)
        if people:
            for t in np.linspace(12, 168, 5 + i):
                if g.random() < .72:
                    r = r0 + .018
                    q = math.radians(t + g.uniform(-4, 4))
                    with p.at(math.cos(q) * r, math.sin(q) * r, .024 * (i + 1) - .012, rz=math.degrees(q) - 90, s=.95):
                        body(p, "sit" if g.random() < .8 else "cheer", TOPS[g.integers(len(TOPS))], LEGS[g.integers(5)], g.integers(4), g.integers(5), g.random() < .4)
    return p.mesh("amphitheatre", 1.0)


@part
def roundtable(n=6, deck="#D9A05B"):
    """people standing in a circle on a roof terrace with a string of lights"""
    p = Part()
    g = np.random.default_rng(6)
    for i in range(n):
        a = 360 * i / n
        with p.at(math.sin(math.radians(a)) * .062, -math.cos(math.radians(a)) * .062, 0, rz=a + 180, s=.97):
            body(p, ("talk", "stand", "point", "stand", "wave", "talk", "stand")[i % 7], TOPS[(i * 3) % 8], LEGS[i % 5], i, i + 1, i % 3 == 0)
    return p.mesh("circle")


@part
def parasol(c1=PINK, c2=WHITE):
    p = Part()
    p.cyl(.003, .14, mat(WHITE), n=8)
    n = 12
    for i in range(n):
        a, b = TAU * i / n, TAU * (i + 1) / n
        v = [(0, 0, .152)] + [(math.cos(t) * r, math.sin(t) * r, z) for r, z in ((.04, .142), (.075, .122)) for t in (a, b)]
        p.add(v, [(0, 1, 2), (1, 3, 4, 2)], mat(c1 if i % 2 else c2, rough=.7))
    p.cyl(.02, .006, mat(INK), n=12)
    return p.mesh("parasol")


@part
def solar(n=3):
    p = Part()
    for i in range(n):
        with p.at((i - (n - 1) / 2) * .075, 0, 0):
            p.rod((0, .012, 0), (0, .012, .035), .006, mat(WHITE))
            with p.at(0, 0, .034, rx=-28):
                p.box(.066, .07, .006, mat(WHITE), 0, 0, 0, b=.001)
                for a in (-1, 0, 1):
                    for b in (-1, 0, 1):
                        p.box(.019, .02, .003, mat("#1F3E8F", "glass"), a * .0205, b * .0215, .0048, b=.0005)
    return p.mesh("solar", 1.0)


@part
def bike(c=PINK):
    p = Part()
    D = mat(INK)
    for x in (-.024, .024):
        t = np.linspace(0, TAU, 18, endpoint=False)
        p.tube([(x + math.cos(a) * .0165, 0, .019 + math.sin(a) * .0165) for a in t], .0022, D, 5, closed=True)
    M = mat(c)
    for a, b in (((-.024, 0, .019), (-.008, 0, .046)), ((-.008, 0, .046), (.017, 0, .043)), ((-.004, 0, .02), (.017, 0, .043)), ((.024, 0, .019), (.015, 0, .053)), ((-.024, 0, .019), (-.004, 0, .02)), ((-.004, 0, .02), (-.01, 0, .054))):
        p.tube([a, b], .0021, M, 6)
    p.box(.016, .008, .004, D, -.01, 0, .054, b=.001)
    p.rod((.014, -.013, .054), (.014, .013, .054), .003, D)
    with p.at(-.006, 0, .021, rz=90, s=.86):
        body(p, "sit", TOPS[1], LEGS[1], 2, 3)
    return p.mesh("bike")


# ---------------------------------------------------------------- hybrid world
@part
def bridge(length=.46, rise=.1, w=.09):
    """starts as a brick arch and ends as a white suspended deck"""
    p = Part()
    B, S, W, K = mat("#B9482F", "brick", scale=30), mat("#E9D9C8", "stone"), mat(WHITE), mat(INK)
    L = length
    h = lambda x: rise * (1 - (2 * x / L) ** 2)
    xs = np.linspace(-L / 2, 0, 15)
    # brick half: a wall with an arch cut out
    arch = [(x, max(-.03, h(x) - .03 - .32 * (abs(x + .085) / .085) ** 2 * .3)) for x in np.linspace(-.165, -.005, 15)]
    poly = [(x, h(x)) for x in xs] + [(0, -.02)] + [(-.012, -.02)] + [(-.012 - .15 * (1 - math.cos(a)) / 2 - 0, -.02 + (h(-.085) + .0) * math.sin(a)) for a in np.linspace(0, math.pi, 17)] + [(-L / 2, -.03)]
    pg = Polygon(poly).buffer(0)
    for y in (-w / 2, w / 2):
        p.prism(np.array(pg.exterior.coords)[:-1] if pg.geom_type == "Polygon" else np.array(max(pg.geoms, key=lambda q: q.area).exterior.coords)[:-1], .02, B, y=y)
    # vault and deck
    v, f = [], []
    t = np.linspace(0, math.pi, 17)
    for a in t:
        x, z = -.012 - .15 * (1 - math.cos(a)) / 2, -.02 + h(-.085) * math.sin(a)
        v += [(x, -w / 2, z), (x, w / 2, z)]
    p.add(v, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(16)], S)

    def deck(x0, x1, m, th, ww, n=14, dz=0):
        X = np.linspace(x0, x1, n)
        v = [(x, s * ww / 2, h(x) + dz + e) for x in X for s, e in ((-1, -th), (1, -th), (1, 0), (-1, 0))]
        f = [(4 * i + a, 4 * i + (a + 1) % 4, 4 * i + 4 + (a + 1) % 4, 4 * i + 4 + a) for i in range(n - 1) for a in range(4)] + [(0, 1, 2, 3), (4 * n - 4, 4 * n - 3, 4 * n - 2, 4 * n - 1)]
        p.add(v, f, m)

    deck(-L / 2, .004, S, .016, w, dz=.006)
    deck(0, L / 2, W, .012, w, dz=.008)
    deck(-L / 2, L / 2, mat("#D9A05B", "wood"), .004, w - .034, 24, dz=.0105)
    for s in (-1, 1):
        for x in np.linspace(-L / 2 + .01, -.01, 9):
            p.box(.012, .012, .024, S, x, s * w * .46, h(x) + .004, b=.002)
        X = np.linspace(-L / 2 + .01, -.005, 12)
        p.tube([(x, s * w * .46, h(x) + .03) for x in X], .0062, S, 6)
        # pylon and cables
        p.rod((.06, s * w * .53, -.05), (.05, s * w * .3, .3), .012, W)
        for x in np.linspace(.09, L / 2 - .006, 7):
            p.rod((.052, s * w * .33, .285 - (x - .09) * .25), (x, s * w * .47, h(x) + .006), .0022, W)
        for x in np.linspace(.004, .05, 2):
            p.rod((.052, s * w * .33, .27), (x - .02, s * w * .47, h(x) + .006), .0022, W)
        X = np.linspace(.0, L / 2, 12)
        p.tube([(x, s * w * .48, h(x) + .032) for x in X], .002, K, 5)
        for x in X[1:]:
            p.rod((x, s * w * .48, h(x)), (x, s * w * .48, h(x) + .032), .002, K)
    p.rod((.05, -w * .32, .296), (.05, w * .32, .296), .014, mat(PINK))
    for x, y, ps, i, rz in ((-.13, .012, "walk", 1, 90), (-.02, -.012, "walk", 4, -90), (.1, .01, "walk", 0, 90), (.16, -.012, "wave", 3, -60)):
        with p.at(x, y, h(x) + .011, rz=rz, s=.88):
            body(p, ps, TOPS[i], LEGS[i % 5], i, i)
    return p.mesh("bridge", 1.0)


@part
def footbridge(length=.4, w=.05, color="#FF6B3D"):
    p = Part()
    C, W = mat(color), mat("#D9A05B", "wood")
    h = lambda x: .05 + .03 * math.cos(math.pi * x / length)
    X = np.linspace(-length / 2, length / 2, 21)
    for a, b in zip(X[:-1], X[1:]):
        p.box((b - a) * .82, w, .006, W, (a + b) / 2, 0, h((a + b) / 2), b=.001)
    for s in (-1, 1):
        p.tube([(x, s * w * .5, h(x)) for x in X], .0045, C, 6)
        p.tube([(x, s * w * .5, h(x) + .036) for x in X], .003, C, 6)
        for x in X[::2]:
            p.rod((x, s * w * .5, h(x)), (x, s * w * .5, h(x) + .036), .003, C)
    for x in (-length * .22, length * .22):
        for s in (-1, 1):
            p.rod((x, s * w * .35, -.05), (x, s * w * .5, h(x)), .008, C)
    for x, i in ((-.06, 5), (.05, 2)):
        with p.at(x, 0, h(x) + .006, rz=90, s=.88):
            body(p, "walk", TOPS[i], LEGS[i % 5], i, i)
    return p.mesh("footbridge", 1.0)


def gear(p, r, m, n=12, t=.022, hole=.35, x=0, y=0, z=0, turn=0):
    """gear wheel in the x-z plane"""
    pts = []
    for i in range(n):
        for k, q in ((-.30, .87), (-.17, 1.0), (.17, 1.0), (.30, .87)):
            a = TAU * (i + k) / n + math.radians(turn)
            pts.append((math.sin(a) * r * q, math.cos(a) * r * q))
    P = Polygon(pts).difference(disc(r * hole)).difference(unary_union([disc(r * .13, math.sin(a) * r * .6, math.cos(a) * r * .6) for a in np.linspace(0, TAU, 6)[:-1]]) if hole < .3 else Polygon())
    with p.at(x, y + t / 2, z, rx=90):
        p.slab(P, t, m, b=.003, s=.2, base=0)


@part
def gears():
    """tool chain: wooden and coloured wheels that drive each other, with a belt to a modern machine"""
    p = Part()
    W, O, T, K, D = mat("#D9A05B", "wood"), mat("#FF6B3D"), mat("#2F7BEA"), mat(INK), mat("#A5713F", "wood")
    p.slab(rounded(.42, .16, .03), .014, mat(WHITE, "stone"))
    for x, h in ((-.1, .13), (.055, .19), (.155, .1)):
        for y in (-.03, .03):
            p.rod((x - .02, y, 0), (x, y, h + .01), .008, D)
            p.rod((x + .02, y, 0), (x, y, h + .01), .008, D)
    gear(p, .098, W, 14, .026, .2, -.1, 0, .13)
    gear(p, .078, O, 11, .026, .2, .055, 0, .19, turn=16)
    gear(p, .056, T, 8, .026, .25, .147, 0, .098, turn=9)
    for x, z in ((-.1, .13), (.055, .19), (.147, .098)):
        with p.at(x, .04, z, rx=90):
            p.cyl(.011, .08, K, n=12)
            p.cyl(.017, .01, mat(PINK), 0, 0, .03, 12)
    with p.at(-.1, -.036, .13, rx=90):
        p.rod((0, 0, .008), (.05, .03, .008), .008, K)
        p.cyl(.007, .034, mat(PINK), .05, .03, .006, 10)
    with p.at(-.075, -.085, .012, rz=170):
        body(p, "carry", TOPS[1], LEGS[1], 0, 0)
    with p.at(.09, -.08, .012, rz=200):
        body(p, "point", TOPS[2], LEGS[3], 1, 2, True)
    return p.mesh("gears", 1.0)


@part
def scaffold():
    """people carry a beam towards the unfinished end of a footbridge"""
    p = Part()
    Y, W, B = mat("#FFC21A"), mat("#D9A05B", "wood"), mat("#FF6B3D")
    for x in (-.03, .05, .13):
        for y in (-.035, .035):
            p.rod((x, y, 0), (x, y, .16), .006, Y)
        p.rod((x, -.035, .08), (x, .035, .08), .005, Y)
        p.rod((x, -.035, .15), (x, .035, .15), .005, Y)
    for z in (.082, .152):
        p.box(.2, .066, .006, W, .05, 0, z, b=.001)
    for y in (-.035, .035):
        p.rod((-.03, y, .02), (.05, y, .14), .004, Y)
        p.rod((.05, y, .14), (.13, y, .02), .004, Y)
    p.truss((-.02, 0, .172), (.24, 0, .172), .024, 6, .004, B)
    with p.at(.02, 0, .158, rz=90, s=.9):
        body(p, "point", TOPS[6], LEGS[0], 2, 1)
        p.lathe([(.0158, .0985), (.0148, .108), (.009, .1145), (1e-6, .1155)], mat("#FFC21A"), 12)
    # the beam on two shoulders
    p.box(.24, .014, .012, W, -.06, -.09, .088, b=.002)
    for x, i in ((-.15, 0), (.03, 3)):
        with p.at(x, -.078, 0, rz=90):
            body(p, "walk", TOPS[i], LEGS[i], i, i + 1)
            p.lathe([(.0158, .0985), (.0148, .108), (.009, .1145), (1e-6, .1155)], mat("#FFC21A"), 12)
    return p.mesh("scaffold", 1.0)


@part
def boat(kind=0):
    p = Part()
    H = mat(("#B9482F", WHITE)[kind % 2])
    P = disc(.03, sx=2.0)
    p.slab(P, .02, H, b=.004, s=.05, base=-.012)
    p.slab(disc(.023, sx=2.0), .023, mat("#D9A05B", "wood"), b=.001, s=.05, base=0)
    if kind == 0:
        p.cyl(.0025, .13, mat("#8A5A36", "wood"), 0, 0, .02, 8)
        p.add([(0.004, 0, .035), (.045, .004, .037), (.004, 0, .14)], [(0, 1, 2)], mat(WHITE, rough=.8))
        p.add([(-.004, 0, .04), (-.034, .003, .041), (-.004, 0, .125)], [(0, 1, 2)], mat(PINK, rough=.8))
    else:
        p.box(.045, .03, .024, mat(GLASS, "glass"), -.006, 0, .02, b=.004)
        p.box(.052, .036, .005, mat("#FF6B3D"), -.006, 0, .044, b=.002)
    return p.mesh("boat")


@part
def modernhouse(kind=0, lit=0):
    """white volumes with large panes and a coloured core"""
    p = Part()
    W, G = mat(WHITE, rough=.35), mat("#FFB02E", "glow", emit=1.6) if lit else mat("#7FC4EE", "glass", rough=.08)
    A = mat(("#2F7BEA", "#FFC21A", "#FF6B3D", "#7B5BE0")[kind % 4])
    if kind % 3 == 0:
        for i, (w, d, x) in enumerate(((.2, .15, 0), (.17, .14, .02), (.19, .13, -.015))):
            z = i * .095
            p.box(w, d, .012, W, x, 0, z, b=.003)
            p.box(w - .02, d - .024, .078, G, x, 0, z + .012, b=.002)
            for a in np.linspace(-w / 2 + .012, w / 2 - .012, 5):
                for s in (-1, 1):
                    p.box(.005, .005, .08, W, x + a, s * (d / 2 - .012), z + .01, b=.001)
        p.box(.205, .14, .012, W, -.01, 0, .285, b=.003)
        p.box(.05, .16, .33, A, -.05, .012, 0, b=.004)
        for x in (.0, .035, .065):
            p.ball(.017, mat("#3FA163", "flock"), x, 0, .305, 12)
    elif kind % 3 == 1:
        p.lathe([(.088, 0), (.088, .012)], W, 30)
        for i in range(3):
            z = .012 + i * .09
            p.lathe([(.076, z), (.076, z + .078)], G, 30)
            p.lathe([(.076, z + .078), (.09, z + .08), (.09, z + .09), (.076, z + .09)], W if i != 1 else A, 30)
            for k in range(15):
                a = TAU * k / 15
                p.box(.004, .004, .08, W, math.cos(a) * .078, math.sin(a) * .078, z, b=.0008)
        p.lathe([(.09, .28), (.09, .286), (.02, .3), (1e-6, .3)], W, 30)
        p.cyl(.004, .07, mat(PINK), 0, 0, .3, 8)
    else:
        # hall with a curved roof
        n = 9
        X = np.linspace(-.12, .12, n)
        zt = lambda x: .1 + .055 * math.sin((x + .12) / .24 * math.pi * 1.15)
        for s in (-1, 1):
            p.prism([(x, zt(x)) for x in X] + [(.12, 0), (-.12, 0)], .008, G, y=s * .07)
            for x in X:
                p.box(.005, .012, zt(x), W, x, s * .07, 0, b=.001)
        v = [(x * 1.08, y, zt(x) + e) for x in X for y, e in ((-.088, 0), (.088, 0), (.088, .012), (-.088, .012))]
        p.add(v, [(4 * i + a, 4 * i + (a + 1) % 4, 4 * i + 4 + (a + 1) % 4, 4 * i + 4 + a) for i in range(n - 1) for a in range(4)] + [(0, 1, 2, 3), (4 * n - 4, 4 * n - 3, 4 * n - 2, 4 * n - 1)], A)
    return p.mesh(f"modern-{kind}")


# ---------------------------------------------------------------- next world
@part
def observatory():
    p = Part()
    W, D, S, P = mat("#F6F4F2", rough=.3), mat("#2A2150"), mat("#8E86B8", "metal"), mat(PINK)
    p.lathe([(.17, -.02), (.17, .014), (.16, .02)], mat("#6C5FC4", "stone"), 40)
    p.lathe([(.135, .015), (.135, .13), (.142, .133), (.142, .147), (.13, .15)], W, 40)
    for k in range(12):
        a = 30 * k + 15
        with p.at(rz=a):
            p.box(.03, .01, .07, mat("#FFAE2B", "glow", emit=1.9) if k % 3 else D, 0, -.134, .04, b=.002)
    # dome with an open slit
    n, k = 36, 10
    v, f = [], []
    for i in range(k + 1):
        e = math.pi / 2 * i / k
        for j in range(n):
            a = TAU * j / n
            v.append((math.cos(a) * math.cos(e) * .13, math.sin(a) * math.cos(e) * .13, .148 + math.sin(e) * .13))
    for i in range(k):
        for j in range(n):
            a = (j + .5) / n * 360
            if 256 < a < 284 and i < k - 1:
                continue
            f.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
    p.add(v, f, W)
    for s in (-1, 1):
        t = np.linspace(0, math.pi * .52, 12)
        p.tube([(s * .032, -math.cos(e) * .13, .149 + math.sin(e) * .132) for e in t], .0045, P, 6)
    p.lathe([(.1, .15), (.1, .152)], D, 30)
    # telescope looks out of the slit
    q = np.array([0, -.72, .69])
    a, b = np.array([0, .03, .19]), np.array([0, .03, .19]) + q * .2
    p.tube([a, a + q * .1, a + q * .1001, b], .021, S, 16)
    p.tube([a + q * .1, b + q * .02], .027, W, 16)
    p.tube([b + q * .012, b + q * .024], .0285, P, 16)
    p.tube([b + q * .0205, b + q * .0225], .023, mat("#7DF3E1", "glow", emit=2.5), 16)
    p.rod((0, .02, .15), (0, .03, .19), .022, S)
    with p.at(.1, -.155, .012, rz=200):
        body(p, "point", TOPS[1], LEGS[0], 1, 3)
    return p.mesh("observatory", 1.0)


@part
def dish(r=.075):
    p = Part()
    W, S = mat("#F6F4F2", rough=.3), mat("#8E86B8", "metal")
    p.cyl(.034, .016, mat("#6C5FC4", "stone"), 0, 0, -.004, 20)
    p.lathe([(.017, 0), (.011, .09)], W, 14)
    with p.at(0, 0, .1, rx=52):
        p.lathe([(r * t, .32 * r * t * t) for t in np.linspace(.001, 1, 8)] + [(r * .97, .32 * r + .004)] + [(r * t * .97, .32 * r * t * t + .005) for t in np.linspace(.95, .001, 7)], W, 28)
        for k in range(3):
            a = TAU * k / 3
            p.rod((math.cos(a) * r * .8, math.sin(a) * r * .8, r * .22), (0, 0, r * .95), .003, S)
        p.ball(.009, mat(PINK, "glow", emit=3), 0, 0, r * .97, 10)
    return p.mesh("dish")


@part
def mast(h=.42):
    p = Part()
    S = mat(WHITE)
    p.truss((0, 0, 0), (0, 0, h), .03, 9, .0045, S, up=(0, 1, 0))
    p.cyl(.003, .08, S, 0, 0, h, 6)
    p.ball(.0085, mat(PINK, "glow", emit=6), 0, 0, h + .085, 10)
    for z in (h * .55, h * .8):
        for a in (0, 120, 240):
            with p.at(0, 0, z, rz=a):
                p.box(.014, .007, .045, mat("#D9D3F2"), 0, -.026, 0, b=.002)
    return p.mesh("mast")


@part
def pavilion(kind=0):
    """office pavilion, open to the front, warm light: people and robots share the work"""
    p = Part()
    W, D, F = mat("#F6F4F2", rough=.35), mat("#3B3178"), mat("#D9A05B", "wood")
    w, d, h = .34, .19, .13
    p.box(w, d, .014, mat("#6C5FC4", "stone"), 0, 0, -.006, b=.004, div=6)
    p.box(w - .02, d - .02, .004, F, 0, 0, .008, b=.001, div=6)
    p.box(w - .01, .008, h, D, 0, d / 2 - .012, .01, b=.002)
    for s in (-1, 1):
        p.box(.008, d - .03, h, W, s * (w / 2 - .01), 0, .01, b=.002)
        p.rod((s * (w / 2 - .012), -d / 2 + .012, .01), (s * (w / 2 - .012), -d / 2 + .012, h + .01), .007, W)
    # open roof: a frame with a string of light, so the work below can be seen
    for y in (-d / 2 + .012, d / 2 - .012):
        p.box(w + .01, .012, .012, W, 0, y, h + .008, b=.002, div=6)
    for x in (-w / 2 + .01, -.06, .06, w / 2 - .01):
        p.box(.012, d - .01, .012, W, x, 0, h + .008, b=.002)
    for x in np.linspace(-w * .42, w * .42, 9):
        p.ball(.0085, mat("#FFB52E", "glow", emit=2.2), x, -d / 2 + .012, h + .002, 8)
    p.box(.06, .004, .04, mat("#4FE3CF", "glow", emit=1.3), .1, d / 2 - .018, .075, b=.001)
    G = mat("#4FE3CF", "glow", emit=1.3)
    if kind == 0:
        # desk with a person who gives a robot the paperwork
        p.box(.1, .046, .006, F, -.09, .0, .05, b=.002)
        for x in (-.13, -.05):
            p.box(.006, .04, .042, D, x, 0, .01, b=.001)
        p.box(.044, .004, .03, D, -.09, .008, .062, b=.001)
        p.box(.039, .002, .025, G, -.09, .005, .0645, b=.0005)
        with p.at(-.09, .05, .012, rz=0, s=.95):
            body(p, "sit", TOPS[1], LEGS[0], 0, 1, True)
        p.box(.03, .026, .03, D, -.09, .056, .01, b=.003)
        for i in range(4):
            p.box(.05, .018, .003, mat(("#FFC21A", PINK, "#7CC6FF", WHITE)[i]), .11, .07, .03 + i * .024, b=.0005)
            p.box(.06, .03, .004, F, .11, .066, .026 + i * .024, b=.001)
        with p.at(.055, -.012, .012, rz=60):
            robot_body(p, "carry")
            p.box(.034, .026, .026, mat("#D9A05B", "wood"), 0, -.038, .032, b=.002)
        with p.at(-.02, -.05, .012, rz=-60, s=.95):
            body(p, "talk", TOPS[4], LEGS[1], 2, 0)
    else:
        # laboratory bench with glowing plants
        p.box(.24, .044, .006, W, 0, .045, .052, b=.002)
        for x in (-.11, 0, .11):
            p.box(.006, .04, .044, D, x, .045, .01, b=.001)
        for i, x in enumerate((-.095, -.055, -.015, .03, .075)):
            p.cyl(.012, .014, mat((PINK, "#FFC21A", "#7CC6FF")[i % 3]), x, .045, .058, 12)
            p.tube([(x, .045, .07), (x + .003, .045, .092)], .002, mat("#2FA98C"), 5)
            p.ball(.0095, mat(("#55E08C", "#FFB52E")[i % 2], "glow", emit=2), x + .003, .045, .097, 10)
        with p.at(-.045, -.005, .012, rz=180):
            robot_body(p, "point")
        with p.at(.035, -.004, .012, rz=165, s=.97):
            body(p, "talk", TOPS[2], LEGS[1], 1, 0, True)
        with p.at(.11, -.03, .012, rz=130, s=.97):
            body(p, "stand", TOPS[6], LEGS[3], 3, 1)
    return p.mesh(f"pavilion-{kind}", 1.0)


@part
def class_(seed=0):
    """team around a glowing table, robots among them"""
    p = Part()
    D, W = mat("#3B3178"), mat("#F6F4F2")
    p.slab(disc(.15), .012, mat("#6C5FC4", "stone"))
    p.cyl(.02, .05, D, 0, 0, .01, 14, r2=.014)
    p.cyl(.06, .008, W, 0, 0, .058, 28)
    p.cyl(.05, .003, mat("#4FE3CF", "glow", emit=1.5), 0, 0, .0655, 28)
    # hologram: rings above the table
    for r, z in ((.034, .1), (.022, .118), (.012, .134)):
        t = np.linspace(0, TAU, 24, endpoint=False)
        p.tube([(math.cos(a) * r, math.sin(a) * r, z) for a in t], .0022, mat("#4FE3CF" if r != .022 else "#FF6CC4", "glow", emit=2.2), 5, closed=True)
    n = 7
    for i in range(n):
        a = 360 * i / n + 12
        with p.at(math.sin(math.radians(a)) * .098, -math.cos(math.radians(a)) * .098, .012, rz=a + 180):
            if i in (2, 5):
                robot_body(p, "point" if i == 2 else "wave")
            else:
                body(p, ("talk", "stand", "", "point", "talk", "", "wave")[i], TOPS[(i * 3 + 1) % 8], LEGS[i % 5], i, i + 2, i % 2 == 0)
    return p.mesh("class", 1.0)


@part
def drone():
    """small freight drone with a parcel"""
    p = Part()
    W, D = mat("#F6F4F2", rough=.3), mat(INK)
    p.box(.034, .026, .012, W, b=.004)
    p.ball(.004, mat("#4FE3CF", "glow", emit=2.6), 0, -.014, .006, 8)
    for a in (45, 135, 225, 315):
        c, s_ = math.cos(math.radians(a)) * .036, math.sin(math.radians(a)) * .036
        p.rod((0, 0, .008), (c, s_, .01), .004, D)
        p.cyl(.017, .002, mat("#C9B9FF", rough=.2), c, s_, .013, 16, b=0)
        p.cyl(.003, .008, D, c, s_, .008, 6)
    p.box(.024, .022, .018, mat("#D9A05B", "wood"), 0, 0, -.02, b=.002)
    p.box(.0245, .005, .0185, mat(PINK), 0, 0, -.0202, b=.001)
    return p.mesh("drone")


@part
def nighthouse(kind=0):
    """rounded houses with bright windows"""
    p = Part()
    c = ("#5546B0", "#7B6BE0", "#F6F4F2", "#3FB5B0")[kind % 4]
    M, G, D = mat(c, rough=.4), mat("#FFAE2B", "glow", emit=1.9), mat("#2A2150")
    if kind % 3 == 0:
        p.lathe([(.082, -.02), (.082, .12), (.078, .15), (.062, .185), (.036, .205), (1e-6, .212)], M, 32)
        for z in (.034, .1):
            for k in range(7):
                if (k + int(z * 100)) % 4 == 0 and z > .05:
                    continue
                a = 360 * k / 7
                with p.at(rz=a + (25 if z > .05 else 0)):
                    p.box(.028, .008, .038, D if z < .05 and k == 0 else G, 0, -.0805, z, b=.003)
        p.cyl(.004, .05, mat(WHITE), .02, 0, .2, 6)
        p.ball(.006, mat(PINK, "glow", emit=5), .02, 0, .252, 8)
    elif kind % 3 == 1:
        p.box(.16, .13, .2, M, b=.018, z=-.01)
        p.box(.12, .1, .05, M, .01, 0, .188, b=.014)
        for s in (-1, 1):
            for z in (.032, .088, .142):
                for i, x in enumerate((-.045, 0, .045)):
                    if (i + int(z * 50) + (s > 0)) % 4 != 1:
                        p.box(.026, .006, .032, G, x, s * .0655, z, b=.003)
        with p.at(.08, 0, 0, rz=90):
            for z in (.045, .115):
                for x in (-.03, .03):
                    p.box(.022, .006, .034, G, x, -.0005, z, b=.003)
        with p.at(-.08, 0, 0, rz=-90):
            for z in (.045, .115):
                p.box(.06, .006, .034, G, 0, -.0005, z, b=.003)
    else:
        # greenhouse dome
        n = 10
        p.lathe([(.105, -.01), (.105, .014), (.098, .018)], mat(WHITE), 40)
        for k in range(n):
            a = math.pi * k / n
            t = np.linspace(0, math.pi, 15)
            p.tube([(math.cos(a) * math.cos(e) * .096, math.sin(a) * math.cos(e) * .096, .014 + math.sin(e) * .1) for e in t], .0024, mat(WHITE), 5)
        for e in (.5, 1.0):
            t = np.linspace(0, TAU, 28, endpoint=False)
            p.tube([(math.cos(a) * math.cos(e) * .096, math.sin(a) * math.cos(e) * .096, .014 + math.sin(e) * .1) for a in t], .0024, mat(WHITE), 5, closed=True)
        for i in range(7):
            a = TAU * i / 7
            r = .05 if i else 0
            p.tube([(math.cos(a) * r, math.sin(a) * r, .01), (math.cos(a) * r, math.sin(a) * r, .045 + .01 * (i % 3))], .003, mat("#2FA98C"), 5)
            p.ball(.017, mat(("#55E08C", "#FF6CC4", "#FFB52E")[i % 3], "glow", emit=1.3), math.cos(a) * r, math.sin(a) * r, .055 + .01 * (i % 3), 10)
    return p.mesh(f"night-{kind}")


# ---------------------------------------------------------------- larger scenes of single places
HELMET = [(.0158, .0985), (.0148, .108), (.009, .1145), (1e-6, .1155)]


@part
def van(c="#FFC21A"):
    p = Part()
    M, D, G = mat(c, rough=.3), mat(INK), mat(GLASS, "glass")
    p.box(.075, .05, .046, M, -.012, 0, .012, b=.005)
    p.box(.034, .048, .03, M, .036, 0, .012, b=.005)
    p.box(.004, .04, .02, G, .0262, 0, .034, b=.001)
    p.box(.03, .052, .006, mat(WHITE), -.015, 0, .03, b=.001)
    for x in (-.03, .034):
        for s in (-1, 1):
            with p.at(x, s * .024, .012, rx=90):
                p.cyl(.0115, .008, D, 0, 0, -.004, 14)
                p.cyl(.005, .0095, mat(WHITE), 0, 0, -.00475, 10)
    return p.mesh("van")


@part
def orghouse():
    """open house: nine rooms on three floors, each with its own task, joined by stairs"""
    p = Part()
    B, W, F = mat("#B9482F", "brick"), mat(WHITE), mat("#D9A05B", "wood")
    w, d, fh = .39, .115, .122
    rooms = ("#7CC6FF", "#FFC21A", "#6FD8A8", "#FF8A5C", "#F6F4F2", "#B9A2FF", "#FFC21A", "#6FD8A8", "#7CC6FF")
    p.box(w + .03, d + .05, .022, mat("#D9D2C8", "stone"), 0, -.01, -.014, b=.004, div=6)
    p.box(w, .012, 3 * fh + .02, B, 0, d / 2, .006, b=.002)
    for x in (-w / 2, w / 2):
        p.box(.014, d + .012, 3 * fh + .02, B, x, 0, .006, b=.002)
    for x in (-w / 6, w / 6):
        p.box(.007, d, 3 * fh, W, x, 0, .01, b=.001)
    for k in range(4):
        p.box(w + (.0 if k else .0), d + .004, .009, F if k < 3 else W, 0, 0, .006 + k * fh, b=.002)
    p.box(w + .05, d + .05, .014, mat("#2D3A66"), 0, 0, .014 + 3 * fh, b=.004)
    g = np.random.default_rng(3)
    n = 0
    for k in range(3):
        for i in range(3):
            x, z = (i - 1) * w / 3, .0155 + k * fh
            p.box(w / 3 - .009, .003, fh - .012, mat(rooms[n], rough=.7), x, d / 2 - .009, z, b=.0005)
            if n in (0, 4, 8, 5):
                p.box(.06, .03, .004, F, x + .01, .02, z + .034, b=.001)
                for q in (-.024, .024):
                    p.box(.004, .026, .034, mat(INK), x + .01 + q, .02, z, b=.0005)
                p.box(.026, .003, .018, mat(INK), x + .01, .026, z + .042, b=.0005)
                with p.at(x + .01, .046, z, s=.86):
                    body(p, "sit", TOPS[n % 8], LEGS[n % 5], n, n + 1, n % 2 == 0)
            elif n in (1, 7):
                p.box(.07, .003, .045, W, x, d / 2 - .013, z + .038, b=.0005)
                for q in range(3):
                    p.box(.014, .002, .012, mat((PINK, "#2F7BEA", "#FFC21A")[q]), x - .02 + q * .02, d / 2 - .0155, z + .05 + (q % 2) * .014, b=.0003)
                with p.at(x - .024, .012, z, rz=150, s=.86):
                    body(p, "point", TOPS[(n + 3) % 8], LEGS[1], n, 1)
                with p.at(x + .026, .0, z, rz=200, s=.86):
                    body(p, "talk", TOPS[(n + 5) % 8], LEGS[2], n + 2, 3, True)
            else:
                for q in range(3):
                    p.box(.05, .02, .003, F, x + .02, .04, z + .018 + q * .026, b=.0005)
                    for t in range(4):
                        p.box(.009, .014, .018, mat(TOPS[(q + t + n) % 7]), x + .002 + t * .0115, .04, z + .021 + q * .026, b=.0008)
                with p.at(x - .03, .006, z, rz=-120, s=.86):
                    body(p, "carry", TOPS[(n + 1) % 8], LEGS[3], n, 2)
                    p.box(.026, .02, .018, F, 0, -.034, .058, b=.001)
            p.box(w / 3 - .03, .012, .003, mat("#FFE2A0", "glow", emit=12), x, -.02, z + fh - .0125, b=.0005)
            n += 1
    # stairs outside, flag on the roof
    for k in range(2):
        a, b = np.array([w / 2 + .012, -.055, .01 + k * fh]), np.array([w / 2 + .012, .05, .012 + (k + 1) * fh])
        if k:
            a[1], b[1] = b[1], a[1]
        p.rod(a + (.036, 0, 0), b + (.036, 0, 0), .006, mat("#FFC21A"), .012)
        p.rod(a, b, .006, mat("#FFC21A"), .012)
        for t in np.linspace(.08, .94, 8):
            q = a + (b - a) * t
            p.box(.036, .011, .004, W, q[0] + .018, q[1], q[2] + .004, b=.0005)
    p.cyl(.003, .13, W, -w * .4, 0, .02 + 3 * fh, 8)
    p.box(.06, .003, .036, mat(PINK, rough=.7), -w * .4 + .032, 0, .105 + 3 * fh, b=.0005)
    for x in (.02, .1):
        p.box(.05, .05, .03, W, x, .01, .024 + 3 * fh, b=.003)
    return p.mesh("orghouse", 1.0)


@part
def looptrack(r=.235, w=.085):
    """running track with lanes, a team board in the middle, runners on the way"""
    p = Part()
    T, W = mat("#F2583A", rough=.8), mat(WHITE)
    ring = disc(r + w / 2, sx=1.12).difference(disc(r - w / 2, sx=1.17))
    p.slab(ring, .012, T, b=.003, s=.05)
    for q in (-.5, -.17, .17, .5):
        a = disc(r + q * w + .0016, sx=1.12 + .01 * -q)
        b = disc(r + q * w - .0016, sx=1.12 + .01 * -q)
        p.slab(a.difference(b), .0132, W, b=.0003, s=.05, base=.008)
    p.slab(disc(r - w / 2 - .02, sx=1.17), .006, mat("#5DB56B", "flock"), b=.003)
    # start gate
    for x in (-1, 1):
        p.rod((x * .058, -r - .003, 0), (x * .058, -r - .003, .15), .008, W)
    # the gate spans the track, so runners pass under it
    p2 = p
    with p2.at(0, -r, 0, rz=0):
        pass
    for i, (a, ps) in enumerate(((205, "walk"), (232, "walk"), (318, "walk"), (352, "walk"), (30, "walk"), (75, "walk"), (150, "walk"))):
        t = math.radians(a)
        rr = r + (-.02, .014, .0, -.026, .02, -.01, .016)[i]
        with p.at(math.cos(t) * rr * 1.12, math.sin(t) * rr, .012, rz=a + 180, s=1.0):
            with p.at(rx=9):
                body(p, ps, TOPS[(i * 3 + 1) % 8], LEGS[i % 5], i, i + 1, i % 3 == 0)
    return p.mesh("looptrack", 1.0)


@part
def stack():
    """containers change their place: a gantry lifts one, people guide it"""
    p = Part()
    C = ("#FFC21A", "#FF6B3D", "#2FA98C", "#F6F4F2", "#7B5BE0", "#2F7BEA")
    p.slab(rounded(.62, .34, .05), .01, mat("#E9E6E0", "stone"))

    def cont(x, y, z, c, rz=0, w=.2, d=.095, h=.098, front=True):
        with p.at(x, y, z, rz=rz):
            M = mat(c, rough=.38)
            p.box(w, d, h, M, b=.004)
            n = 12
            for i in range(n):
                p.box(w / n * .5, .006, h - .018, M, -w / 2 + (i + .5) * w / n, d / 2, .009, b=.001)
                if not front:
                    p.box(w / n * .5, .006, h - .018, M, -w / 2 + (i + .5) * w / n, -d / 2, .009, b=.001)
            if front:
                p.box(w - .022, .006, h - .02, mat(WHITE), 0, -d / 2, .01, b=.002)
                for i in range(3):
                    p.box((w - .034) / 3 - .005, .006, h - .032, mat("#9FDCFF", "glass", rough=.08), (i - 1) * (w - .034) / 3, -d / 2 - .002, .016, b=.001)

    cont(-.14, .06, .01, C[0])
    cont(.075, .06, .01, C[1])
    cont(-.10, .06, .109, C[2])
    cont(-.16, .05, .208, C[3], rz=6)
    cont(-.2, -.075, .01, C[4], rz=12, w=.15)
    # gantry
    Y, D = mat("#FFC21A"), mat(INK)
    for x in (-.02, .27):
        for y in (-.02, .14):
            p.rod((x, y, 0), (x, .06, .36), .011, Y)
        p.rod((x, .005, .12), (x, .115, .12), .007, Y)
    p.truss((-.06, .06, .365), (.31, .06, .365), .034, 10, .0048, Y)
    p.box(.044, .044, .022, D, .14, .06, .336, b=.003)
    for a in (-.07, .07):
        for b in (-.03, .03):
            p.rod((.14 + a * .25, .06 + b * .3, .338), (.14 + a, .06 + b, .268), .002, D)
    cont(.14, .06, .17, C[5], rz=0, w=.17)
    for x, y, ps, i, rz in ((.05, -.09, "point", 1, 150), (.17, -.08, "cheer", 0, 180), (-.03, -.1, "talk", 3, 60)):
        with p.at(x, y, .008, rz=rz):
            body(p, ps, TOPS[i], LEGS[i], i, i + 1)
            p.lathe(HELMET, mat(WHITE), 12)
    return p.mesh("stack", 1.0)


@part
def terrace():
    """roof terrace on two containers: people in a circle under a string of lights"""
    p = Part()
    W, D = mat(WHITE), mat(INK)
    deck = mat("#D9A05B", "wood")
    h = .105
    for x, c in ((-.112, "#2F7BEA"), (.112, "#FFC21A")):
        M = mat(c, rough=.38)
        p.box(.215, .25, h, M, x, 0, 0, b=.004)
        for s in (-1, 1):
            p.box(.19, .006, h - .022, W, x, s * .125, .011, b=.002)
            for i in range(4):
                p.box(.04, .006, h - .034, mat("#9FDCFF", "glass", rough=.08), x + (i - 1.5) * .046, s * .127, .017, b=.001)
        s = 1 if x > 0 else -1
        for i in range(14):
            p.box(.006, .009, h - .018, M, x + s * .1075, (i - 6.5) * .0178, .009, b=.001)
    p.box(.47, .28, .01, W, 0, 0, h, b=.003, div=4)
    for i in range(12):
        p.box(.45, .0195, .005, deck, 0, (i - 5.5) * .0216, h + .009, b=.001)
    z = h + .014
    for x in (-.226, .226):
        for y in (-.132, .132):
            p.rod((x, y, z), (x, y, z + .17), .006, D)
    for s in (-1, 1):
        p.rod((-.226, s * .132, z + .036), (.226, s * .132, z + .036), .004, W)
        for x in np.linspace(-.226, .226, 11):
            p.rod((x, s * .132, z), (x, s * .132, z + .036), .003, W)
    G = mat("#FFE2A0", "glow", emit=4)
    for a, b in (((-.226, -.132), (.226, .132)), ((-.226, .132), (.226, -.132))):
        t = np.linspace(0, 1, 15)
        q = [(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, z + .168 - .05 * math.sin(math.pi * u)) for u in t]
        p.tube(q, .0013, D, 4)
        for c in q[1:-1]:
            p.ball(.0062, G, c[0], c[1], c[2] - .006, 8)
    n = 7
    for i in range(n):
        a = 360 * i / n
        with p.at(-.03 + math.sin(math.radians(a)) * .068, -math.cos(math.radians(a)) * .068, z, rz=a + 180, s=.97):
            body(p, ("talk", "stand", "point", "stand", "wave", "talk", "stand")[i], TOPS[(i * 3) % 8], LEGS[i % 5], i, i + 1, i % 3 == 0)
    for x, y in ((.17, .09), (.19, -.09), (-.19, .1)):
        p.box(.036, .036, .024, W, x, y, z, b=.003)
        blob(p, .028, mat("#3FA163", "flock"), x, y, z + .044, int(x * 90) + 60, .12, 14)
    # stairs
    for i in range(8):
        p.box(.05, .02, .006, deck, .262, -.12 + i * .021, .008 + i * .0135, b=.001)
    p.rod((.238, -.13, .0), (.238, .04, .112), .005, D)
    p.rod((.286, -.13, .0), (.286, .04, .112), .005, D)
    return p.mesh("terrace", 1.0)


@part
def signpost():
    """a small square with many ways to go on: signs, a workbench with tools, bicycle and boat"""
    p = Part()
    F, W, K = mat("#D9A05B", "wood"), mat(WHITE), mat(INK)
    p.slab(disc(.15, sx=1.3), .012, mat("#E9D9C8", "stone"))
    p.rod((0, 0, 0), (0, 0, .31), .012, F)
    for i, (z, a, c, L) in enumerate(((.265, 20, PINK, .11), (.225, 160, "#2F7BEA", .1), (.185, -15, "#FFC21A", .12), (.145, 195, "#2FA98C", .095))):
        with p.at(0, -.008, z, rz=a):
            p.prism([(-.012, 0), (L - .02, 0), (L, .015), (L - .02, .03), (-.012, .03)], .008, mat(c))
            p.box(L * .55, .001, .006, W, L * .42, -.0045, .012, b=.0003)
    p.ball(.012, mat(PINK), 0, 0, .318, 12)
    # wall of tools
    with p.at(-.13, .06, .01, rz=28):
        for s in (-.075, .075):
            p.rod((s, 0, 0), (s, 0, .16), .008, F)
        p.box(.17, .006, .1, mat("#2D3A66"), 0, 0, .056, b=.002)
        for i, c in enumerate((PINK, "#FFC21A", "#F6F4F2", "#6FD8A8", "#FF6B3D")):
            x = (i - 2) * .03
            p.box(.006, .004, .05, mat(c), x, -.005, .076, b=.001)
            p.box((.02, .012, .018, .008, .02)[i], .006, .014, mat(WHITE if i != 2 else INK), x, -.006, .122, b=.001)
        p.box(.17, .05, .008, F, 0, -.03, .044, b=.001)
        for s in (-.075, .075):
            p.rod((s, -.05, 0), (s, -.05, .044), .007, F)
    for x, y, ps, i, rz in ((-.075, -.03, "talk", 4, 60), (.05, -.05, "point", 1, 160), (.085, -.02, "stand", 6, 230), (.13, .06, "walk", 2, 100)):
        with p.at(x, y, .012, rz=rz):
            body(p, ps, TOPS[i], LEGS[i % 5], i, i + 1, i % 2 == 0)
    return p.mesh("signpost", 1.0)


# ---------------------------------------------------------------- railway
GAUGE = .058


@part
def tie(color="#E2B072"):
    p = Part()
    p.box(.034, .1, .012, mat(color, "wood", grain=(18, 3, 18)), b=.002)
    return p.mesh("tie")


@part
def car(kind="front", L=.36, roof=WHITE):
    """rounded railcar. The front looks to +x. kinds: front, middle, end"""
    p = Part()
    P, W, G, D, R = mat(PINK, rough=.28), mat(WHITE, rough=.3), mat("#1F2A52", "glass", rough=.08), mat(INK, rough=.4), mat(roof, rough=.29)
    w, h, z0 = .122, .150, .024
    # cross-section from the lower edge up over the roof and down again
    sec = [(-.46, 0), (-.5, .1), (-.5, .34), (-.5, .42), (-.5, .74), (-.485, .82), (-.42, .93), (-.27, .985), (0, 1.0)]
    sec = sec + [(-a, b) for a, b in sec[-2::-1]]
    n = len(sec)
    side = lambda k: min(k, n - 2 - k)
    ends = {"front": (0, 1), "end": (1, 0), "middle": (0, 0)}[kind]
    xs = [-L / 2 + .006]
    nose = .1
    a0 = -L / 2 + (nose if ends[0] else .014)
    a1 = L / 2 - (nose if ends[1] else .014)
    k = 4 if ends != (0, 0) else 5
    gap = .012
    ww = (a1 - a0 - gap * (k + 1)) / k
    body_x = [a0]
    for i in range(k):
        body_x += [a0 + gap + i * (ww + gap), a0 + gap + i * (ww + gap) + ww]
    body_x.append(a1)
    left = [(-L / 2 + nose * (1 - math.cos(t)), math.sin(t)) for t in np.linspace(.12, math.pi / 2, 9)[:-1]] if ends[0] else [(-L / 2 + .003, .93), (-L / 2 + .008, .985)]
    right = [(L / 2 - nose * (1 - math.cos(t)), math.sin(t)) for t in np.linspace(math.pi / 2, .12, 9)[1:]] if ends[1] else [(L / 2 - .008, .985), (L / 2 - .003, .93)]
    S = left + [(x, 1.0) for x in body_x] + right
    v, f = [], []
    for x, q in S:
        nosey = q < .999 and (x > 0 and ends[1] or x < 0 and ends[0])
        for a, b in sec:
            sy = q ** .55 if nosey else q
            sz = q ** (.9 if b > .4 else .25) if nosey else q
            v.append((x, a * w * sy, z0 + (b * h) * (sz if b > .3 else 1)))
    nl = len(left)
    groups = {0: [], 1: [], 2: [], 3: []}
    for i in range(len(S) - 1):
        for j in range(n - 1):
            q = (i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j)
            sj = side(j)
            inwin = sj == 3
            seg = i - nl
            iswin = inwin and 0 <= seg < len(body_x) - 1 and seg % 2 == 1
            shield = (ends[1] and i >= nl + len(body_x) or ends[0] and i < nl - 1) and (3 <= sj <= 4)
            groups[2 if iswin or shield else 1 if sj == 2 else 3 if sj >= 6 else 0].append(q)
    caps = [tuple(range(n))[::-1], tuple((len(S) - 1) * n + j for j in range(n))]
    p.add(v, groups[0], P)
    p.add(v, groups[1], W)
    p.add(v, groups[2], G)
    p.add(v, groups[3], R)
    for e, c in zip(ends, caps):
        p.add(v, [c], G if e else D)
    # skirt, bogies, wheels
    p.box(L - (.06 if ends != (0, 0) else .03), w * .8, .016, D, (-.01 if ends[1] else .01 if ends[0] else 0), 0, .012, b=.003)
    for x in (-L * .29, L * .29):
        p.box(.085, w * .72, .014, D, x, 0, .008, b=.003)
        for dx in (-.026, .026):
            for s in (-1, 1):
                with p.at(x + dx, s * GAUGE * .78, .014, rx=90):
                    p.cyl(.0145, .012, mat("#8C86A8", "metal"), 0, 0, -.006, 16)
    # roof units, door lines, lights
    p.box(L * .3, .05, .012, D, 0, 0, z0 + h - .003, b=.004)
    p.box(L * .12, .044, .008, W, -L * .22 if not ends[0] else L * .22, 0, z0 + h - .003, b=.003)
    for sx, e in ((-1, ends[0]), (1, ends[1])):
        if e:
            for s in (-1, 1):
                with p.at(sx * (L / 2 - .006), s * w * .27, z0 + .034, ry=90 * sx):
                    p.cyl(.0088, .008, mat("#FFF3C4", "glow", emit=5), n=12)
            p.box(.012, w * .5, .012, D, sx * (L / 2 - .004), 0, .018, b=.003)
        else:
            p.cyl(.008, .02, D, sx * L / 2, 0, .03, 8)
    # faces behind the glass would be too small to read: hint at passengers
    return p.mesh(f"car-{kind}")


@part
def station(L=.5, roof=WHITE, lit=False):
    """platform along x, track at y=0, building side at +y. Bent along the planet."""
    p = Part()
    S, W, K, P = mat("#D9D2C8" if not lit else "#6C5FC4", "stone"), mat(WHITE), mat(INK), mat(PINK)
    y0, d = .085, .13
    ym = y0 + d / 2
    p.slab(rounded(L, d, .02, 0, ym), .034, S, b=.004, s=.05)
    p.box(L - .03, .01, .003, mat("#FFC21A"), 0, y0 + .014, .0335, b=.0005, div=16)
    z = .034
    # canopy
    for x in np.linspace(-L * .36, L * .36, 4):
        p.rod((x, ym + .02, z), (x, ym + .02, z + .128), .008, K)
        for s in (-1, 1):
            p.rod((x, ym + .02, z + .09), (x + s * .036, ym + .02, z + .128), .005, K)
        p.rod((x, ym + .02, z + .09), (x, ym - .036, z + .126), .005, K)
    p.box(L * .92, d * .98, .01, mat(roof), 0, ym + .002, z + .127, b=.004, div=16)
    p.box(L * .93, .008, .022, P, 0, y0 + .0, z + .12, b=.003, div=16)
    p.box(L * .8, d * .5, .012, mat("#8FD3FF", "glass"), 0, ym + .012, z + .1345, b=.003, div=16)
    if lit:
        for x in np.linspace(-L * .3, L * .3, 5):
            p.ball(.0075, mat("#FFE2A0", "glow", emit=7), x, ym - .02, z + .121, 8)
    # sign with the two dots of the brand
    p.rod((-L * .43, ym - .03, z), (-L * .43, ym - .03, z + .19), .007, K)
    p.box(.075, .01, .046, W, -L * .43, ym - .03, z + .165, b=.004)
    for s in (-1, 1):
        for q in (-.009, .009):
            p.box(.011, .003, .011, P, -L * .43, ym - .03 + s * .006, z + .1825 + q, b=.001)
    # clock
    p.rod((L * .43, ym - .02, z), (L * .43, ym - .02, z + .17), .006, K)
    with p.at(L * .43, ym - .02, z + .185, rx=90):
        p.cyl(.026, .014, K, 0, 0, -.007, 22)
        for s in (-1, 1):
            p.cyl(.022, .001, W, 0, 0, s * .0075 - .0005, 22, b=0)
            p.rod((0, 0, s * .009), (.0, .015, s * .009), .003, K, .001)
            p.rod((0, 0, s * .0095), (.011, -.004, s * .0095), .003, P, .001)
    # bench and waiting people
    for x in (-.09, .1):
        p.box(.085, .024, .005, mat("#C98A4B", "wood"), x, ym + .036, z + .026, b=.001)
        for s in (-1, 1):
            p.box(.005, .02, .026, K, x + s * .03, ym + .036, z, b=.001)
    for x, y, ps, i, rz in ((-.155, -.03, "wave", 1, 20), (-.04, -.024, "stand", 3, -15), (.02, -.03, "talk", 4, 60), (.055, -.016, "stand", 2, -70), (.17, -.03, "walk", 5, 80), (-.09, .03, "sit", 6, 0)):
        with p.at(x, ym + y, z + (.012 if ps == "sit" else 0), rz=rz):
            body(p, ps, TOPS[i], LEGS[i % 5], i, i + 1, i % 2 == 0)
    p.box(.022, .012, .026, mat("#FF6B3D"), .19, ym - .02, z, b=.003)
    return p.mesh("station", 1.0)
