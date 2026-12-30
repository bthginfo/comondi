"""The four worlds of co:mondi as inhabited planets, their railway and the train."""
import math

import bpy
import numpy as np
from mathutils import Matrix
from shapely.geometry import Polygon

import parts as P
from kit import (TAU, Loop, Part, Planet, band, direction, disc, frame, look, mat, obj, polys, rotm, rounded, slab_mesh, to_local)

RAIL_H = .02  # height of the ties above the planet


def sphere(planet, m, r=1.0, n=96):
    p = Part()
    p.ball(r, m, 0, 0, 0, n, k=n // 2)
    return planet.put_frame(p.mesh("ground"), np.eye(3), np.zeros(3))


def latlon_tile(planet, la0, la1, lo0, lo1, h, m, r=.05, gap=0.0, **kw):
    """city block between two latitudes and two longitudes"""
    la0, la1, lo0, lo1 = la0 + gap, la1 - gap, lo0, lo1
    c = ((la0 + la1) / 2, (lo0 + lo1) / 2)
    F = frame(direction(*c))
    g = [(la, lo) for la, lo in
         [(la0, x) for x in np.linspace(lo0, lo1, 14)] + [(x, lo1) for x in np.linspace(la0, la1, 8)[1:]] +
         [(la1, x) for x in np.linspace(lo1, lo0, 14)[1:]] + [(x, lo0) for x in np.linspace(la1, la0, 8)[1:-1]]]
    q, _ = to_local(F, np.array([direction(a, o) for a, o in g]))
    poly = Polygon(q).buffer(-r).buffer(r, quad_segs=6)
    return planet.tile(poly, h, m, *c, **kw)


def rail(points, ups, name="rail", closed=False, tie=None, metal="#4A3F86", spine=False, planet=None):
    """two rails on ties along a curve; points at the height of the ties' lower edge"""
    pts, ups = np.array(points, float), np.array(ups, float)
    seg = np.linalg.norm(np.diff(pts, axis=0), axis=1)
    s = np.concatenate([[0], np.cumsum(seg)])
    T = np.gradient(pts, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    ups = ups - T * (ups * T).sum(1, keepdims=True)
    ups /= np.linalg.norm(ups, axis=1, keepdims=True)
    side = np.cross(T, ups)
    p = Part()
    M = mat(metal, "metal", rough=.35)
    for q in (-1, 1):
        c = pts + side * q * P.GAUGE / 2 + ups * .0155
        # rail as a flat bar
        w, h = .0052, .0075
        v = np.concatenate([c + side * a * w + ups * b * h for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        n = len(c)
        f = [(k * n + i, ((k + 1) % 4) * n + i, ((k + 1) % 4) * n + i + 1, k * n + i + 1) for k in range(4) for i in range(n - 1)]
        p.add(v, f, M)
    if spine:
        c = pts - ups * .016
        p.tube(c, .013, mat(spine, rough=.35), 8)
    out = [obj(p.mesh(name))]
    step = .058
    k = int(s[-1] / step)
    me = tie or P.tie()
    for i in range(k + (0 if closed else 1)):
        d = i * s[-1] / k
        q = np.array([np.interp(d, s, pts[:, a]) for a in range(3)])
        t = np.array([np.interp(d, s, T[:, a]) for a in range(3)])
        u = np.array([np.interp(d, s, ups[:, a]) for a in range(3)])
        t /= np.linalg.norm(t)
        u -= t * (u @ t)
        u /= np.linalg.norm(u)
        y = np.cross(u, t)
        out.append(obj(me, Matrix([[t[a], y[a], u[a], q[a]] for a in range(3)] + [[0, 0, 0, 1]])))
    return out


class Track:
    """curve with length, so cars can be put at a distance"""

    def __init__(self, points, ups):
        self.p, self.u = np.array(points, float), np.array(ups, float)
        self.s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(self.p, axis=0), axis=1))])
        self.length = self.s[-1]

    def at(self, d, a=None):
        a = self.p if a is None else a
        return np.array([np.interp(d, self.s, a[:, k]) for k in range(3)])

    def matrix(self, d, wheelbase=.2, lift=.024):
        a, b = self.at(d - wheelbase / 2), self.at(d + wheelbase / 2)
        t = (b - a) / np.linalg.norm(b - a)
        u = self.at(d - wheelbase / 2, self.u) + self.at(d + wheelbase / 2, self.u)
        u -= t * (u @ t)
        u /= np.linalg.norm(u)
        y = np.cross(u, t)
        c = (a + b) / 2 + u * lift
        return Matrix([[t[k], y[k], u[k], c[k]] for k in range(3)] + [[0, 0, 0, 1]])


CAR = .385


class Train:
    def __init__(self, n=3):
        self.cars = [obj(P.car("front"))] + [obj(P.car("middle")) for _ in range(n - 2)] + [obj(P.car("end"))]

    def place(self, track, d):
        """d: position of the middle of the train"""
        n = len(self.cars)
        for i, c in enumerate(self.cars):
            c.matrix_world = track.matrix(d + ((n - 1) / 2 - i) * CAR)


def loop_curve(planet, a0=0.0, a1=360.0, n=200):
    phi = np.linspace(a0, a1, n)
    d = planet.loop.dir(phi)
    pts = np.array([planet.world(x * (1 + RAIL_H * .4)) for x in d])
    return pts, d @ planet.W.T


def add_station(planet, phi=90.0, lit=False, roof="#F6F4F2", L=.5):
    d = planet.loop.dir(phi)
    t = planet.loop.dir(phi - 90)
    y = np.cross(d, t)
    planet.put_frame(P.station(L, roof, lit), np.column_stack([-t, -y, d]), d * 1.004)
    planet.taken.append((d, .13))
    q = d - y * .15
    for k in (-.17, 0, .17):
        v = q + t * k
        planet.taken.append((v / np.linalg.norm(v), .12))


def mark(planet, key, lat, lon, h=.24):
    """place that can be chosen on the turntable; h: height of the marker above ground"""
    planet.places[key] = (lat, lon, h)
    planet.taken.append((direction(lat, lon), .02))


def townsfolk(planet, n, lat, seed=0, h=.014):
    r = np.random.default_rng(seed)
    planet.scatter([P.anyone(r) for _ in range(12)], n, .03, lat, h=h, scale=(.96, 1.04))


# ---------------------------------------------------------------- 0 Projekte & Prozesse
def world0(center=(0, 0, 0), turn=0.0, scale=1.0):
    w = Planet("w0", center, turn, scale, Loop(24), 11)
    sphere(w, mat("#46527F", "stone", scale=60), 1.0)
    pave, pave2, green, yard = mat("#EDE6DA", "stone"), mat("#DDD3C4", "stone"), mat("#5BAA62", "flock", scale=110), mat("#CFC6BA", "stone")
    # blocks: upper ring with the four places, two rings of streets below, caps
    for (a, b), m in (((-39, 39), yard), ((43, 63), green), ((67, 143), yard), ((147, 213), pave), ((217, 293), yard), ((297, 317), green)):
        latlon_tile(w, 23.5, 66, a, b, .012, m)
    for i in range(9):
        latlon_tile(w, -9, 20, i * 40 - 18.4, i * 40 + 18.4, .012, (pave, pave2, pave)[i % 3])
    for i in range(9):
        latlon_tile(w, -40, -12.5, i * 40 + 1.8, i * 40 + 38.2, .012, (pave2, pave, green)[i % 3])
    for i in range(6):
        latlon_tile(w, -68, -43.5, i * 60 + 2.6, i * 60 + 57.4, .012, (green, pave)[i % 2])
    w.tile(disc(math.radians(18)), .012, pave, -90, 0)
    w.tile(disc(math.radians(20.5)), .012, pave2, 90, 0)
    add_station(w)
    # centre line of the streets
    dash = Part()
    dash.box(.035, .005, .0015, mat("#FFD23F"), b=.0003)
    dash = dash.mesh("dash")
    for la in (21.8, -10.8, -41.8):
        k = int(360 * math.cos(math.radians(la)) / 5)
        for i in range(k):
            lo = i * 360 / k
            if not w.loop.near(direction(la, lo), .02):
                w.put(dash, la, lo)
    # A: ship and crane
    w.put(P.ship(), 38, 5, 0, 1.0, .012, .26)
    w.put(P.towercrane(jib=.36, h=.42), 46, -37, -6, 1.0, .012, .09)
    w.put(P.planboard(), 27.5, -24, 8, .85, .012, .09)
    w.put(P.person("point", P.TOPS[2], P.LEGS[1], 1, 0), 25.5, -16, 160, 1, .012, .03)
    w.put(P.crates(1), 27, 27, 20, .9, .012, .05)
    w.put(P.person("carry", P.TOPS[3], P.LEGS[3], 2, 1), 25, 20, 100, 1, .012, .03)
    mark(w, "a", 38, 2, .25)
    # B: conveyor in front of the factory
    w.put(P.factory(), 53, 104, 0, .95, .012, .17)
    w.put(P.conveyor(), 35, 105, 0, .98, .012, .22)
    w.put(P.crates(2), 28, 128, 0, .9, .012, .05)
    w.put(P.van("#2FA98C"), 27, 85, 8, 1, .012, .05)
    for lo, i in ((92, 1), (110, 4), (119, 2)):
        w.put(P.anyone(np.random.default_rng(i), "stand" if i != 4 else "carry"), 26.5, lo, 180 + i * 20, 1, .012, .03)
    mark(w, "b", 36, 105, .19)
    # C: the open house of the organisation
    w.put(P.orghouse(), 42, 180, 0, .98, .012, .24)
    w.put(P.tree("clip", P.GREENS[2], 1), 31, 158, 0, 1, .012, .04)
    w.put(P.tree("clip", P.GREENS[2], 1), 31, 202, 0, 1, .012, .04)
    w.put(P.crowd(4), 27, 172, 0, 1, .012, .07)
    w.put(P.bench(), 27.5, 192, 180, 1, .012, .05)
    mark(w, "c", 43, 180, .39)
    # D: high-bay shelf and board with requirements
    w.put(P.rack(), 48, 256, 0, .95, .012, .2)
    w.put(P.planboard(kind="notes"), 33, 240, 14, .9, .012, .12)
    w.put(P.crates(3), 32, 270, 10, 1, .012, .06)
    w.put(P.crates(4), 38, 279, -20, .9, .012, .05)
    for la, lo, ps, i in ((27, 236, "point", 1), (26.5, 248, "stand", 3), (28, 258, "carry", 0), (33, 281, "walk", 5)):
        w.put(P.person(ps, P.TOPS[i], P.LEGS[i % 5], i, i + 1), la, lo, 160 + i * 14, 1, .012, .03)
    mark(w, "d", 45, 254, .36)
    # pole: clock tower and square
    w.put(P.clocktower(h=.34), 78, 180, 0, .95, .012, .12)
    for lo in (120, 240):
        w.put(P.tree("clip", P.GREENS[0], 0), 76, lo, 0, 1, .012, .05)
    # rows of houses
    r = np.random.default_rng(5)
    walls, roofs = ("#B9482F", "#C75B38", "#A83F32", "#D88A4E", "#F0DDBB"), ("#34488A", "#D2603D", "#2E8C86", "#34488A", "#C24E33")
    doors = ("#1FA77A", "#FFC21A", "#2F7BEA", "#EC55B2", "#1C1533")
    H = [P.townhouse(k, walls[i % 5], roofs[i % 5], .185, .16, fl, 0, doors[i % 5], i % 5 != 4) for i, (k, fl) in enumerate(((1, 2), (0, 2), (2, 2), (1, 3), (0, 1), (3, 2), (2, 1), (0, 2)))]
    n = 0
    for i in range(9):
        c = i * 40
        for dx in (-10.5, .6, 11.6):
            for la, hd in ((11, 0), (-2.5, 180)):
                if (i, dx) not in ((0, .6), (4, -10.5)) and w.free(la, c + dx, .07):
                    w.put(H[(n * 5 + i) % 8], la, c + dx, hd, 1, .012, .09)
                n += 1
    for i in range(9):
        c = i * 40 + 20
        if i % 3 == 2:
            continue
        for dx in (-11, 1, 12.6):
            for la, hd in ((-20, 0), (-33, 180)):
                if w.free(la, c + dx, .07):
                    w.put(H[(n * 3 + i) % 8], la, c + dx, hd, 1, .012, .09)
                n += 1
    for i in range(6):
        c = i * 60 + 30
        for dx in (-17, 1, 18):
            if i % 2 and w.free(-56, c + dx, .08):
                w.put(H[(n * 3 + i) % 8], -56, c + dx, 180, 1, .012, .1)
            n += 1
    # vans, lamps, trees, people
    for la, lo, hd, c in ((21.8, 52, 0, "#FFC21A"), (21.8, 200, 180, "#EC55B2"), (21.8, -60, 0, "#F6F4F2"), (-10.8, 8, 180, "#2FA98C"), (-10.8, 96, 0, "#FFC21A"), (-10.8, 230, 0, "#2F7BEA"), (-41.8, 40, 0, "#EC55B2"), (-10.8, -52, 0, "#FF6B3D")):
        if w.free(la, lo, .02):
            w.put(P.van(c), la - .9, lo, hd, .82, .001, .05)
    for la in (24.6, 18.8, -8, -13.6, -39, -44.4):
        for i in range(12):
            lo = i * 30 + (7 if la > 0 else 19)
            if w.free(la, lo, .012):
                w.put(P.lamp(), la, lo, 0, .9, .012, .015)
    T = [P.tree(k, P.GREENS[i % 4], i) for i, k in enumerate(("round", "cloud", "cone", "round", "poplar", "clip"))]
    w.scatter(T, 60, .052, (-88, 72), scale=(.8, 1.05), test=lambda la, lo: not (20 < la < 23.6 or -12.6 < la < -9 or -43.6 < la < -40))
    w.scatter([P.tree("bush", P.GREENS[1], 2)], 30, .03, (-88, 80), test=lambda la, lo: not (20 < la < 24 or -13 < la < -9 or -44 < la < -40))
    townsfolk(w, 46, (-60, 66), 3)
    return w


# ---------------------------------------------------------------- 1 Agile Transformation
def world1(center=(0, 0, 0), turn=0.0, scale=1.0):
    w = Planet("w1", center, turn, scale, Loop(24), 21)
    grass = mat("#57B85F", "flock", scale=110)
    sphere(w, grass, 1.0)
    path, orange, white, blue = mat("#F6F1E8", "stone"), mat("#FF7A45", rough=.8), mat("#F6F4F2", "stone"), mat("#2F7BEA", rough=.8)
    add_station(w)
    # winding path around the planet that links all places
    lo = np.linspace(-180, 180, 145)
    la = 22 + 5 * np.sin(np.radians(lo * 3 + 40))
    for k in range(12):
        sl = slice(k * 12, k * 12 + 13)
        c = (float(np.mean(la[sl])), float(np.mean(lo[sl])))
        F = frame(direction(*c))
        q, _ = to_local(F, np.array([direction(a, o) for a, o in zip(la[sl], lo[sl])]))
        w.tile(band(q, .055), .006, path, *c, b=.002)
    la2 = -20 + 6 * np.sin(np.radians(lo * 4))
    for k in range(12):
        sl = slice(k * 12, k * 12 + 13)
        c = (float(np.mean(la2[sl])), float(np.mean(lo[sl])))
        F = frame(direction(*c))
        q, _ = to_local(F, np.array([direction(a, o) for a, o in zip(la2[sl], lo[sl])]))
        w.tile(band(q, .05), .006, path, *c, b=.002)
    onpath = lambda a, o: abs(a - (22 + 5 * math.sin(math.radians(o * 3 + 40)))) > 3 and abs(a - (-20 + 6 * math.sin(math.radians(o * 4)))) > 3
    # A: running track with the board in the middle
    w.put(P.looptrack(), 42, 0, 0, .9, .004, .28)
    w.put(P.planboard(.2, .13, "notes"), 47, -3, 0, .9, .012, .05)
    w.put(P.crowd(9, n=4, spread=.042), 38.5, 2, 0, 1, .01, .05)
    w.put(P.flag(P.PINK), 46.5, 11, 0, .9, .01, .02)
    mark(w, "a", 43, 0, .2)
    # B: containers move
    w.put(P.stack(), 43, 106, 0, .92, .006, .3)
    mark(w, "b", 45, 106, .36)
    # C: terrace with a circle of people
    w.put(P.terrace(), 42, 180, 0, .92, .004, .27)
    w.put(P.tree("round", P.GREENS[3], 2), 33, 152, 0, 1, 0, .05)
    mark(w, "c", 44, 179, .32)
    # D: steps, board and climbing wall
    w.tile(disc(.27), .008, white, 41, 250)
    w.put(P.amphitheatre(), 43, 247, 0, .88, .01, .25)
    w.put(P.planboard(.16, .11, "notes"), 32.5, 244, 172, .85, .01, .05)
    w.put(P.climbingwall(.26), 40, 278, -8, .85, .008, .11)
    mark(w, "d", 43, 250, .26)
    # pole: wind turbines
    for a, o, h, t in ((76, 175, .4, 12), (70, 140, .33, 50), (71, 214, .35, 80)):
        w.put(P.windmill(h, .14, t), a, o, 180, 1, 0, .05)
    for a, o, t in ((-6, 60, 30), (-34, -50, 70), (-38, 160, 10), (4, -128, 95)):
        if w.free(a, o, .05):
            w.put(P.windmill(.34, .13, t), a, o, 0 if a > 0 else 180, 1, 0, .06)
    # container studios in loose groups, stacked and turned
    C = ("#FFC21A", "#FF6B3D", "#2FA98C", "#F6F4F2", "#7B5BE0", "#2F7BEA", "#EC55B2")
    r = np.random.default_rng(4)
    spots = [(5, -20), (6, 22), (4, 80), (7, 126), (3, 158), (6, 202), (4, 238), (7, -42), (-6, 0), (-8, 104), (-6, 182), (-5, -88), (-36, 20), (-34, 68), (-37, 116), (-33, 205), (-36, 250), (-38, -20), (-62, 40), (-60, 130), (-62, 220), (-60, 310), (9, 0), (8, 52), (4, 102), (8, 180), (5, 218), (7, 262), (4, 284), (6, 302), (-5, 28), (-7, 50), (-8, 76), (-5, 130), (-7, 156), (-6, 206), (-8, 232), (-5, 300), (-7, 324), (-36, 44), (-37, 92), (-35, 140), (-36, 180), (-34, 228), (-37, 276), (-35, 304), (-38, 0), (-60, 0), (-61, 85), (-60, 175), (-61, 265)]
    decks = [mat("#D9A05B", "wood", grain=(5, 22, 22)), mat("#F6F4F2", "stone"), mat("#FFC21A", rough=.8), mat("#D9A05B", "wood", grain=(5, 22, 22)), mat("#7CC6FF", rough=.8)]
    for i, (a, o) in enumerate(spots):
        if not w.free(a, o, .115):
            continue
        hd = (0 if a > 0 else 180) + r.uniform(-24, 24)
        w.tile(rounded(.34, .25, .05), .008, decks[i % 5], a, o, hd, b=.002)
        c = [C[(i * 2 + k) % 7] for k in range(3)]
        w.put(P.container(c[0]), a, o, hd, 1, .002, .15)
        if i % 3 != 2:
            w.put(P.container(c[1], w=.2), a, o, hd + r.uniform(8, 80), 1, .107)
            if i % 6 == 5:
                w.put(P.solar(2), a, o, hd, .9, .212)
            elif i % 4 == 0:
                w.put(P.container(c[2], w=.15), a, o, hd + r.uniform(-60, 0), 1, .212)
                w.put(P.flag(P.PINK, .14), a, o, hd, 1, .317)
            else:
                w.put(P.parasol(P.PINK if i % 2 else "#FFC21A"), a, o, 0, .8, .212)
        else:
            w.put(P.solar(2), a, o, hd, .9, .107)
    # courts and plazas
    for i, (a, o, m) in enumerate(((-14, 38, orange), (-12, -60, blue), (-10, 142, orange), (-14, 262, orange))):
        if w.free(a, o, .1):
            w.tile(rounded(.24, .16, .03), .007, m, a, o, 20 * i, b=.002)
            w.put(P.crowd(20 + i, n=4, spread=.05), a, o, 0, 1, .007, .11)
    for a, o in ((22, -38), (26, 62), (18, 140), (24, 222), (-19, 80), (-20, 200), (-22, -110), (17, 30)):
        if w.free(a, o, .025):
            w.put(P.bike(P.TOPS[abs(int(o)) % 7]), a, o, 8, 1, .006, .04)
    w.scatter([P.solar(3)], 5, .12, (-70, 10), scale=(.9, 1), h=0, test=onpath)
    T = [P.tree(k, c, i) for i, (k, c) in enumerate((("round", "#2F8F57"), ("cloud", "#3FA163"), ("round", "#8CCB4F"), ("cloud", "#247A4C"), ("round", "#247A4C"), ("poplar", "#3FA163")))]
    F2 = Part()
    for i, c in enumerate(("#FFC21A", "#F6F4F2", "#EC55B2", "#FF6B3D", "#FFC21A", "#F6F4F2", "#EC55B2")):
        F2.ball(.0068, mat(c), .024 * math.cos(i * 2.4) * (i / 6) ** .5, .024 * math.sin(i * 2.4) * (i / 6) ** .5, .008, 7)
    w.scatter(T, 110, .046, (-88, 75), scale=(.75, 1.1), h=0, test=onpath)
    w.scatter([F2.mesh("flowers")], 70, .022, (-80, 75), scale=(.9, 1.5), h=0, test=onpath)
    w.scatter([P.tree("bush", "#3F9E55", 1), P.tree("bush", "#8CCB4F", 5)], 40, .03, (-88, 80), h=0, test=onpath)
    townsfolk(w, 60, (-65, 70), 8, .006)
    return w


# ---------------------------------------------------------------- 2 Hybride Zusammenarbeit
class Ring:
    """promenade around the planet; the railway runs along its inner edge"""

    def __init__(self, tilt=12, roll=-7, r0=1.40, r1=1.70, rail=1.475):
        R = rotm(y=roll) @ rotm(x=tilt)
        self.X, self.Y, self.N = R[:, 0], R[:, 1], R[:, 2]
        self.r0, self.r1, self.rail = r0, r1, rail

    def at(self, psi, r, h=0.0):
        """psi: 0 right, 270 towards the camera"""
        a = np.radians(psi)
        return r * (np.cos(a)[..., None] * self.X + np.sin(a)[..., None] * self.Y) + h * self.N if np.ndim(psi) else r * (math.cos(a) * self.X + math.sin(a) * self.Y) + h * self.N

    def frame(self, psi, turn=0.0):
        """right along the ring (counter-clockwise), forward to the planet, up"""
        a = math.radians(psi)
        t = -math.sin(a) * self.X + math.cos(a) * self.Y
        y = np.cross(self.N, t)
        b = math.radians(turn)
        return np.column_stack([t * math.cos(b) + y * math.sin(b), y * math.cos(b) - t * math.sin(b), self.N])


def world2(center=(0, 0, 0), turn=0.0, scale=1.0, station=True):
    w = Planet("w2", center, turn, scale, None, 31)
    w.ring = ring = Ring()
    sphere(w, mat("#2F6BDE", "water"), 1.0)
    old, old2, new, new2 = mat("#C98B5E", "stone"), mat("#E0B088", "stone"), mat("#F1EFF5", "stone"), mat("#DCE3F2", "stone")
    green, green2 = mat("#5BAA62", "flock", scale=110), mat("#79C46A", "flock", scale=110)
    river = lambda t: 11.5 + 2.6 * math.sin(3 * t + .6) + 1.5 * math.sin(7 * t)

    def shore(side, inset=0.0, lift=.03, m=old):
        """half of the planet as one raised bank; its rim follows the river"""
        F = frame(direction(0, side * 90))
        q = []
        for i in range(120):
            t = TAU * i / 120
            e = math.radians(90 - river(t * side) - inset)
            q.append((math.cos(t) * e, math.sin(t) * e))
        p = Part()
        p.slab(Polygon(q), lift, m, b=.008, s=.09, base=-.03)
        w.put_frame(p.mesh("bank", 1.0), F, F[:, 2])

    shore(-1, 0, .022, mat("#A8693F", "stone"))
    shore(-1, 2.4, .034, old2)
    shore(1, 0, .022, mat("#B9C3DE", "stone"))
    shore(1, 2.4, .034, new)
    G = .034
    # A: the bridge between both halves
    w.put(P.bridge(.52, .09, .1), 41, 0, 0, 1.0, .02, .24)
    w.put(P.boat(0), 26, 1.5, 64, 1, .004, .06)
    w.put(P.boat(1), 7, -1, 80, 1, .004, .06)
    w.put(P.boat(0), -30, 1, 110, 1, .004, .06)
    mark(w, "b", 41, 0, .3)
    for la, lo, r_, c in ((40, 76, .27, "#FFD98A"), (8, 82, .15, "#BFE3FF"), (-22, 78, .16, "#FFD98A"), (-46, 96, .16, "#BFE3FF"), (14, 128, .14, "#BFE8C8")):
        w.tile(disc(r_), G + .005, mat(c, "stone"), la, lo, b=.002)
    # B: gears on the new side
    w.put(P.gears(), 40, 76, 0, .98, G, .24)
    w.put(P.modernhouse(1), 57, 92, 0, .92, G, .11)
    mark(w, "d", 41, 76, .25)
    # C: scaffold at the second crossing
    w.put(P.scaffold(), 41, 171, 0, 1.0, G * .6, .2)
    w.put(P.footbridge(.42), 30, 180, 0, 1.0, .02, .2)
    w.put(P.boat(1), 14, 180, 95, 1, .004, .06)
    w.put(P.boat(0), -8, 181, 70, 1, .004, .06)
    mark(w, "c", 40, 176, .22)
    # D: square with the signpost
    w.put(P.signpost(), 40, -76, 0, 1.0, G, .2)
    mark(w, "a", 41, -76, .33)
    # further bridges
    for la, hd in ((-14, 0), (-50, 180), (64, 0)):
        w.put(P.footbridge(.4, color=("#EC55B2", "#FF6B3D", "#F6F4F2")[abs(la) % 3]), la, 0, hd, 1, .02, .2)
    for la in (-24, 62):
        w.put(P.footbridge(.4, color="#F6F4F2"), la, 180, 0, 1, .02, .2)
    # old half: brick houses in a crooked old town, a small tower
    walls = ("#B9482F", "#D88A4E", "#F0D9B0", "#A83F32", "#E9C07A", "#C75B38")
    H = [P.townhouse(k, walls[i], ("#8C3B2A", "#2D3A66", "#6B4A3A")[i % 3], .165, .15, fl, 0, ("#1FA77A", "#2F7BEA", "#1C1533")[i % 3], i not in (2, 4)) for i, (k, fl) in enumerate(((0, 2), (1, 2), (2, 2), (0, 1), (0, 2), (1, 3)))]
    w.put(P.clocktower("#D88A4E", .3), 66, -88, 0, .85, G, .11)
    r = np.random.default_rng(9)
    k = 0
    for la in (57, 24, 9, -6, -21, -36, -52, -68):
        c = math.cos(math.radians(la))
        n = max(2, int(130 * c / 13.5))
        for i in range(n):
            lo = -90 + (i - (n - 1) / 2) * 13.2 / c + r.uniform(-1, 1)
            if abs(((lo + 90 + 180) % 360) - 180) * c > 63 or not w.free(la, lo, .078):
                continue
            if r.random() < .16:
                continue
            w.put(H[k % 6], la + r.uniform(-.8, .8), lo, (0 if la > 3 else 180) + r.uniform(-9, 9), 1, G, .088)
            k += 1
    # new half: white houses with wide spacing, plazas, solar roofs
    M = [P.modernhouse(i) for i in range(6)]
    k = 0
    for la in (62, 22, 3, -17, -37, -58, -76):
        c = math.cos(math.radians(la))
        n = max(1, int(126 * c / 17))
        for i in range(n):
            lo = 90 + (i - (n - 1) / 2) * 17 / c + (4 if k % 2 else 0)
            if abs(lo - 90) * c > 60 or not w.free(la, lo, .088):
                continue
            w.put(M[k % 6] if k % 4 != 3 else P.solar(3), la, lo, (0 if la > 3 else 180) + r.uniform(-14, 14), .92, G, .115)
            k += 1
    for i, (la, lo) in enumerate(((12, 112), (-8, 62), (-27, 100), (-46, 72), (30, 118))):
        if w.free(la, lo, .07):
            w.tile(disc(.085), G + .006, (mat("#FFC21A", rough=.8), mat("#FF7A45", rough=.8), green2)[i % 3], la, lo, b=.002)
            w.put(P.crowd(30 + i, n=4, spread=.045), la, lo, 0, 1, G + .006, .09)
    # both banks: cafes on the old side, benches and bikes on the new one
    for i, la in enumerate(range(-66, 62, 9)):
        c = math.cos(math.radians(la))
        for side in (-1, 1):
            t = math.atan2(math.sin(math.radians(la)), c)
            lo = side * (river(t) + 5.6 + 1.6 * (i % 2)) / c
            if not w.free(la, lo, .035):
                continue
            k = (i + (side > 0)) % 4
            me = (P.parasol(P.PINK), P.tree("cloud", P.GREENS[i % 4], i), P.crowd(50 + i, n=3, spread=.034), P.tree("round", P.GREENS[(i + 1) % 4], i))[k] if side < 0 else (P.tree("round", P.GREENS[i % 4], i), P.bench(), P.bike(P.TOPS[i % 7]), P.crowd(70 + i, n=3, spread=.034))[k]
            w.put(me, la, lo, 90 * side if side > 0 and k in (1, 2) else 0, .92, G, .05)
    dry = lambda a, o: abs(math.degrees(math.asin(np.clip(direction(a, o)[0], -1, 1)))) > 19
    T0 = [P.tree(k, c, i) for i, (k, c) in enumerate((("cloud", "#2F8F57"), ("round", "#3FA163"), ("cone", "#247A4C")))]
    w.scatter(T0, 60, .046, (-85, 82), scale=(.75, 1.05), h=G, test=dry)
    w.scatter([P.tree("bush", "#3F9E55", 1)], 34, .03, (-85, 82), h=G, test=dry)
    w.scatter([P.lamp()], 20, .02, (-60, 70), h=G, test=dry)
    townsfolk(w, 56, (-60, 72), 5, G)
    # ring: deck, edges, rails, promenade
    p = Part()
    W, E, D = mat("#F6F4F2", rough=.35), mat("#EC55B2", rough=.4), mat("#E2B072", "wood", grain=(9, 9, 9))
    n = 180
    a = np.linspace(0, TAU, n, endpoint=False)

    def hoop(prof, m):
        v = np.array([ring.X * math.cos(t) * r + ring.Y * math.sin(t) * r + ring.N * h for t in a for r, h in prof])
        q = len(prof)
        p.add(v, [(i * q + j, i * q + (j + 1) % q, ((i + 1) % n) * q + (j + 1) % q, ((i + 1) % n) * q + j) for i in range(n) for j in range(q)], m)

    r0, r1 = ring.r0, ring.r1
    hoop([(r0, -.03), (r1 - .02, -.03), (r1, -.012), (r1, .0), (r0, .0)], W)
    hoop([(r0 + .155, .0), (r1 - .016, .0), (r1 - .016, .006), (r0 + .155, .006)], D)
    hoop([(r1 - .012, .0), (r1 + .003, .0), (r1 + .003, .012), (r1 - .012, .012)], E)
    hoop([(r0 - .003, -.032), (r0 + .012, -.032), (r0 + .012, .006), (r0 - .003, .006)], E)
    hoop([(r1 - .006, .046), (r1 - .001, .046), (r1 - .001, .051), (r1 - .006, .051)], W)
    w.put_frame(p.mesh("ring"), np.eye(3), np.zeros(3))
    post = Part()
    post.box(.004, .004, .048, W, b=.0005)
    post = post.mesh("post")
    for i in range(120):
        q = i * 3
        w.put_frame(post, ring.frame(q), ring.at(q, r1 - .0035, .003))
    g = np.random.default_rng(12)
    rp = r1 - .075
    for i in range(36):
        q = i * 10 + g.uniform(-2, 2)
        if station and 243 < q < 297:
            continue
        k = i % 6
        if k == 0:
            pot = Part()
            pot.cyl(.026, .024, W, n=16)
            P.blob(pot, .034, mat(P.GREENS[i % 4], "flock"), 0, 0, .05, i, .12, 16)
            w.put_frame(pot.mesh("pot"), ring.frame(q), ring.at(q, rp, .006))
        elif k == 1:
            w.put_frame(P.lamp(), ring.frame(q), ring.at(q, r1 - .03, .006), .9)
        elif k == 2:
            w.put_frame(P.bench(), ring.frame(q, 180), ring.at(q, r1 - .05, .006), .9)
        elif k == 3:
            w.put_frame(P.bike(P.TOPS[i % 7]), ring.frame(q, 180 * (i % 2)), ring.at(q, rp, .006), .95)
        for j in range(g.integers(1, 3)):
            q2 = q + g.uniform(2.5, 7)
            if not (station and 243 < q2 < 297):
                w.put_frame(P.anyone(g, bend=0), ring.frame(q2, g.choice([90, -90, 0, 180]) + g.uniform(-20, 20)), ring.at(q2, rp + g.uniform(-.03, .035), .006), .95)
    if station:
        me = P.station(.5, "#F6F4F2")
        flat = ring_station(ring)
        w.put_frame(flat, np.eye(3), np.zeros(3))
    # struts carry the ring
    for q in (15, 75, 135, 195, 225 + 90, 345 - 0):
        s = Part()
        a0, a1 = ring.at(q, .97), ring.at(q, r0 + .01, -.015)
        s.tube([a0, a1], .014, W, 10)
        w.put_frame(s.mesh("strut"), np.eye(3), np.zeros(3))
    return w


def ring_station(ring, psi=270.0, L=.5):
    """the station bent into the plane of the ring (planet side)"""
    src = P.station(L, "#F6F4F2")
    me = src.copy()
    v = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get("co", v)
    v = v.reshape(-1, 3)
    # undo the bend of the planet
    d = v + (0, 0, 1)
    r = np.linalg.norm(d, axis=1)
    u = d / r[:, None]
    a = np.arccos(np.clip(u[:, 2], -1, 1))
    k = np.where(np.sin(a) > 1e-7, a / np.maximum(np.sin(a), 1e-7), 1)
    x, y, h = u[:, 0] * k, u[:, 1] * k, r - 1
    # platform outside the track, looking inwards: x runs along the ring, y outwards
    R = ring.rail + y
    ang = np.radians(psi) + x / ring.rail
    q = R[:, None] * (np.cos(ang)[:, None] * ring.X + np.sin(ang)[:, None] * ring.Y) + (h + .001)[:, None] * ring.N
    me.vertices.foreach_set("co", q.ravel())
    me.update()
    return me


# ---------------------------------------------------------------- 3 KI im Arbeitsalltag
def world3(center=(0, 0, 0), turn=0.0, scale=1.0):
    w = Planet("w3", center, turn, scale, Loop(24), 41)
    sphere(w, mat("#1F1850", "stone", scale=60), 1.0)
    add_station(w, lit=True)
    # hexagon-like plates on a spiral grid, each with its own violet
    n = 150
    V = ("#3D3192", "#45389F", "#352A84", "#5546B0", "#3A2E8C")
    g = np.random.default_rng(2)
    pts = [np.array([math.sqrt(1 - z * z) * math.cos(i * 2.399963), math.sqrt(1 - z * z) * math.sin(i * 2.399963), z]) for i in range(n) for z in [1 - 2 * (i + .5) / n]]
    from scipy.spatial import SphericalVoronoi
    sv = SphericalVoronoi(np.array(pts))
    sv.sort_vertices_of_regions()
    for i, reg in enumerate(sv.regions):
        d = pts[i]
        F = frame(d)
        q, _ = to_local(F, sv.vertices[reg])
        poly = Polygon(q).buffer(-.012 - .012).buffer(.012, quad_segs=3)
        m = mat("#2FA98C", "flock", scale=110) if i % 9 == 4 else mat(V[g.integers(5)], "stone")
        poly = poly.difference(w.loop.corridor(F))
        poly = poly.buffer(-.01).buffer(.01, quad_segs=3)
        t = Part()
        t.slab(poly, .012, m, b=.004, s=.12, base=-.02)
        if t.v:
            w.put_frame(t.mesh("plate", 1.0), F, d)
    # small lights in the joints
    dot = Part()
    dot.ball(.006, mat("#4FE3CF", "glow", emit=1.8), 0, 0, .004, 8)
    dot = dot.mesh("dot")
    for v in sv.vertices[::2]:
        if not w.loop.near(v, .01):
            w.put_dir(dot, v)
    # A: pavilion with robots that take over the filing
    w.put(P.pavilion(0), 41, 0, 0, 1.05, .012, .22)
    for la, lo, k, hd in ((29, -11, "wave", 10), (28, 14, "carry", 160)):
        w.put(P.robot(k), la, lo, hd, 1, .012, .04)
    w.put(P.anyone(np.random.default_rng(3), "walk"), 27.5, 2, 90, 1, .012, .03)
    mark(w, "a", 41, 0, .23)
    # B: observatory
    w.put(P.observatory(), 43, 104, 0, 1.0, .01, .2)
    w.put(P.dish(), 27, 88, 20, .95, .012, .07)
    w.put(P.dish(.06), 29, 122, -30, .9, .012, .06)
    mark(w, "b", 44, 104, .33)
    # C: laboratory between greenhouses
    w.put(P.pavilion(1), 39, 180, 0, 1.05, .012, .22)
    w.put(P.nighthouse(2), 56, 158, 0, .95, .012, .11)
    w.put(P.nighthouse(2), 56, 203, 0, .8, .012, .1)
    w.put(P.robot("carry"), 27, 170, 200, 1, .012, .04)
    mark(w, "c", 40, 180, .22)
    # D: team around the table
    w.put(P.class_(), 41, 254, 0, 1.1, .012, .19)
    w.put(P.planboard(.2, .13, "notes"), 53, 254, 0, .9, .012, .1)
    mark(w, "d", 42, 254, .22)
    # pole: mast and antennas
    w.put(P.mast(.4), 78, 176, 0, 1, .012, .05)
    w.put(P.mast(.28), 72, 146, 0, .9, .012, .05)
    w.put(P.nighthouse(0), 68, 212, 0, 1, .012, .1)
    w.put(P.dish(.085), 66, 178, 180, 1, .012, .09)
    # houses with bright windows
    H = [P.nighthouse(k) for k in (0, 1, 3, 4, 0, 7, 6)]
    k = 0
    r = np.random.default_rng(3)
    for la in (58, 12, -6, -24, -42, -60, -76):
        c = math.cos(math.radians(la))
        m = int(360 * c / 21)
        for i in range(m):
            lo = i * 360 / m + (9 if k % 2 else 0) + r.uniform(-3, 3)
            if not w.free(la, lo, .088) or r.random() < .22:
                continue
            w.put(H[k % 7], la + r.uniform(-3, 3), lo, (0 if la > 3 else 180) + r.uniform(-20, 20), r.uniform(.85, 1.05), .01, .11)
            k += 1
    for a, o, h in ((24, -30, .2), (8, 24, .26), (52, 60, .3), (30, 140, .24), (12, 200, .28), (50, -140, .3), (-10, -70, .26), (-16, 110, .3), (18, 300, .3)):
        w.put(P.drone(), a, o, o, 1, h)
    G = [P.glowtree(c, i) for i, c in enumerate(("#FFB52E", "#FF6CC4", "#4FE3CF", "#FFB52E"))]
    w.scatter(G, 58, .055, (-86, 74), scale=(.8, 1.1))
    w.scatter([P.lamp(True, color="#F6F4F2")], 30, .025, (-70, 72))
    w.scatter([P.robot("stand"), P.robot("wave"), P.robot("carry")], 20, .035, (-60, 70))
    w.scatter([P.tree("bush", "#2FA98C", 1), P.tree("bush", "#3FB5B0", 5)], 26, .032, (-86, 74))
    townsfolk(w, 34, (-60, 70), 6)
    return w


WORLDS = (world0, world1, world2, world3)
