"""The parts of the marble run. Every part has the same scale and hands the two marbles over at its connectors.

build_<name>() models one part and returns
  frame   (x0, x1, v0, v1)  picture section in marble diameters, v = height on the screen
  wall    colour of the page behind it, or zones
  path    way of a marble's centre, list of (x, y, z)
  masks   [(objects, [(from, to), ...])]  what covers a marble while it is on this stretch of the path (0..1)
  movers  {name: dict(objects, pivot, ...)}  parts that move on the page
  rest    [(share of the path), ...]  where the two marbles stand in the still picture
"""
import json
import math
import os
import random

from lib import *

HERE = os.path.dirname(os.path.abspath(__file__))


class Way:
    """collects the path of the marbles piece by piece and remembers where the pieces begin and end"""

    def __init__(self):
        self.p, self.marks = [], {}

    def add(self, name, pts):
        pts = [Vector(q) for q in pts]
        if self.p and (self.p[-1] - pts[0]).length < 1e-3:
            pts = pts[1:]
        a = max(0, len(self.p) - 1)
        self.p += pts
        self.marks[name] = (a, len(self.p) - 1)
        return pts

    def lengths(self):
        L = [0]
        for a, b in zip(self.p, self.p[1:]):
            L.append(L[-1] + (b - a).length)
        return L

    def span(self, *names, pad=0.0):
        L = self.lengths()
        a = min(self.marks[n][0] for n in names)
        b = max(self.marks[n][1] for n in names)
        return max(0, (L[a] - pad) / L[-1]), min(1, (L[b] + pad) / L[-1])


def inward(P):
    """up vector inside the plane of the wall, turned to the upper side of a track that may run either way"""
    def f(i):
        a, b = P[max(i - 1, 0)], P[min(i + 1, len(P) - 1)]
        t = Vector(b) - Vector(a)
        return Vector((-t.z, 0, t.x))
    return f


def gutter(P, mat, ri=.63, th=.1, coll=None, uscale=1, ends=True, cols=None, vmat=None):
    """half pipe below the way P (P runs to the right); returns (back half, front half)"""
    P = [Vector(p) for p in P]
    up = inward(P)
    fr = frames(P, up)
    C = [p - u * (ri - RB) for p, _, _, u in fr]
    back = link(sweep(C, gutter_profile(ri, th, -1, n=20), up, uscale=uscale, cols=cols), "gutter back", mat, None, coll)
    front = link(sweep(C, gutter_profile(ri, th, 1, n=20), up, uscale=uscale, cols=cols), "gutter front", mat, None, coll)
    return back, front


def rails(P, mat, coll=None, r=.075, gap=.36, up=None, ties=1.15, tmat=None):
    """two round bars that carry the marble, with ties below; P runs to the right; returns (back, front, ties)"""
    P = [Vector(p) for p in P]
    up = up or inward(P)
    fr = frames(P, up)
    drop = math.sqrt((RB + r) ** 2 - gap ** 2)
    a = link(tube([p - s * gap - u * drop for p, _, s, u in fr], r, 14), "rail back", mat, None, coll)
    b = link(tube([p + s * gap - u * drop for p, _, s, u in fr], r, 14), "rail front", mat, None, coll)
    out, L = [], 0
    if ties:
        nxt = ties / 2
        for (p0, *_), (p, t, s, u) in zip(fr, fr[1:]):
            L += (p - p0).length
            if L < nxt:
                continue
            nxt += ties
            c = p - u * drop
            bow = [c - s * gap, c - s * gap - u * .2, c - u * .3, c + s * gap - u * .2, c + s * gap]
            out.append(link(tube(fillet3(bow, .16, .05), .05, 10), "tie", tmat or mat, None, coll))
    return a, b, out


def pipe(P, coll=None, col=ROSE, r=.66, density=.12, rings=True, rmat=None):
    """clear tube around the way"""
    o = [link(tube(P, r, 40, caps=False), "pipe", acrylic(col, density), None, coll)]
    if rings:
        for i in (0, -1):
            o.append(collar(P[i], Vector(P[1]) - Vector(P[0]) if i == 0 else Vector(P[-1]) - Vector(P[-2]), rmat, coll))
    return o


COVERS = []  # front halves of all collars, only drawn when the covers are made


def collar(p, d, mat=None, coll=None, r=.66, h=.34, cover=True):
    key = ("collar", r, h)
    ring = rounded([(r - .02, -h / 2), (r + .13, -h / 2), (r + .13, h / 2), (r - .02, h / 2), (r - .02, -h / 2)], .035)
    if key not in MESHES:
        MESHES[key] = lathe(ring, 48)
        MESHES[("half", *key)] = lathe(ring, 24, 35, -90, 90)
    axis = Vector(d).normalized()
    face = Vector((0, -COSP, SINP))
    face = (face - axis * face.dot(axis)).normalized()
    m = Matrix.Identity(4)
    m.col[0][:3], m.col[1][:3], m.col[2][:3] = face, axis.cross(face), axis
    m = T(p) @ m
    if cover:
        half = link(MESHES[("half", *key)], "cover", mat or metal(rough=.12), m)
        half.hide_render = True
        COVERS.append(half)
    return link(MESHES[key], "collar", mat or metal(rough=.12), m, coll)


def bar(x0, x1, z, y, w=.34, h=.5, mat=None, coll=None):
    """flat beam across the back with countersunk screws at both ends"""
    o = [link(box(x1 - x0, w, h, .06), "bar", mat, T(((x0 + x1) / 2, y, z)), coll)]
    for x in (x0 + .32, x1 - .32):
        o += screw(T((x, y - w / 2, z)) @ R("X", 90), .1, None, coll)
    return o


def clamp(x, y, z, mat, coll=None):
    """block that holds a track on its post"""
    o = [link(box(.42, .5, .3, .05), "clamp", mat, T((x, y, z)), coll)]
    o += screw(T((x, y - .25, z)) @ R("X", 90), .08, None, coll)
    return o


def hop(a, b, h, n=9):
    """parabola from a to b with height h over the higher one"""
    a, b = Vector(a), Vector(b)
    top = max(a.z, b.z) + h
    out = []
    for i in range(n + 1):
        s = i / n
        p = a.lerp(b, s)
        # parabola through both ends with the wanted top
        A, B = top - a.z, top - b.z
        m = math.sqrt(A) / (math.sqrt(A) + math.sqrt(B))
        p.z = top - (A if s < m else B) * ((s - m) / (m if s < m else 1 - m)) ** 2
        out.append(p)
    return out


# ------------------------------------------------------------------ 0 Projekte & Prozesse: sorted lanes and stairs
def build_ordnung():
    W = ROSE
    studio(W)
    front_extra.clear()
    red, dark, rose, steel = lacquer(TOMATO), lacquer(WINE, .25), lacquer(WHITE, .25), metal(rough=.1)
    pink = lacquer(PINK)
    way = Way()
    y = -2.05
    x0, x1 = -5.7, 6.1
    way.add("in", [(x0, y, 1), (x0, y, -1.2)])
    ramp = fillet3([(x0, y, -.9), (x0, y, -2.25), (x1 - 1.6, y, -3.95), (x1, y, -4.18), (x1, y, -6)], [1.05, 3, 1.15], .1)
    way.add("ramp", ramp)
    zr = lambda x: -2.25 - (x - x0) * (1.70 / (x1 - 1.6 - x0))
    cut = [p for p in ramp if p.z < -.95 and p.x < x1 - 1.35]
    back, front = gutter(cut, pink)
    pipe([(x0, y, 1.2), (x0, y, -.85)], rmat=dark)
    collar((x0, y, .32), (0, 0, 1), dark)
    pipe([p for p in ramp if p.x > x1 - 1.45 and p.z > -5.6], rmat=dark)
    # five test tubes with sorted marbles
    xs = [-3.95, -2.05, -.15, 1.75, 3.65]
    kinds = [lacquer("#ffffff", .16), pink, lacquer(AMBER), red, dark]
    counts = [3, 5, 4, 6, 4]
    zb = -10.35
    tube_y = -1.35
    for x, mat, n in zip(xs, kinds, counts):
        top = zr(x) - 1.35
        link(lathe(rounded([(0, 0, 0), (.45, .02, .2), (.62, .32, .3), (.62, top - zb, 0)], .2, 8), 48), "test tube", acrylic(ROSE, .1), T((x, tube_y, zb - .62)))
        collar((x, tube_y, top - .72), (0, 0, 1), dark, r=.62, h=.22, cover=False)
        for i in range(n):
            marble((x + .02 * (-1) ** i, tube_y + .03 * (i % 2), zb + i * .985), mat)
        # gate in the gutter above the tube
        g = link(box(1.02, .05, .62, .02), "gate", dark, T((x, y - .74, zr(x) - .28)) @ R("Y", 8.2))
        for dx in (-.34, .34):
            front_extra.extend(screw(T((x + dx, y - .765, zr(x + dx) - .28)) @ R("X", 90), .07))
        front_extra.append(g)
    for z in (-6.55, -9.55):
        bar(-5.2, 4.9, z, -.62, mat=red)
        for x in (-4.75, 4.45):
            post(x, z, -.5)
        for x in xs:
            link(box(.5, .42, .34, .05), "holder", steel, T((x, -.72, z)))
            link(lathe([(.64, -.17), (.74, -.17), (.74, .17), (.64, .17), (.64, -.17)], 40), "ring", steel, T((x, tube_y, z)))
    for x in (-4.6, -.95, 2.7):
        post(x, zr(x) - .85, y + .05, r=.11)
        clamp(x, y, zr(x) - .86, dark)
    # fall on the right and the stairs back to the left
    fall_z = -10.9
    pipe([(x1, y, -5.75), (x1, y, -9.6)], rmat=dark, rings=False)
    collar((x1, y, -9.6), (0, 0, 1), dark)
    collar((x1, y, -7.5), (0, 0, 1), dark)
    post(x1, -7.5, y + .7, r=.11)
    way.add("fall", [(x1, y, -6), (x1, y, fall_z)])
    steps, w, d = 7, 1.42, .42
    p = Vector((x1, y, fall_z))
    for i in range(steps):
        cx = x1 - i * w
        top = fall_z - RB - i * d
        link(box(w - .05, 1.5, .95, .12, 4), "step", red if i % 2 else pink, T((cx, y, top - .475)))
        screw(T((cx, y - .75, top - .5)) @ R("X", 90), .1)
        if i:
            q = Vector((cx, y, fall_z - i * d))
            way.add(f"hop{i}", hop(p, q, .62 if i > 1 else .75))
            p = q
    for i in range(0, steps, 2):
        post(x1 - i * w, fall_z - RB - i * d - .5, y + .7, r=.13)
    end = Vector((x1 - steps * w + .1, y, fall_z - steps * d - .9))
    way.add("last", hop(p, end, .5))
    zo = -16.9
    way.add("out", [end, (end.x, y, zo - 1)])
    funnel_in(end.x, y, end.z - .1, dark)
    pipe([(end.x, y, end.z - .95), (end.x, y, zo - 2)], rmat=dark)
    return dict(frame=(-7.7, 7.7, zo * COSP + y * SINP, y * SINP), wall=W, way=way,
                masks=[([front, *front_extra], [way.span("ramp")])], rest=[.17, .205])


front_extra = []


def shell_profile(ri, th, flip=False):
    """outer half of a pipe (behind the bend), open towards the inside of the curve"""
    n = 18
    A = [(ri * math.cos(-math.pi + math.pi * i / n), ri * math.sin(-math.pi + math.pi * i / n)) for i in range(n + 1)]
    B = [((ri + th) * math.cos(-math.pi + math.pi * i / n), (ri + th) * math.sin(-math.pi + math.pi * i / n)) for i in range(n + 1)]
    return A + B[::-1]


def funnel_in(x, y, z, mat, r=1.15, coll=None):
    """small catching funnel on top of a pipe"""
    ring = rounded([(.62, -.75), (.72, -.75), (.75, -.5), (r + .06, 0), (r, .06), (r - .06, .02), (.66, -.46), (.62, -.75)], .05)
    half = link(lathe(ring, 28, 35, 180, 360), "cover", mat, T((x, y, z)))
    half.hide_render = True
    COVERS.append(half)
    return link(lathe(ring, 56), "catch", mat, T((x, y, z)), coll)


# ------------------------------------------------------------------ 1 Agile Transformation: the loop of the logo
def build_schleife():
    W = os.environ.get("KB_WALL", TOMATO)
    studio(W)
    dark, steel = lacquer(WINE, .25), metal(rough=.1)
    k = 11.6 / 108.6
    L = lambda x, y, d: Vector(((x - 192.3) * k, d, -2.75 - (y - 5.3) * k))
    c = [L(203.5, 5.3, -2.2), L(138.1, 5.3, -2.2), L(138.1, 58.8, -2.3), L(185, 58.9, -2.5), L(222.5, 15.3, -2.75), L(246.5, 15.3, -2.6), L(246.5, 58.9, -1.9), L(219, 58.9, -1.25), L(205.4, 43.5, -1.05)]
    r = [k * v for v in (13.5, 13, 24, 20, 11, 11, 24)]
    loop = fillet3(c, r, .07)
    way = Way()
    x_in = loop[0].x + 1.1
    inn = fillet3([(x_in, -2.2, 1.6), (x_in, -2.2, loop[0].z), loop[0]], 1.05, .08)
    way.add("in", inn)
    way.add("loop", loop)
    # from the end of the loop back down behind the lower strand
    e = loop[-1]
    zo = -13.4
    out = fillet3([e, (e.x - .75, -1.0, e.z + .85), (e.x - 1.75, -.95, e.z + .62), (e.x - 2.0, -.95, e.z - 1.2), (e.x - 2.0, -1.0, -10.2), (e.x - 2.0, -2.05, -11.4), (e.x - 2.0, -2.05, zo - 1)], [.7, .75, .8, 1.0, 1.0], .08)
    way.add("out", out)
    # ribbon tray: floor towards the wall, a rim on both sides, coloured from magenta to amber
    n = len(loop)
    a, b, m = [np.array(lin(c)) for c in ([MAGENTA, "#f03aa0", "#ff9fd4"] if W == TOMATO else [MAGENTA, "#ff5a2a", AMBER])]
    def col(i):
        x = (loop[i].x - min(p.x for p in loop)) / (max(p.x for p in loop) - min(p.x for p in loop))
        q = a * (1 - x) + b * x if x < .5 else None
        s = x * 2
        return tuple(a * (1 - s) + b * s) if s < 1 else tuple(b * (2 - s) + m * (s - 1))
    h, w, t = .62, .66, .1
    prof = [(-w - t, h), (-w, h), (-w, -.52), (w, -.52), (w, h), (w + t, h), (w + t, -.52 - t), (-w - t, -.52 - t)]
    prof = [(p[0], p[1]) for p in rounded_loop(prof, .045)]
    split = [i for i, p in enumerate(loop) if p.y > -1.65][0]
    front_part = loop[:split + 1]
    tray1 = link(sweep(front_part, prof, (0, -1, 0), cols=col), "ribbon", vcolor())
    tray2 = link(sweep(loop[split:], prof, (0, -1, 0), cols=lambda i: col(i + split)), "ribbon end", vcolor())
    # screws along the floor of the ribbon and distance pieces to the wall
    pts = resample(loop, .1)
    fr = frames(pts, (0, -1, 0))
    for f in (.06, .19, .315, .43, .545, .665, .775, .885):
        p, tt, s, u = fr[int(f * (len(fr) - 1))]
        for q in (-.42, .42):
            c0 = p + s * q - u * .52
            screw(T(c0) @ R("X", 90), .075)
        post(p.x, p.z, p.y + .6, r=.16, foot=dark)
    pipe([p for p in inn if p.x > loop[0].x + .3 or p.z > loop[0].z + .3], rmat=dark, density=.1)
    collar((x_in, -2.2, -.35), (0, 0, 1), dark)
    pipe(out[2:], density=.1, rmat=dark)
    collar((e.x - 2.0, -2.05, -12.2), (0, 0, 1), dark)
    # crossing: the front strand covers marbles on the way behind it
    return dict(frame=(-7.7, 7.7, zo * COSP - 2.05 * SINP, -2.05 * SINP), wall=W, way=way,
                masks=[([tray1], [(way.span("loop")[1] - .055, way.span("out")[1])])], rest=[.30, .345])


# ------------------------------------------------------------------ 2 Hybride Zusammenarbeit: wood meets metal and acrylic
def groove(half=0, w=.78, h=.62, r=.6, n=16):
    """solid bar with a round groove on top; half: -1 back, 1 front; the marble's centre is the origin"""
    lift = -(r - RB)
    top = -.12
    a0 = math.asin((top - lift) / r)
    A = [(r * math.cos(q), lift + r * math.sin(q)) for q in [math.pi - a0 + (2 * a0 + math.pi) * i / (2 * n) for i in range(2 * n + 1)]]
    A = [(x, z) for x, z in A]
    bot = lift - r - .22
    e = .06
    left = [(-w, bot + e), (-w, top - e), (-w + e, top)]
    right = [(w - e, top), (w, top - e), (w, bot + e), (w - e, bot)]
    if half == 0:
        return left + A + right + [(-w + e, bot)]
    if half < 0:
        return left + A[:n + 1] + [(0, bot), (-w + e, bot)]
    return A[n:] + right + [(0, bot)]


def woodrun(P, mat, coll=None):
    P = [Vector(p) for p in P]
    up = inward(P)
    return (link(sweep(P, groove(-1), up), "wood back", mat, None, coll), link(sweep(P, groove(1), up), "wood front", mat, None, coll))


def arch_block(w=2.6, h=1.3, r=.75):
    o = [(-w / 2, 0), (-r, 0)] + [(r * math.cos(math.pi - math.pi * i / 20), r * math.sin(math.pi * i / 20)) for i in range(1, 20)] + [(r, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)]
    return o


def build_wippe():
    W = PINK
    studio(W)
    dark, red, steel, rose = lacquer(WINE, .25), lacquer(TOMATO), metal(rough=.1), lacquer(ROSE, .25)
    beech, oak = wood(), wood("#c98a58", "#8a5230")
    y = -2.05
    way = Way()
    xe = -1.5
    a = fillet3([(xe, y, 1.6), (xe, y, -1.95), (-6.0, y, -3.0), (-6.0, y, -4.85), (-4.15, y, -5.3)], [1.05, .6, .6], .08)
    way.add("wood", a)
    g1 = [p for p in a if p.z > -3.05 and p.z < -1.75 and p.x > -4.95 and p.x < xe - .35]
    b1, f1 = woodrun(g1[::-1], beech)
    g2 = [p for p in a if p.z < -4.95]
    b2, f2 = woodrun(g2, beech)
    # a strip of bent wood leads the marbles round the corner
    turn = [q for q in a if q.x < -5.05 and -5.0 < q.z < -2.6]
    bend = frames(turn, inward(turn))
    link(sweep(turn, [(-.78, -.66), (.78, -.66), (.78, -.8), (-.78, -.8)], inward(turn)), "bent wood", oak)
    for q in (.12, .42):
        pt, _, _, u = bend[int(q * (len(bend) - 1))]
        post((pt - u * .73).x, (pt - u * .73).z, y + .7, r=.13, screws=3)
    pipe([p for p in a if p.z > -1.75 or (p.z > -2.0 and p.x > xe - .5)], rmat=dark)
    collar((xe, y, -.35), (0, 0, 1), dark)
    # tower of blocks on a shelf
    shelf = -10.15
    link(box(4.9, 2.7, .42, .07), "shelf", beech, T((-5.0, -1.5, shelf - .21)))
    for x in (-6.6, -3.4):
        link(box(.3, 1.9, .9, .06, uvdir=1), "bracket", oak, T((x, -1.0, shelf - .8)))
        screw(T((x, -1.96, shelf - .8)) @ R("X", 90), .1)
    base = g2[0].z - .1 - .6 - .22
    z = shelf
    link(box(1.25, 1.25, 1.25, .08), "cube", red, T((-6.35, y, z + .63)))
    link(box(1.25, 1.25, 1.25, .08), "cube", beech, T((-3.75, y, z + .63)))
    z += 1.25
    link(extrude(arch_block(3.9, 1.35, .85), 1.25, .06), "arch", oak, T((-5.05, y, z)))
    z += 1.35
    top = base - .02
    for x, m, dz in ((-5.9, beech, .0), (-4.35, rose, .0)):
        zz = -5.72 - (x + 6.0) * .235 - .02
        link(cyl(.46, zz - z, .06, 40), "column", m, T((x, y, z)))
    link(box(1.0, 1.0, .5, .07), "slab", beech, T((-5.12, y, z + .25)))
    marble((-5.12, y - .05, z + .5 + .42), rose, r=.42)
    # upper gutter hangs on two pegs
    for x in (-4.9, -2.6):
        zz = -1.95 - (xe - x) * .233 - 1.0
        post(x, zz + .02, y + .55, r=.17, mat=beech, foot=oak, screws=0)
    # beam: turns on a ball bearing in front of a plate
    px, pz, off = 0.0, -7.05, .52
    L = 4.05
    beam = []
    B = T((px, y, pz))
    link(extrude(rounded_shape([(-1.75, -3.2), (1.75, -3.2), (.62, .72), (-.62, .72)], .42), .3, .07, holes=[arc(0, -1.75, .62, 0, 360, 40)[:-1]]), "stand", red, T((px, -.78, pz)))
    for x, zz in ((-1.2, -2.75), (1.2, -2.75), (0, -.72)):
        screw(T((px + x, -.94, pz + zz)) @ R("X", 90), .12)
        post(px + x, pz + zz, -.6, r=.16, screws=0)
    link(cyl(.3, 2.3, .04), "axle", steel, T((px, -.7, pz)) @ R("X", 90))
    plank = extrude(rounded_shape([(-L, .0), (L, .0), (L, .26), (-L, .26)], .11), 1.5, .05)
    link(plank, "plank", dark, B @ T((0, 0, off - .26)), beam)
    link(extrude(rounded_shape([(-L, .0), (L, .0), (L, .62), (-L, .62)], .1), .12, .04), "guard", dark, B @ T((0, .69, off - .26)), beam)
    link(extrude(rounded_shape([(-1.5, .0), (1.5, .0), (.72, -.78), (-.72, -.78)], .3), .5, .06), "yoke", dark, B @ T((0, -.42, off - .2)), beam)
    for x in (-3.55, 3.55):
        link(cyl(.24, 1.62, .06), "weight", steel, B @ T((x, .81, off - .44)) @ R("X", 90), beam)
    C = B @ T((0, -.72, 0)) @ R("X", 90)
    link(lathe(rounded([(.44, 0), (.62, 0), (.62, .2), (.44, .2), (.44, 0)], .03), 56), "bearing", steel, C, beam)
    link(lathe(rounded([(0, 0, 0), (.24, 0), (.24, .24), (0, .24, 0)], .03), 40), "bearing", steel, C, beam)
    link(lathe([(.24, .06), (.44, .06)], 40), "cage", satin("#1b0312", .5), C, beam)
    for i in range(9):
        q = math.radians(40 * i)
        link(sphere(.095, 24), "roller", steel, C @ T((.34 * math.cos(q), .34 * math.sin(q), .13)), beam)
    screw(C @ T((0, 0, .24)), .12, None, beam)
    lo, hi = 3.0, 12.5
    on = lambda d, deg: Vector((px + d * math.cos(math.radians(deg)) + (off + RB) * math.sin(math.radians(deg)), y, pz - d * math.sin(math.radians(deg)) + (off + RB) * math.cos(math.radians(deg))))
    way.add("beam", [on(-L + .1 + (2 * L - .2) * i / 60, lo + (hi - lo) * min(1, max(0, (i / 60 - .5) / .25))) for i in range(61)])
    # metal and acrylic on the right
    s = on(L - .1, hi)
    b = fillet3([s, (6.15, y, s.z - .62), (6.15, y, s.z - 2.3), (2.2, y, s.z - 3.35), (2.2, y, -14.6)], [.75, .75, 1.0], .08)
    way.add("steel", b)
    r1 = [p for p in b if p.x > s.x + .25 and p.z > s.z - .75 and p.x < 5.75]
    r2 = [p for p in b if p.z < s.z - 1.85 and p.x > 2.85 and p.x < 5.95]
    _, fr1, t1 = rails(r1, steel)
    _, fr2, t2 = rails(r2[::-1], steel)
    pipe([p for p in b if (p.x > 5.6 and p.z > s.z - 2.55 and p.z < s.z - .3)], rmat=red, density=.1)
    pipe([p for p in b if p.z < s.z - 2.4 and p.x < 3.0], rmat=dark, density=.1)
    collar((2.2, y, -12.6), (0, 0, 1), dark)
    sheet = rounded_shape([(-2.35, -2.6), (2.35, -2.6), (2.35, 2.6), (-2.35, 2.6)], .55)
    link(extrude(sheet, .14, .04), "sheet", acrylic(TOMATO, .8), T((4.55, -.95, s.z - 1.55)))
    for i in (-1, 1):
        for j in (-1, 1):
            link(cyl(.17, .85, .03), "standoff", steel, T((4.55 + i * 1.95, 0, s.z - 1.55 + j * 2.2)) @ R("X", 90))
            screw(T((4.55 + i * 1.95, -1.03, s.z - 1.55 + j * 2.2)) @ R("X", 90), .15)
    for p in (r1[len(r1) // 2], r2[len(r2) // 2], r2[len(r2) // 6]):
        link(cyl(.09, abs(p.y) - .9, .02), "pin", steel, T((p.x, -.9, p.z - .82)) @ R("X", 90))
        link(box(.3, .3, .4, .05), "clamp", steel, T((p.x, y + .1, p.z - .78)))
    zo = -14.0
    return dict(frame=(-7.7, 7.7, zo * COSP + y * SINP, y * SINP), wall=W, way=way,
                masks=[([f1, f2], [way.span("wood")]), ([fr1, fr2], [way.span("steel")])],
                movers={"beam": dict(objects=beam, pivot=(px, y, pz), angles=(lo, hi), length=L, off=off + RB)}, rest=[.30, .345], show=lo)


def rounded_shape(P, r, seg=6):
    return rounded_loop(P, r, seg)


# ------------------------------------------------------------------ 3 KI im Arbeitsalltag: light that runs ahead
def build_licht():
    W = WINE
    studio(W, sky=.62, key=.62)
    dark, steel = lacquer("#1f0314", .22), metal(rough=.08)
    body = lacquer("#5a0f3e", .3)
    y = -2.3
    way = Way()
    pts = [(5.7, y, 1.6), (5.7, y, -2.35), (-5.5, y, -5.55), (-5.5, y, -8.6), (2.7, y, -10.75), (2.7, y, -14.6)]
    b = fillet3(pts, [1.1, 1.15, 1.15, 1.0], .08)
    way.add("all", b)
    run1 = [p for p in b if -2.0 > p.z > -6.6 and p.x < 5.1 and (p.x > -5.45)]
    i1 = [i for i, p in enumerate(b) if p.x < 5.0][0]
    i2 = [i for i, p in enumerate(b) if p.x < -4.6][0]
    j1 = [i for i, p in enumerate(b) if i > i2 and p.x > -4.55][0]
    j2 = [i for i, p in enumerate(b) if i > j1 and p.x > 2.0][0]
    _, f1, _ = rails(b[i1:i2 + 1][::-1], steel)
    _, f2, _ = rails(b[j1:j2 + 1], steel)
    pipe(b[:i1 + 1], rmat=body, density=.1)
    collar((5.7, y, -.35), (0, 0, 1), body)
    pipe(b[i2:j1 + 1], rmat=body, density=.1)
    pipe(b[j2:], rmat=body, density=.1)
    collar((2.7, y, -12.9), (0, 0, 1), body)
    L = way.lengths()
    hues = ["#ff6cc4", "#ff62ae", "#ff5a92", "#ff5478", "#ff4e5c", "#ff4a40", "#ff5a30", "#ff7a26", "#ff9a30", "#ffb347", "#ffd08a"]
    lights, front, spans = [], [], []
    spots = [i1 + int((i2 - i1) * (q + .5) / 8) for q in range(8)] + [j1 + int((j2 - j1) * (q + .5) / 5) for q in range(5)]
    for n, i in enumerate(spots):
        p, t = b[i], (b[i + 1] - b[i - 1]).normalized()
        turn = 40 if n < 8 else -40
        axis = R("Z", turn) @ t
        face = Vector((0, -1, 0))
        face = (face - axis * face.dot(axis)).normalized()
        m = Matrix.Identity(4)
        m.col[0][:3], m.col[1][:3], m.col[2][:3] = face, axis.cross(face), axis
        m = T(p + Vector((0, 0, -.12))) @ m
        g = glow(hues[int(n * (len(hues) - 1) / (len(spots) - 1))], 15, "#ffd9ee")
        g = g.copy()
        g.name = f"light{n}"
        mine = []
        for a0, group in ((-90, front), (90, None)):
            ho = lathe(rounded([(1.12, -.17), (1.34, -.17), (1.34, .17), (1.12, .17), (1.12, -.17)], .05), 40, 35, a0, a0 + 180)
            li = lathe(rounded([(1.075, -.1), (1.125, -.1), (1.125, .1), (1.075, .1), (1.075, -.1)], .02), 40, 35, a0, a0 + 180)
            o1 = link(ho, "housing", body, m)
            o2 = link(li, "strip", g, m)
            rim = []
            for s in (-1, 1):
                rim.append(link(lathe(rounded([(1.17, s * .165), (1.27, s * .165), (1.27, s * .2), (1.17, s * .2), (1.17, s * .165)], .012), 40, 35, a0, a0 + 180), "strip", g, m))
            mine += [o2, *rim]
            if group is not None:
                group += [o1, o2, *rim]
        lights.append(dict(mat=g, centre=p, at=L[i] / L[-1]))
        q = p + Vector((0, 0, 1.28))
        post(p.x + .0, p.z - 1.48, y + .1, r=.09, mat=steel, foot=body, foot_r=.3)
        link(box(.3, .34, .3, .05), "foot", body, T((p.x, y + .02, p.z - 1.5)))
    # display between the runs: dots show the way ahead
    c = Vector((3.55, -.62, -7.35))
    link(box(5.0, .42, 2.5, .16, 4), "panel", dark, T(c))
    link(box(4.72, .06, 2.22, .02), "glass", lacquer("#14020d", .12, 1), T(c + Vector((0, -.22, 0))))
    for i in (-1, 1):
        for j in (-1, 1):
            post(c.x + i * 1.9, c.z + j * .75, -.45, r=.14, screws=0)
    cols, rows = 17, 7
    for i in range(cols):
        yy = 4.7 - 4.4 * (i / (cols - 1)) ** .8 + .7 * math.sin(i * .75)
        for j in range(rows):
            on = abs(j - yy) < .5
            near = abs(j - yy) < 1.5
            m = glow("#ff62ae" if i < 9 else "#ff8a3a", 5.5) if on else glow("#ff62ae", .22, "#6b1048") if near else satin("#47102f", .5)
            link(cyl(.085, .05, .012, 20), "dot", m, T(c + Vector((-2.05 + i * 4.1 / (cols - 1), -.25, -.87 + j * 1.74 / (rows - 1)))) @ R("X", 90))
    # light barrier at the entrance
    for s in (-1, 1):
        q = Vector((5.7 + s * 1.12, y, -1.35))
        link(box(.5, .62, .8, .1), "sensor", body, T(q))
        link(cyl(.16, .1, .02), "lens", glow("#ffd9ee", 8), T(q + Vector((-s * .22, 0, 0))) @ R("Y", -90 * s))
        link(cyl(.07, .06, .015, 20), "led", glow("#ff62ae", 9), T(q + Vector((0, -.3, .2))) @ R("X", 90))
        post(q.x, q.z, y + .2, r=.1, foot=body, screws=0)
    zo = -14.1
    return dict(frame=(-7.7, 7.7, zo * COSP + y * SINP, y * SINP), wall=W, way=way, lights=lights,
                masks=[([f1, f2, *front], [(0, 1)])], rest=[.36, .395])


def rounded_loop(P, r, seg=3):
    """rounds every corner of a closed outline"""
    n = len(P)
    Q = [Vector((*p,)) for p in P]
    out = []
    for i in range(n):
        a, b, c = Q[i - 1], Q[i], Q[(i + 1) % n]
        u, w = (a - b), (c - b)
        q = min(r, u.length * .45, w.length * .45)
        p0, p1 = b + u.normalized() * q, b + w.normalized() * q
        for j in range(seg + 1):
            s = j / seg
            out.append(tuple(p0 * (1 - s) ** 2 + b * 2 * s * (1 - s) + p1 * s * s))
    return out


# ------------------------------------------------------------------ start: too many topics in one funnel
def pile(n, wall_r, z0, seed=4, r=.47, steps=900):
    """lets n marbles fall into a round vessel with the inner radius wall_r(z) and returns where they come to rest"""
    rng = np.random.default_rng(seed)
    P = np.stack([rng.uniform(-1.6, 1.6, n), rng.uniform(-1.6, 1.6, n), z0 + 2 + np.arange(n) * .28], -1)
    Q = P.copy()
    for k in range(steps):
        V = (P - Q) * .96
        Q = P.copy()
        P = P + np.clip(V, -.12, .12) + np.array([0, 0, -.012])
        for _ in range(8):
            d = P[:, None] - P[None]
            l = np.sqrt((d ** 2).sum(-1)) + np.eye(n) * 9
            push = np.clip(2 * r - l, 0, None) * .5
            P = P + (d / l[..., None] * push[..., None]).sum(1) * .55
            R0 = np.sqrt(P[:, 0] ** 2 + P[:, 1] ** 2) + 1e-6
            w = wall_r(P[:, 2])
            slope = (wall_r(P[:, 2] + .01) - wall_r(P[:, 2] - .01)) / .02
            nrm = np.sqrt(1 + slope ** 2)
            deep = np.clip((R0 - w) / nrm + r, 0, None)
            P[:, 0] -= P[:, 0] / R0 * deep / nrm
            P[:, 1] -= P[:, 1] / R0 * deep / nrm
            P[:, 2] += deep * slope / nrm
            P[:, 2] = np.maximum(P[:, 2], z0 + r)
    return P


def gear(r, teeth, depth=.32, m=.2, holes=5, hub=.3):
    """spur gear, axis along y"""
    o = []
    for i in range(teeth):
        a = 2 * math.pi * i / teeth
        w = 2 * math.pi / teeth
        for f, q in ((-.29, -m), (-.17, m * .9), (.17, m * .9), (.29, -m)):
            o.append((( r + q) * math.cos(a + f * w), (r + q) * math.sin(a + f * w)))
    ho = [arc(0, 0, hub * .55, 0, 360, 24)[:-1]]
    for i in range(holes):
        a = 2 * math.pi * (i + .5) / holes
        q = (r - m + hub) / 2 + .02
        ho.append(arc(q * math.cos(a), q * math.sin(a), (r - m - hub) * .34, 0, 360, 24)[:-1])
    return extrude(o, depth, .035, 2, ho)


def build_start():
    W = PINK
    studio(W)
    dark, red, rose, steel = lacquer(WINE, .25), lacquer(TOMATO), lacquer(ROSE, .25), metal(rough=.1)
    y = -2.2
    fx, fy = 8.6, -4.35
    neck = -7.35
    # funnel: clear bowl with a rim, marbles inside
    top, H = neck + 4.9, 3.9
    rad = lambda z: np.interp(z, [neck - 9, neck, neck + .9, neck + .9 + H, neck + 30], [.72, .72, .78, 4.05, 4.05])
    prof = [(.72, neck - .2), (.72, neck + .3), (.8, neck + .9), (4.05, neck + .9 + H)]
    link(lathe(rounded([(a, b, .5) for a, b in prof], .5, 10), 96), "bowl", acrylic(ROSE, .16), T((fx, fy, 0)))
    rim = rounded([(4.0, 0), (4.22, 0), (4.22, .3), (4.0, .3), (4.0, 0)], .06)
    link(lathe(rim, 96), "rim", dark, T((fx, fy, neck + .8 + H)))
    link(lathe(rounded([(1.62, 0), (1.8, .02), (1.8, .34), (1.86, .36), (1.62, 0)], .03), 64), "belt", steel, T((fx, fy, neck + 1.9)))
    marbles = pile(118, rad, neck + .2)
    cols = [lacquer(c, .16, .8) for c in (PINK, WHITE, MAGENTA, AMBER, WINE, "#ff9fd4", "#ff7a3a", BERRY)] + [metal(rough=.05)]
    rng = random.Random(5)
    for i, q in enumerate(marbles):
        marble((fx + q[0], fy + q[1], q[2]), cols[[0, 1, 2, 3, 4, 5, 6, 7, 1, 1, 3, 5, 6, 8][rng.randrange(14)]], r=.47)
    # holder of the bowl
    for s in (-1, 1):
        link(tube(fillet3([(fx + s * 1.76, fy, neck + 2.06), (fx + s * 2.6, fy, neck + 2.06), (fx + s * 2.6, 0, neck + 2.06)], .5, .06), .12, 14), "arm", steel)
        link(cyl(.4, .14, .04, 40), "flange", steel, T((fx + s * 2.6, 0, neck + 2.06)) @ R("X", 90))
    # way: out of the neck, round the bend and down the long ramp to the left
    way = Way()
    xl, xr = -12.35, 6.9
    zl, zr = -12.55, -9.35
    a = fillet3([(fx, fy, neck), (fx, fy, -8.75), (xr, y - .4, zr + .1), (4.6, y, zr - .38), (xl, y, zl), (xl, y, -18)], [1.0, 1.2, 3, 1.1], .1)
    way.add("neck", [q for q in a if q.x > 5.6])
    way.add("ramp", [q for q in a if xl + 1.05 < q.x <= 5.6])
    way.add("out", [q for q in a if q.x <= xl + 1.05])
    ramp = [q for q in a if xl + 1.2 < q.x < 6.7]
    b, f = woodrun(ramp[::-1], wood())
    pipe([q for q in a if q.x >= 6.85], rmat=dark, density=.1)
    pipe([q for q in a if q.x <= xl + .95], rmat=dark, density=.1)
    collar((xl, y, -15.1), (0, 0, 1), dark)
    # stands of the ramp
    zz = lambda x: zl + (x - xl) * (zr - .38 - zl) / (4.6 - xl)
    for x in (-9.6, -4.6, .4, 5.0):
        q = zz(x)
        link(extrude(rounded_shape([(-.55, 0), (.55, 0), (.3, -1.25), (-.3, -1.25)], .16), 1.0, .05), "saddle", red, T((x, y, q - .72)) @ R("Y", -10.7))
        screw(T((x + .05, y - .51, q - 1.12)) @ R("X", 90), .11)
        post(x + .1, q - 1.4, y + .4, r=.16, foot=dark, foot_r=.44)
    # gears that stir the bowl
    gx, gz = 9.9, -10.9
    for x, z, r, t, m, turn in ((gx, gz, 1.75, 20, lacquer(AMBER), 0), (gx - 2.62, gz - 1.0, 1.02, 12, rose, 12), (gx + 1.55, gz - 2.25, .98, 12, red, 4)):
        g = link(gear(r, t, holes=5 if r > 1.2 else 4), "gear", m, T((x, -.95, z)) @ R("Y", turn))
        link(cyl(.17, 1.25, .04), "axle", steel, T((x, 0, z)) @ R("X", 90))
        link(cyl(.3, .16, .04), "hub", steel, T((x, -1.1, z)) @ R("X", 90))
        screw(T((x, -1.26, z)) @ R("X", 90), .13)
    zo = -16.3
    return dict(frame=(-13.85, 13.85, zo, -1.3), wall=W, way=way, masks=[([f], [way.span("ramp", "neck")])], rest=[.36, .315])


# ------------------------------------------------------------------ goal: the two marbles are the colon of the name
def letters(x, base, h, s=1.0):
    """centre lines of the word as bent tubes, after the logo; returns the lines and the place of the colon"""
    r = .95
    w = dict(c=2.75, o=3.2, m=4.6, n=2.85, d=3.2, i=0)
    gap = 1.42
    out, colon = [], None

    def round_rect(x0, x1):
        P = fillet3([((x0 + x1) / 2, 0, base), (x1, 0, base), (x1, 0, base + h), (x0, 0, base + h), (x0, 0, base), ((x0 + x1) / 2, 0, base)], r, .08)
        return P[:-1], True
    for ch in "co:mondi":
        if ch == ":":
            colon = x + .1
            x += .2 + gap
            continue
        a, b = x, x + w[ch]
        if ch == "c":
            out.append((fillet3([(b, 0, base + h), (a, 0, base + h), (a, 0, base), (b, 0, base)], r, .08), False))
        elif ch == "o":
            out.append(round_rect(a, b))
        elif ch == "m":
            out.append((fillet3([(a, 0, base - .0), (a, 0, base + h), (b, 0, base + h), (b, 0, base)], [.05, r], .08), False))
            out.append(([Vector(((a + b) / 2, 0, base)), Vector(((a + b) / 2, 0, base + h - .1))], False))
        elif ch == "n":
            out.append((fillet3([(a, 0, base), (a, 0, base + h), (b, 0, base + h), (b, 0, base)], [.05, r], .08), False))
        elif ch == "d":
            out.append(round_rect(a, b))
            out.append(([Vector((b, 0, base)), Vector((b, 0, base + h + 2.0))], False))
        elif ch == "i":
            out.append(([Vector((a, 0, base)), Vector((a, 0, base + h))], False))
            out.append(([Vector((a, 0, base + h + 1.35))], False))
        x = b + gap
    return out, colon, x - gap


def build_ziel():
    W = PINK
    studio(W)
    dark, red, rose, steel = lacquer(WINE, .2, .8), lacquer(TOMATO), lacquer(ROSE, .25), metal(rough=.1)
    y, ty = -2.2, -1.25
    h, tr = 3.3, .4
    base = -9.6
    lines, cx, xe = letters(-13.0, base, h)
    shift = -(-13.0 + xe) / 2
    cx += shift
    for P, closed in lines:
        P = [Vector((q.x + shift, ty, q.z)) for q in P]
        if len(P) == 1:
            link(sphere(tr + .06), "dot", dark, T(P[0]))
            continue
        if closed:
            link(tube(P, tr, 24, closed=True), "letter", dark)
        else:
            link(tube(P, tr, 24), "letter", dark)
            for q in (P[0], P[-1]):
                link(sphere(tr), "end", dark, T(q))
        L = resample(P, .1)
        for f in ((.2, .7) if len(L) > 45 else (.3,)):
            q = L[int(f * (len(L) - 1))]
            post(q.x, q.z, ty + .2, r=.1, foot=dark, screws=3, foot_r=.3)
    # the colon: two small cups on arms, a pipe that ends above them
    lo, hi = base + .12, base + h - .12
    for z in (lo, hi):
        link(lathe(rounded([(0, -.62, 0), (.2, -.62), (.5, -.42, .2), (.63, -.1), (.55, -.1), (.42, -.36, .2), (0, -.5, 0)], .03), 48), "cup", red, T((cx, y, z)))
        link(tube(fillet3([(cx, y, z - .6), (cx, y, z - .85), (cx, 0, z - .85)], .2, .05), .1, 14), "arm", steel)
        link(cyl(.3, .12, .03, 32), "flange", steel, T((cx, 0, z - .85)) @ R("X", 90))
    way = Way()
    way.add("in", [(cx, y, 1), (cx, y, hi)])
    way.add("swap", fillet3([(cx, y, hi), (cx + .55, y - .75, hi + .12), (cx + .75, y - .9, hi - 1.1), (cx + .25, y - .3, lo + 1.0), (cx, y, lo)], [.3, .5, .6], .06))
    pipe([(cx, y, 2), (cx, y, hi + 1.55)], rmat=dark, density=.1)
    post(cx, -2.6, y + .7, r=.1, foot=dark)
    collar((cx, y, -2.6), (0, 0, 1), dark)
    return dict(frame=(-16.5, 16.5, base * COSP + y * SINP - 2.4, y * SINP), wall=W, way=way, masks=[([], [])],
                rest=[1, way.span("in")[1]])


# ------------------------------------------------------------------ small goal for the end of the inner pages
def build_halt():
    W = os.environ.get("KB_WALL", TOMATO)
    studio(W)
    dark, rose, steel, brass = lacquer(WINE, .22, .8), lacquer(ROSE, .25), metal(rough=.1), metal("#f2b45a", .12)
    pink = lacquer(PINK)
    y = -2.0
    cx = -1.6
    lo, hi = -8.6, -5.9
    way = Way()
    way.add("in", [(cx, y, 1), (cx, y, hi)])
    way.add("swap", fillet3([(cx, y, hi), (cx + .6, y - .75, hi + .12), (cx + .8, y - .9, hi - .9), (cx + .3, y - .3, lo + 1.0), (cx, y, lo)], [.3, .5, .6], .06))
    link(extrude(rounded_shape([(-1.25, -5.0), (1.25, -5.0), (1.25, .2), (-1.25, .2)], 1.2), .3, .06), "plate", pink, T((cx, -.5, hi - .35 + 1.0)))
    for z in (hi + .55, lo - .85):
        for s in (-1, 1):
            pass
    for z in (lo, hi):
        link(lathe(rounded([(0, -.62, 0), (.2, -.62), (.5, -.42, .2), (.63, -.1), (.55, -.1), (.42, -.36, .2), (0, -.5, 0)], .03), 48), "cup", rose, T((cx, y, z)))
        link(cyl(.12, 1.5, .02), "arm", steel, T((cx, -.6, z - .52)) @ R("X", 90))
        screw(T((cx + .75, -.66, z)) @ R("X", 90), .11)
        screw(T((cx - .75, -.66, z)) @ R("X", 90), .11)
    pipe([(cx, y, 2), (cx, y, hi + 1.7)], rmat=dark, density=.1)
    collar((cx, y, -1.7), (0, 0, 1), dark)
    # bell on a bent bar
    bx, bz = 2.1, -5.2
    link(tube(fillet3([(bx + 1.9, 0, -2.7), (bx + 1.9, -1.8, -2.7), (bx, -1.8, -2.7), (bx, -1.8, bz + 1.0)], [.5, .7], .06), .12, 16), "bar", steel)
    link(cyl(.42, .14, .04, 40), "flange", steel, T((bx + 1.9, 0, -2.7)) @ R("X", 90))
    bell = rounded([(0, 1.05, 0), (.3, 1.05, .1), (.72, .82, .35), (.95, .1, .6), (1.22, -.95, .5), (1.5, -1.3, .1), (1.44, -1.36, .03), (1.12, -1.0, .4), (.86, .06, .5), (0, .9, 0)], .1, 8)
    link(lathe(bell, 72), "bell", brass, T((bx, -1.8, bz)))
    link(sphere(.27), "clapper", steel, T((bx, -1.8, bz - 1.35)))
    return dict(frame=(-5, 5, -10.6 * COSP + y * SINP, y * SINP), wall=W, way=way, masks=[([], [])], rest=[1, way.span("in")[1]])


# ------------------------------------------------------------------ the two marbles: same light, two coats each
def build_kugeln():
    """chrome | its inlay | tomato | its inlay: the page mixes both coats of a marble along its turning pattern"""
    studio(os.environ.get("KB_WALL", PINK))
    for i, m in enumerate((metal(rough=.045), lacquer(WINE, .16, .8), lacquer(TOMATO, .16, .8), lacquer(WHITE, .16, .8))):
        marble((-3 + 2 * i, -2.1, 0), m)
    v = -2.1 * SINP
    return dict(frame=(-4, 4, v - 1, v + 1), wall=os.environ.get("KB_WALL", PINK), way=None, masks=[], rest=[])


# ------------------------------------------------------------------ track piece of the puzzle, seen straight from the front
def build_teil():
    """one wooden tile with a lacquered groove; KB_TEIL = bogen | gerade, KB_TURN = quarter turns to the right"""
    import lib
    lib.SINP, lib.COSP = 0.0, 1.0
    studio(ROSE)
    kind, q = os.environ.get("KB_TEIL", "bogen"), int(os.environ.get("KB_TURN", 0))
    turn = R("Y", 90 * q)
    if kind == "schale":
        # bowl below the board
        bowl = rounded([(0, -1.18, 0), (.5, -1.18, .1), (1.1, -.86, .5), (1.46, 0, .1), (1.3, 0, .08), (.98, -.7, .4), (0, -.98, 0)], .06, 8)
        link(lathe(bowl, 96), "bowl", lacquer(TOMATO, .16, .8), T((0, -1.6, .55)))
        return dict(frame=(-2, 2, -1.1, .9), wall=ROSE, way=None, masks=[], rest=[])
    if kind == "bogen":
        P = [Vector((2 + 2 * math.cos(a), 0, 2 + 2 * math.sin(a))) for a in [math.radians(180 + 90 * i / 40) for i in range(-1, 42)]]
    else:
        P = [Vector((0, 0, 2.1 - 4.2 * i / 30)) for i in range(31)]
    P = [Vector((turn @ p)) + Vector((0, -1.02, 0)) for p in P]
    size = 3.94
    body = link(box(size, 1.0, size, .13, 5), "tile", wood("#e8bc92", "#c68d5c", .62), T((0, -.5, 0)))
    cut = link(tube(P, .66, 28), "cut", satin("#000000"))
    cut.hide_render = True
    m = body.modifiers.new("groove", "BOOLEAN")
    m.operation, m.object, m.solver = "DIFFERENCE", cut, "EXACT"
    link(sweep([p for p in P], gutter_profile(.585, .075, 0, n=26), (0, -1, 0)), "liner", lacquer(PINK, .2, .7))
    for sx, sz in ((-1.55, -1.55), (1.55, 1.55), (-1.55, 1.55), (1.55, -1.55)):
        if min((Vector((sx, -1.02, sz)) - p).length for p in P) > 1.0:
            screw(T((sx, -1.0, sz)) @ R("X", 90), .13)
    return dict(frame=(-2, 2, -2, 2), wall=ROSE, way=None, masks=[], rest=[])


# ------------------------------------------------------------------ long ramps: one way and back
def build_lauf():
    """wooden ramp from the left down to the right"""
    studio(TOMATO)
    dark, pink, rose, steel = lacquer(WINE, .25), lacquer(PINK, .22, .7), lacquer(ROSE, .25), metal(rough=.1)
    y, xa, xb = -2.2, -10.9, 10.9
    za, zb = -1.75, -4.15
    way = Way()
    a = fillet3([(xa, y, 1), (xa, y, za), (xb, y, zb), (xb, y, -8)], [1.1, 1.1], .1)
    way.add("in", [q for q in a if q.x < xa + 1.05])
    way.add("ramp", [q for q in a if xa + 1.05 <= q.x <= xb - 1.05])
    way.add("out", [q for q in a if q.x > xb - 1.05])
    b, f = woodrun([q for q in a if xa + 1.25 < q.x < xb - 1.25], wood())
    pipe([q for q in a if q.x <= xa + .95], rmat=dark, density=.1, rings=False)
    pipe([q for q in a if q.x >= xb - .95], rmat=dark, density=.1, rings=False)
    d = Vector((xb - xa, 0, zb - za)).normalized()
    zz = lambda x: za + (x - xa) * (zb - za) / (xb - xa)
    collar((xa + 1.0, y, zz(xa + 1.0)), d, dark)
    collar((xb - 1.0, y, zz(xb - 1.0)), d, dark)
    lean = math.degrees(math.atan2(za - zb, xb - xa))
    for i, x in enumerate((-7.6, -2.6, 2.4, 7.4)):
        q = zz(x)
        link(extrude(rounded_shape([(-.55, 0), (.55, 0), (.3, -1.2), (-.3, -1.2)], .16), 1.0, .05), "saddle", (pink, rose)[i % 2], T((x, y, q - .72)) @ R("Y", lean))
        screw(T((x - .04, y - .51, q - 1.1)) @ R("X", 90), .11)
        post(x - .06, q - 1.36, y + .4, r=.16, foot=dark, foot_r=.44)
    zo = -7.1
    return dict(frame=(-12, 12, zo * COSP + y * SINP, y * SINP), wall=TOMATO, way=way, masks=[([f], [way.span("ramp")])], rest=[.40, .362])


def build_rueck():
    """steel rails from the right down to the left, over two waves"""
    studio(TOMATO)
    dark, pink, rose, steel = lacquer(WINE, .25), lacquer(PINK, .22, .7), lacquer(ROSE, .25), metal(rough=.1)
    y, xa, xb = -2.2, 10.9, -10.9
    way = Way()
    wave = lambda x: -2.95 + x * .102 + .34 * math.sin(x * .74 + .4)
    mid = [(x, y, wave(x)) for x in np.arange(9.4, -9.41, -.2)]
    a = fillet3([(xa, y, 1), (xa, y, wave(xa) + .12), (9.6, y, wave(9.6))], [1.1], .1)
    z = fillet3([(-9.6, y, wave(-9.6)), (xb, y, wave(-9.6) - .16), (xb, y, -8)], [1.1], .1)
    way.add("in", a)
    way.add("rails", [Vector(q) for q in mid])
    way.add("out", z)
    run = [Vector(q) for q in mid]
    ends = lambda p, t: [Vector(p) + Vector(t) * k for k in (.25, .12)]
    r = rails([Vector((9.75, y, wave(9.75))), *run, Vector((-9.75, y, wave(-9.75)))][::-1], steel, tmat=dark, ties=1.0)
    pipe([q for q in a if q.x >= 9.85], rmat=dark, density=.1, rings=False)
    pipe([q for q in z if q.x <= -9.85], rmat=dark, density=.1, rings=False)
    collar((9.8, y, wave(9.8)), Vector((1, 0, .15)), dark)
    collar((-9.8, y, wave(-9.8)), Vector((1, 0, .12)), dark)
    for i, x in enumerate((7.2, 2.9, -1.4, -5.7)):
        q = wave(x)
        link(cyl(.16, 1.0, .03), "leg", steel, T((x, y, q - 1.35)))
        link(sphere(.36, 48), "knob", (pink, rose)[i % 2], T((x, y, q - 1.75)))
        post(x, q - 1.75, y + .3, r=.14, foot=dark, foot_r=.44)
    link(gear(1.15, 13), "gear", lacquer(AMBER, .25), T((-8.3, -.6, wave(-8.3) - 1.95)))
    screw(T((-8.3, -.78, wave(-8.3) - 1.95)) @ R("X", 90), .15)
    zo = -7.1
    return dict(frame=(-12, 12, zo * COSP + y * SINP, y * SINP), wall=TOMATO, way=way, masks=[([r[1]], [way.span("rails")])], rest=[.40, .362])


# ------------------------------------------------------------------ small scenes for the articles
def build_weiche():
    """one track becomes two: a fork with a pointer"""
    studio(PINK)
    dark, red, white, steel = lacquer(WINE, .25), lacquer(TOMATO, .2, .7), lacquer(WHITE, .22), metal(rough=.1)
    y = -2.1
    way = Way()
    a = fillet3([(-8.5, y, 3.1), (-2.6, y, 1.6), (-1.3, y, 1.25)], [2.5], .1)
    way.add("in", a)
    gutter(a, white)
    up = fillet3([(.75, y, .95), (3.2, y, .75), (5.6, y, 1.75), (9.5, y, 2.15)], [3, 3], .1)
    low = fillet3([(1.15, y, -1.0), (2.5, y, -2.1), (5.2, y, -3.1), (9.5, y, -4.1)], [2, 3], .1)
    gutter(low, red)
    rails(up, steel, tmat=dark)
    # the switch: a round plate with a pointer that can be turned
    link(T_disc(1.55, .3), "plate", dark, T((.0, -1.05, .25)))
    link(T_disc(1.2, .16), "plate", wood("#e8bc92", "#c68d5c", .6), T((.0, -1.3, .25)))
    tip = [(-.95, -.2), (.35, -.2), (.35, -.52), (1.15, 0), (.35, .52), (.35, .2), (-.95, .2)]
    link(extrude(tip, .26, .06, 4), "pointer", red, T((.0, -1.62, .25)) @ R("Y", 40))
    screw(T((0, -1.78, .25)) @ R("X", 90), .2)
    for x, z in ((-6, 1.8), (-2.6, .9)):
        post(x, z - .15, y + .05, r=.12)
    for x, z in ((3.3, -.1), (7.3, 1.2)):
        post(x, z, y + .3, r=.1)
    for x, z in ((3.2, -3.1), (7.4, -4.35)):
        post(x, z, y + .05, r=.12)
    link(gear(1.5, 14), "gear", lacquer(AMBER, .25), T((-3.9, -.6, -2.3)))
    screw(T((-3.9, -.78, -2.3)) @ R("X", 90), .16)
    link(gear(.95, 9), "gear", white, T((-1.62, -.6, -3.35)) @ R("Y", 12))
    screw(T((-1.62, -.78, -3.35)) @ R("X", 90), .13)
    return dict(way=way)


def T_disc(r, h):
    """round plate parallel to the wall"""
    me = lathe(rounded([(0, 0), (r, 0), (r, h), (0, h)], min(.07, h * .4)), 72)
    me.transform(R("X", 90))
    return me


def build_draussen():
    """hills and trees of turned wood; the track runs through them"""
    studio(TOMATO)
    dark, pink, rose, steel = lacquer(WINE, .25), lacquer(PINK, .22, .7), lacquer("#ffc9e6", .24, .6), metal(rough=.1)
    pale, brown = wood("#ecc39a", "#cf9a68", .7), wood("#c88f5e", "#96603a", .7)
    y = -2.6
    way = Way()
    run = spline([(-9, y, 2.2), (-6, y, .9), (-3, y, -.35), (0, y, -.6), (2.6, y, -1.5), (5, y, -2.65), (9, y, -3.4)], .1)
    way.add("in", run)
    rails(run, steel, tmat=dark, ties=.95)
    hill = lambda pts, d, yy, m: link(extrude(pts + [(pts[-1][0], -9), (pts[0][0], -9)], d, .09, 4), "hill", m, T((0, yy, 0)))
    wave = lambda f, a, b: [(a + (b - a) * i / 70, f(a + (b - a) * i / 70)) for i in range(71)]
    hill(wave(lambda x: 1.15 * math.sin(x * .42 + 1.9) + .45 * math.sin(x * .9) - .7, -12, 12), .7, -.5, brown)
    hill(wave(lambda x: .85 * math.sin(x * .5 - .6) - 2.5 - x * .1, -12, 12), .8, -1.5, pale)
    hill(wave(lambda x: .8 * math.sin(x * .46 + 2.6) - 4.6 - x * .12, -12, 12), .9, -3.6, pink)
    def tree(x, yy, z, h, m, kind=0):
        link(cyl(.13, .9, .03), "trunk", brown, T((x, yy, z + .2)))
        if kind:
            link(sphere(.62 * h / 2.2, 48), "crown", m, T((x, yy, z + .45 + .62 * h / 2.2)))
        else:
            link(lathe(rounded([(0, 0), (.36 * h, 0), (0, h)], .07), 64), "crown", m, T((x, yy, z + .5)))
    top = lambda x: 1.15 * math.sin(x * .42 + 1.9) + .45 * math.sin(x * .9) - .95
    for x, h, m, kind in ((-5.3, 2.9, dark, 0), (-3.7, 2.1, pink, 0), (3.5, 3.0, rose, 0), (4.9, 2.2, dark, 1), (1.9, 2.0, pink, 1), (-1.9, 2.4, dark, 0), (-7.0, 2.0, rose, 1), (6.4, 2.6, pink, 0)):
        tree(x, -.55, top(x), h, m, kind)
    # a round of marbles on the slope: a team outdoors
    for i, m in enumerate((dark, rose, lacquer(AMBER, .2, .7), pink)):
        marble((-5.0 + i * 1.04, -4.2, [-3.35, -3.72, -4.12, -4.55][i] + .12), m)
    return dict(way=way)


def build_farbe():
    """coloured pencils as a track: planning and drawing"""
    studio(WINE)
    white, steel = lacquer(WHITE, .22), metal(rough=.1)
    y = -1.5
    way = Way()
    def pencil(x, z, ang, length, col, yy=y, r=.62):
        """tip on the left"""
        hexa = [(r * math.cos(math.radians(60 * i + 30)), r * math.sin(math.radians(60 * i + 30))) for i in range(6)]
        m = T((x, yy, z)) @ R("Y", ang)
        P = [Vector((i * length / 8, 0, 0)) for i in range(9)]
        link(sweep(P, hexa, (0, 0, 1), smooth=20), "pencil", lacquer(col, .2, .7), m)
        cone = lathe([(0, 0), (.13, .34), (r * .93, 2.0), (r * .86, 2.05), (0, 2.05)], 64)
        link(cone, "tip", wood("#efc9a2", "#d6a577", .5), m @ T((-2.0, 0, 0)) @ R("Y", 90))
        link(lathe([(0, 0), (.135, .36), (.14, .36), (0, .38)], 40), "lead", lacquer(col, .3, .3), m @ T((-2.03, 0, 0)) @ R("Y", 90))
        link(lathe(rounded([(0, 0), (r * .9, 0), (r * .9, .5), (0, .5)], .1), 48), "end", white, m @ T((length, 0, 0)) @ R("Y", 90))
    pencil(-5.4, -2.45, -9, 12, TOMATO)
    pencil(-3.6, -4.35, -5, 12, PINK, y - .2)
    pencil(-6.6, 1.1, 14, 12, AMBER, -.9)
    top = lambda x: -2.45 + math.tan(math.radians(9)) * (x + 5.4) + (.54 + RB) / math.cos(math.radians(9))
    way.add("in", [(5.5, y, top(5.5)), (-5, y, top(-5))])
    # drawn lines: ribbons that curl out of the tips
    for (x, z), col, amp in (((-7.4, -2.15), TOMATO, .8), ((-5.6, -4.2), PINK, .6)):
        P = [Vector((x - .35 * i / 4 - .02 * i, -.12, z - .02 * i - amp * math.sin(i * .16) * min(1, i / 10))) for i in range(48)]
        link(tube(P, .1, 12), "line", lacquer(col, .3, .4))
    for i, (x, z, r, c) in enumerate(((2.9, 3.0, .85, PINK), (4.9, 2.5, .6, TOMATO), (1.4, 3.55, .42, WHITE))):
        link(T_disc(r, .22), "dot", lacquer(c, .2, .7), T((x, -.02, z)))
    return dict(way=way)


def build_perlen():
    """single marbles, large: five plain ones and the two of the name (for closeup.py perlen)"""
    studio(os.environ.get("KB_WALL", PINK))
    coats = [lacquer(TOMATO, .14, .9), lacquer(PINK, .14, .9), lacquer(WINE, .14, .9), lacquer(ROSE, .14, .9), lacquer(AMBER, .14, .9)]
    for i, m in enumerate(coats):
        marble((-7.8 + 2.6 * i, -.8, 0), m)
    for x, m, inlay, q in ((5.2, lacquer(TOMATO, .14, .9), lacquer(WHITE, .16, .8), (24, 58)), (7.8, metal(rough=.04), lacquer(WINE, .16, .8), (58, 22))):
        p = Vector((x, -.8, 0))
        marble(p, m)
        ring = [(RB * math.cos(a) * 1.0012, RB * math.sin(a) * 1.0012) for a in [math.asin(v) for v in (-.16, -.08, 0, .08, .16)]]
        link(lathe(ring, 96), "inlay", inlay, T(p) @ R("X", q[0]) @ R("Y", q[1]))
    v = -.8 * SINP
    return dict(frame=(-8.5, 9.7, v - 1.45, v + .75), wall=os.environ.get("KB_WALL", PINK), way=None, masks=[], rest=[])


# ------------------------------------------------------------------ close-ups with a lens
def shot(name):
    """(part, wall, camera place, target, focal length, aperture, marbles on the way)"""
    return dict(
        ordnung=("ordnung", ROSE, (-9.5, -10.5, 1.2), (-1.2, -1.9, -4.6), 58, 2.2, (.235, .27)),
        schleife=("schleife", TOMATO, (-7.5, -11.5, -12.0), (-.6, -2.0, -6.6), 50, 2.2, (.52, .555)),
        wippe=("wippe", PINK, (6.8, -11.0, -4.0), (.2, -1.9, -6.7), 60, 2.4, (.47, .512)),
        weiche=("weiche", PINK, (-3.4, -14.5, -.6), (.3, -1.6, -.45), 48, 2.6, (.76, .90)),
        draussen=("draussen", TOMATO, (2.2, -17.5, .4), (-.6, -1.6, -.75), 48, 2.8, (.50, .435)),
        farbe=("farbe", WINE, (-6.2, -15.0, .8), (-3.0, -1.2, -1.5), 42, 2.6, (.72, .615)),
        licht=("licht", WINE, (6.6, -9.6, -1.2), (-.2, -2.2, -4.5), 52, 2.2, (.262, .297)),
    )[name]
