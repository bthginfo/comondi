"""Builds the whole model: mountain, trail, six camps, trees, clouds, goat, plinth."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
from mathutils import Matrix, Vector

import goat as g
import terrain as t
from lib import Mesh, R, S, T, inset, lin, mix, place, point, rounded_rect, spline
from props import *  # noqa: F403


def ground(f, x, y):
    return t.top_at(f, x, y)


def camp1(f):
    """clear the brief: tents, map table, signpost"""
    m = Mesh()
    z = lambda x, y: ground(f, x, y)
    tent(m, T((-5.15, -2.12, z(-5.15, -2.12))) @ R("Z", 24), col=SNOW, trim=AMBER)
    tent(m, T((-4.25, -1.72, z(-4.25, -1.72))) @ R("Z", -8), 0.56, 0.64, 0.46, col="#cfe3f4", trim="#2f6f9e", lit=True)
    dome(m, T((-3.42, -1.98, z(-3.42, -1.98))) @ R("Z", -36), 0.3, 0.27, SKY, SNOW)
    zt = z(-4.35, -2.3)
    table(m, T((-4.36, -2.24, zt)) @ R("Z", -6))
    # they bend over the map
    figure(m, T((-4.62, -2.02, zt)) @ R("Z", 10), "#e9f0f7", NAVY, 0, "beanie", pack=AMBER, hands=((0.12, -0.27, 0.66), (-0.12, -0.25, 0.64)), lean=16, look=(0, 22))
    figure(m, T((-4.12, -2.0, zt)) @ R("Z", -28), FIR, "#8a6a4a", 1, "bob", hands=((0.1, -0.24, 0.66), (-0.16, -0.06, 0.4)), lean=12, look=(-6, 18), hair="#2a1a14", scarf=AMBER)
    figure(m, T((-4.82, -2.42, zt)) @ R("Z", 108), SKY, SLATE, 2, None, pack=SNOW, hands=((0.12, -0.26, 0.66), (-0.14, -0.12, 0.5)), lean=10, look=(0, 16), hair="#1c1311")
    figure(m, T((-3.9, -2.42, zt)) @ R("Z", -112), AMBER, NAVY, 3, "brim", hands=((0.15, -0.1, 0.44), (-0.1, -0.25, 0.64)), lean=8, look=(4, 14), hatcol="#8a5a33")
    signpost(m, T((-3.62, -2.92, z(-3.62, -2.92))) @ R("Z", 12), 0.86)
    fire(m, T((-4.98, -2.98 + 0.34, z(-4.98, -2.64))))
    for a, r_ in ((200, 0.24), (290, 0.24), (20, 0.25)):
        q = (-4.98 + r_ * math.cos(math.radians(a)), -2.64 + r_ * math.sin(math.radians(a)))
        m.paint(NUT, "wood").cyl(0.05, 0.085, T((*q, z(*q))), 12, 0.008)
    crate(m, T((-3.72, -1.62 - 0.02, z(-3.72, -1.64))) @ R("Z", 20))
    crate(m, T((-3.7, -1.62, z(-3.72, -1.64) + 0.176)) @ R("Z", 36), 0.16, 0.14, 0.12)
    rucksack(m, T((-4.66, -2.62, z(-4.66, -2.62))) @ R("Z", 30), AMBER, 0.8)
    coil(m, T((-4.36, -2.74, z(-4.36, -2.74))), 0.06, SNOW)
    lantern(m, T((-4.14, -2.13, zt + 0.26)), 0.12)
    m.put("lager1")
    point("l1a", (-5.12, -2.14, z(-5.15, -2.12) + 0.3), 1.4)
    point("l1b", (-4.25, -1.74, z(-4.25, -1.72) + 0.27), 1.2)
    point("l1c", (-4.98, -2.64, z(-4.98, -2.64) + 0.14), 1.6, "#ff9a3c", 0.03)


def camp2(f):
    """pull together: a roped party with luggage"""
    m = Mesh()
    P = t.trail(16)
    def on(x):
        i = int(np.argmin([(p[0] - x) ** 2 + (0 if p[2] < 3 else 99) for p in P]))
        a, b = P[max(0, i - 2)], P[i + 2]
        return Vector(P[i]) + Vector((0, 0, 0.05)), math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])) + 90
    looks = [(AMBER, NAVY, 0, "helmet", SNOW, "#e9f0f7"), (SKY, SLATE, 2, "beanie", FIR, "#cfe3f4"), ("#e9f0f7", "#7a5a40", 4, "helmet", AMBER, SKY)]
    waist = []
    for i, x in enumerate((0.32, -0.32, -0.98)):
        p, a = on(x)
        coat, legs, skin, hat, pack, hc = looks[i]
        figure(m, T(p) @ R("Z", a), coat, legs, skin, hat, pack=(pack, 1.15), hands=((0.13, -0.2, 0.56), (-0.13, -0.16, 0.5)), feet=WALK if i % 2 else WALK2, lean=12, look=((0, -4), (0, 0), (-10, -4))[i], hatcol=hc)
        waist.append(p + Vector((0, 0, 0.2)))
    # rope with some slack
    for a, b in zip(waist, waist[1:]):
        m.paint(SNOW, "cloth").tube([a + (b - a) * u - Vector((0, 0.04, 0.09 * 4 * u * (1 - u))) for u in np.linspace(0, 1, 14)], 0.008, 6)
    # two carry a long beam behind them
    p0, a0 = on(-1.55)
    p1, a1 = on(-2.05)
    for p, a, c, s, h in ((p0, a0, FIR, 1, "bun"), (p1, a1, "#d8e6f2", 3, "beanie")):
        figure(m, T(p) @ R("Z", a), c, NAVY if s == 1 else "#54707f", s, h, hands=((0.11, -0.05, 0.86), (-0.15, -0.12, 0.5)), feet=WALK, lean=5, hatcol=AMBER)
    d = (p0 - p1).normalized()
    m.paint(PINE, "wood").beam(p1 - d * 0.28 + Vector((-0.04, 0.05, 0.4)), p0 + d * 0.32 + Vector((-0.04, 0.05, 0.4)), 0.05, bev=0.006)
    # luggage on the terrace beside the trail
    x, y = -0.62, -2.02
    z = ground(f, x, y)
    crate(m, T((x, y, z)) @ R("Z", 8), 0.26, 0.2, 0.17)
    crate(m, T((x + 0.29, y + 0.04, z)) @ R("Z", -14), 0.2, 0.18, 0.14, OAK)
    crate(m, T((x + 0.08, y + 0.02, z + 0.186)) @ R("Z", 26), 0.17, 0.15, 0.12, OAK)
    rucksack(m, T((x - 0.3, y - 0.06, z)) @ R("Z", -16), "#2f7fb8", 0.95)
    rucksack(m, T((x - 0.5, y + 0.05, z)) @ R("Z", 22), AMBER, 0.9)
    coil(m, T((x + 0.33, y + 0.03, z + 0.152)), 0.055, SNOW, 4)
    sled(m, T((0.18, -1.98, ground(f, 0.18, -1.98))) @ R("Z", 62))
    m.put("lager2")


def camp3(f):
    """develop the solution: they build the bridge across the crevasse"""
    m = Mesh()
    P = t.trail(16)
    near = [p for p in P if p[0] < 3.09 and p[2] < 3.2 and p[1] < -1.2][-1]
    far = [p for p in P if p[0] > 3.81 and p[2] < 3.4 and p[1] < -1.2][0]
    a, b = Vector(near), Vector(far)
    d = (b - a).normalized()
    side = Vector((-d.y, d.x, 0)).normalized()
    up = Vector((0, 0, 1))
    for s in (-1, 1):
        m.paint(PINE, "wood").beam(a - d * 0.16 + side * s * 0.1 - up * 0.02, b + d * 0.16 + side * s * 0.1 - up * 0.02, 0.05, 0.06, bev=0.006)
        # struts down to the walls
        m.beam(a + d * 0.3 + side * s * 0.1 - up * 0.04, a - d * 0.03 + side * s * 0.1 - up * 0.42, 0.034)
        m.beam(b - d * 0.3 + side * s * 0.1 - up * 0.04, b + d * 0.03 + side * s * 0.1 - up * 0.42, 0.034)
    L = (b - a).length
    n = int(L / 0.066)
    yaw = math.degrees(math.atan2(d.y, d.x))
    for i in range(n):
        if i / n > 0.62:
            break
        p = a + d * (i + 0.5) * L / n + up * 0.018
        m.paint(PINK, "path").box(0.056, 0.27, 0.018, T(p) @ R("Z", yaw + (0 if i % 3 else 1.5)), 0.004)
    m.box(0.056, 0.27, 0.018, T(a + d * 0.42 * L + up * 0.036 + side * 0.03) @ R("Z", yaw + 24), 0.004)
    # tripod with pulley above the gap
    apex = a + d * L * 0.55 + up * 1.05 + side * 0.1
    legs = (a - d * 0.2 + side * 0.34, b + d * 0.22 + side * 0.36, b + d * 0.12 - side * 0.3)
    for q in legs:
        q = Vector((q.x, q.y, ground(f, q.x, q.y)))
        m.paint(OAK, "wood").limb(q, apex + (apex - q).normalized() * 0.08, 0.022, 0.018)
    m.paint(SLATE, "metal").cyl(0.045, 0.03, T(apex - up * 0.1) @ R("X", 90), 16, 0.006)
    m.paint(SNOW, "cloth").limb(apex - up * 0.08, apex - up * 0.62, 0.006, segs=6)
    hang = apex - up * 0.68
    m.paint(PINK, "path")
    for k in range(3):
        m.box(0.27, 0.056, 0.018, T(hang + up * 0.02 * k) @ R("Z", yaw + 70 + k * 3), 0.004)
    m.paint(SNOW, "cloth").tube([hang + Vector((math.cos(u) * 0.02, math.sin(u) * 0.045, 0.028 + math.cos(u * 2) * 0.03)) for u in np.linspace(0, 6.283, 14)], 0.005, 5)
    m.tube([apex - up * 0.08, apex + (legs[1] - apex) * 0.3 + up * 0.1, Vector(legs[1]) + Vector((0.12, 0.1, 0.55))], 0.006, 6)
    # who does what
    kneel = a + d * L * 0.5 + up * 0.03
    figure(m, T(kneel) @ R("Z", yaw + 90), AMBER, NAVY, 1, "helmet", hands=((0.1, -0.3, 0.14), (-0.1, -0.26, 0.34)), feet=((0.09, -0.14, 0.0), (-0.08, 0.24, 0.03)), hip=0.27, lean=30, look=(0, 10), hatcol=SNOW)
    puller = Vector((b.x + 0.42, b.y + 0.12, 0))
    puller.z = ground(f, puller.x, puller.y)
    figure(m, T(puller) @ R("Z", -78), SKY, SLATE, 4, "helmet", hands=((0.08, -0.22, 0.86), (-0.06, -0.26, 0.7)), feet=((0.08, -0.12, 0), (-0.08, 0.12, 0)), lean=-14, look=(0, -14), hatcol=AMBER)
    # sawhorses, drawing, helper
    x, y = 2.32, -2.12
    z = ground(f, x, y)
    for s in (-1, 1):
        for q in (-1, 1):
            m.paint(PINE, "wood").beam((x + s * 0.16, y + q * 0.09, z), (x + s * 0.16, y, z + 0.2), 0.02)
    m.beam((x - 0.3, y, z + 0.215), (x + 0.36, y, z + 0.215), 0.1, 0.022, bev=0.004)
    figure(m, T((x + 0.02, y + 0.2, z)), "#e9f0f7", "#7a5a40", 3, "helmet", hands=((0.14, -0.3, 0.6), (-0.1, -0.32, 0.6)), lean=20, look=(0, 20), hatcol=SKY)
    m.paint(STEEL, "metal").box(0.16, 0.004, 0.05, T((x + 0.05, y - 0.02, z + 0.225)) @ R("Y", -24))
    figure(m, T((x - 0.42, y + 0.08, ground(f, x - 0.42, y + 0.08))) @ R("Z", 40), FIR, NAVY, 0, "bun", hands=((0.13, -0.24, 0.62), (-0.13, -0.24, 0.62)), look=(0, 16), hair="#7a4426")
    m.paint("#f4f8fb", "matt").box(0.15, 0.004, 0.11, T((x - 0.42 - 0.068, y + 0.08 - 0.095, ground(f, x - 0.42, y + 0.08) + 0.235)) @ R("Z", 40) @ R("X", -40))
    for i in range(5):
        m.paint((PINE, OAK, PINK, PINE, PINK)[i], "path" if i in (2, 4) else "plank").box(0.5, 0.06, 0.02, T((2.62, -2.5 - 0.012 * i, ground(f, 2.5, -2.5) + 0.021 * i)) @ R("Z", 14 + i * 3), 0.004)
    # ladder down into the cleft
    lx = t.CREVASSE + 0.1
    ladder(m, (lx + 0.12, -3.05, 1.05), (lx + 0.36, -3.02, ground(f, lx + 0.62, -3.0) + 0.24))
    figure(m, T((lx - 0.02, -2.98, 1.42)) @ R("Z", -100), AMBER, SLATE, 2, "helmet", pack=SKY, hands=((0.07, -0.27, 0.9), (-0.07, -0.25, 0.72)), feet=((0.06, -0.2, 0.2), (-0.06, -0.14, 0.02)), look=(0, -20), hatcol=SNOW)
    m.put("lager3")


def camp4(f):
    """agree on the pace: steep stairs beside gentle bends, a bench to rest"""
    m = Mesh()
    a, b = Vector((2.36, -1.03, 4.2)), Vector((2.12, -0.4, 4.92))
    stairs(m, a, b, 0.24, 10)
    n = (b - a)
    yaw = math.degrees(math.atan2(n.y, n.x)) + 90
    for u, c, s, h in ((0.34, AMBER, 0, "beanie"), (0.76, SKY, 2, "helmet")):
        p = a + n * u + Vector((0, 0, 0.05))
        figure(m, T(p) @ R("Z", yaw), c, NAVY, s, h, pack=SNOW, hands=((0.12, -0.24, 0.62), (-0.13, -0.05, 0.5)), feet=((0.06, -0.16, 0.13), (-0.06, 0.05, 0.0)), lean=12, look=(0, -8), hatcol="#e9f0f7")
    # bench with a view, further along the ledge
    x, y = 3.0, -0.74
    z = ground(f, x, y)
    bench(m, T((x, y, z)) @ R("Z", 6), 0.52)
    for i, (dx, c, s, h, hc) in enumerate(((-0.13, "#e9f0f7", 1, "brim", "#8a5a33"), (0.13, FIR, 3, "bob", None))):
        figure(m, T((x + dx, y - 0.0, z)) @ R("Z", 6 + (12 if i else -14)), c, "#7a5a40" if i else NAVY, s, h, hands=((0.1, -0.2, 0.52), (-0.1, -0.18, 0.5)), feet=((0.07, -0.26, 0), (-0.07, -0.24, 0)), hip=0.42, look=((-20, 0), (18, -4))[i], hatcol=hc, hair="#a9662f", scarf=(None, AMBER)[i])
    rucksack(m, T((x + 0.36, y - 0.04, z)) @ R("Z", -20), AMBER, 0.8)
    m.paint(SLATE, "metal").cyl(0.018, 0.08, T((x + 0.02, y - 0.02, z + 0.18)), 10, 0.004)
    # one walks the bends with poles
    P = t.trail(16)
    i = int(np.argmin([np.linalg.norm(p - (1.32, -1.12, 4.4)) for p in P]))
    d = P[i + 2] - P[i - 2]
    figure(m, T(Vector(P[i]) + Vector((0, 0, 0.05))) @ R("Z", math.degrees(math.atan2(d[1], d[0])) + 90), "#cfe3f4", SLATE, 4, "beanie", pack="#2f7fb8", hands=((0.17, -0.2, 0.44), (-0.17, -0.12, 0.44)), feet=WALK, lean=8, hatcol=AMBER, pole=(0, 1))
    m.put("lager4")
    x, y = 3.72, -0.12
    h = Mesh()
    hut(h, T((x, y, ground(f, x, y - 0.2) - 0.02)) @ R("Z", 14), 0.86, 0.66, 0.4)
    h.put("huette")


def camp5(f):
    """keep the change going: lit suspension bridge above the clouds"""
    m = Mesh()
    a, b = Vector(t.BRIDGE[0]) + Vector((0, 0, 0.03)), Vector(t.BRIDGE[1]) + Vector((0, 0, 0.03))
    deck = suspension(m, a, b, 0.26, 0.26)
    d = b - a
    yaw = math.degrees(math.atan2(d.y, d.x)) + 90
    crowd = ((0.17, "#e9f0f7", 1, "beanie", AMBER), (0.36, AMBER, 3, "bob", None), (0.5, SKY, 2, "helmet", SNOW), (0.8, FIR, 0, "beanie", SKY))
    for i, (u, c, s, h, hc) in enumerate(crowd):
        p = deck(u) + Vector((0, 0, 0.012))
        up = i in (1, 2)
        figure(m, T(p) @ R("Z", yaw + (180 if i == 2 else 0)), c, (NAVY, "#7a5a40", SLATE, NAVY)[i], s, h, pack=None if i == 1 else (SNOW, None, FIR, AMBER)[i],
               hands=((0.27, 0.0, 0.62), (-0.14, -0.3 if up else -0.05, 0.62 if up else 0.62)), feet=WALK if i % 2 else WALK2, look=((0, 0), (-28, 4), (0, 6), (40, -4))[i], hatcol=hc)
    m.put("lager5")
    for i, u in enumerate((0.16, 0.5, 0.84)):
        p = deck(u)
        point(f"l5{i}", (p.x, p.y - 0.12, p.z + 0.36), 1.5, "#ffc27a", 0.06)
    # clouds in the gorge and around the peaks
    puffs = [
        ((-1.05, 0.55, 5.02), 0.62, 3, 8), ((-1.6, 1.25, 5.25), 0.5, 5, -20), ((-0.45, 1.3, 5.35), 0.46, 7, 24),
        ((-4.75, -0.1, 4.5), 0.72, 5, 14), ((4.75, 0.7, 5.0), 0.86, 3, -12), ((3.5, 1.5, 6.5), 0.52, 7, 10), ((-3.9, 1.6, 6.35), 0.44, 7, -8),
    ]  # fmt: skip
    for i, (p, s, seed, a) in enumerate(puffs):
        place(cloud(seed).copy() if False else cloud(seed), f"wolke{i}", T(p) @ R("Z", a) @ S(s))


def camp6(f, turn=30):
    """hand over: the party arrives, the goat is already there"""
    m = Mesh()
    x, y, z = t.SUMMIT
    z = ground(f, x, y)
    # a crag for the goat, built from the same layers
    from shapely.geometry import Polygon

    q = np.random.default_rng(4)
    k = 26
    for i, (cx, ex, ey, col) in enumerate(((-0.14, 0.68, 0.42, "#a3b9c9"), (-0.17, 0.6, 0.33, "#b7cbd9"), (-0.18, 0.53, 0.26, "#c6d8e5"), (-0.5, 0.2, 0.2, "#dde9f2"))):
        p = Polygon([((ex * (1 + 0.16 * q.normal() * 0.6)) * math.cos(2 * math.pi * j / k), (ey * (1 + 0.16 * q.normal() * 0.6)) * math.sin(2 * math.pi * j / k)) for j in range(k)]).buffer(-0.03).buffer(0.05)
        m.paint(col, "layer").prism([(a_ + x + cx, b_ + y + 0.08) for a_, b_ in list(p.exterior.coords)[:-1]], 0.11 if i < 3 else 0.158, T((0, 0, z + 0.11 * i)), 0.012)
    # flag behind her
    flag(m, T((x + 0.46, y + 0.34, z)) @ R("Z", 6), 1.9, 0.72, 0.42)
    for i, (r_, dz) in enumerate(((0.1, 0), (0.085, 0.05), (0.07, 0.095), (0.05, 0.135), (0.034, 0.17))):
        m.paint(mix("#7b90a1", "#b9c9d6", i / 5), "matt").ball(r_, T((x + 0.42, y + 0.32, z + dz + 0.025)), 9, 6, ez=0.42)
    # the group
    P = t.trail(16)
    e = Vector(P[-1])
    figure(m, T((x + 0.42, y - 0.22, z)) @ R("Z", -58), AMBER, NAVY, 0, "beanie", pack=SKY, hands=((0.2, -0.05, 1.12), (-0.2, -0.05, 1.12)), look=(0, -16), hatcol="#e9f0f7")
    figure(m, T((x + 0.12, y - 0.36, z)) @ R("Z", -20), SKY, SLATE, 2, "helmet", hands=((0.16, -0.14, 0.46), (-0.27, -0.02, 0.72)), look=(-30, -14), hatcol=SNOW)
    figure(m, T((x - 0.1, y - 0.4, z)) @ R("Z", -6), "#e9f0f7", "#7a5a40", 3, "bob", pack=AMBER, hands=((0.27, 0.0, 0.72), (-0.14, -0.14, 0.46)), look=(-18, -14), hair="#5a2f1a", scarf=FIR)
    d = Vector(P[-1]) - Vector(P[-4])
    figure(m, T(e + Vector((0.05, 0, 0.05))) @ R("Z", math.degrees(math.atan2(d.y, d.x)) + 90), FIR, NAVY, 4, "beanie", pack=(AMBER, 1.1), hands=((0.2, -0.14, 0.46), (-0.2, -0.1, 0.46)), feet=WALK, lean=10, look=(0, -12), hatcol=SKY, pole=(0, 1))
    m.put("lager6")
    beast = shared_goat(turn)
    k = 0.94
    return place(beast, "ziege", T((x - 0.1, y + 0.08, z + 0.33)) @ R("Z", 180) @ S(k))


def shared_goat(turn=30):
    from lib import MESHES

    key = f"goat{turn}"
    if key not in MESHES:
        MESHES[key] = g.goat(rise=0.17, turn=turn).data(key)
    return MESHES[key]


def store(f):
    """the store of the expedition behind the front cut"""
    x0, x1, z0, z1, dep = t.STORE
    y0 = t.Y0
    m = Mesh()
    w, mid = x1 - x0, (x0 + x1) / 2
    m.paint(PINE, "plank")
    for i in range(6):
        m.box(w / 6 - 0.008, dep - 0.02, 0.02, T((x0 + (i + 0.5) * w / 6, y0 + dep / 2, z0)), 0.003)
    # shelves at the back
    for z in (0.22, 0.52, 0.8):
        m.paint(OAK, "plank").box(w - 0.12, 0.2, 0.022, T((mid, y0 + dep - 0.12, z0 + z)), 0.004)
    for x in (x0 + 0.07, mid, x1 - 0.07):
        m.beam((x, y0 + dep - 0.2, z0), (x, y0 + dep - 0.2, z0 + 0.84), 0.026)
    r = np.random.default_rng(2)
    cols = [SKY, AMBER, SNOW, "#2f7fb8", FIR, "#cfe3f4"]
    for z in (0.242, 0.542):
        x = x0 + 0.16
        while x < x1 - 0.14:
            k = r.integers(4)
            y = y0 + dep - 0.13
            if k == 0:
                crate(m, T((x, y, z0 + z)), 0.15, 0.13, 0.12, (PINE, OAK)[r.integers(2)])
            elif k == 1:
                m.paint(cols[r.integers(6)], "cloth").limb((x - 0.04, y, z0 + z + 0.045), (x + 0.04, y, z0 + z + 0.045), 0.045)
            elif k == 2:
                m.paint(cols[r.integers(6)], "lack").cyl(0.05, 0.13, T((x, y, z0 + z)), 14, 0.012)
            else:
                rucksack(m, T((x, y, z0 + z)), cols[r.integers(6)], 0.68)
            x += 0.17 + 0.03 * r.random()
    figure(m, T((x0 + 0.42, y0 + 0.36, z0 + 0.02)) @ R("Z", 160), AMBER, NAVY, 1, "beanie", hands=((0.12, -0.26, 0.74), (-0.12, -0.26, 0.74)), look=(0, 0), hatcol=SNOW)
    crate(m, T((x0 + 0.33, y0 + 0.5, z0 + 0.02 + 0.3)) if False else T((x0 + 0.9, y0 + 0.24, z0 + 0.02)) @ R("Z", 12), 0.24, 0.2, 0.17, OAK, True)
    rucksack(m, T((x0 + 1.24, y0 + 0.26, z0 + 0.02)) @ R("Z", -14), SKY, 0.95)
    coil(m, T((x0 + 0.9, y0 + 0.24, z0 + 0.12)), 0.06, SNOW, 5)
    m.paint("#33454f", "lack").limb((mid, y0 + 0.34, z1), (mid, y0 + 0.34, z1 - 0.12), 0.006, segs=6)
    m.lathe([(0.012, 0.05), (0.075, 0.0), (0.07, 0.0), (0.008, 0.045)], 18, T((mid, y0 + 0.34, z1 - 0.18)))
    m.paint("#ffcf8a", "lamp").ball(0.026, T((mid, y0 + 0.34, z1 - 0.18)), 12, 8)
    m.put("magazin")
    point("lager", (mid, y0 + 0.36, z1 - 0.26), 3.2, "#ffc27a", 0.05)


def places(f):
    """the four places of the services on the big model: railing, via ferrata and weather station; the bridge is camp 5"""
    m = Mesh()
    P = t.trail(16)
    part = [p for p in P if -3.35 < p[0] < -1.7 and p[2] < 2.4]
    n = len(part)
    for s in (-1, 1):
        side = []
        for i, p in enumerate(part):
            d = np.array(part[min(n - 1, i + 1)]) - np.array(part[max(0, i - 1)])
            d /= np.linalg.norm(d[:2])
            side.append((p[0] - d[1] * 0.155 * s, p[1] + d[0] * 0.155 * s, p[2] + 0.03))
        rail(m, side, 0.21, 0.24)
    # via ferrata in the big wall
    def wall(x, z):
        ys = np.arange(-1.9, 1.0, 0.02)
        for y in ys:
            if ground(f, x, y) >= z - 0.01:
                return y
        return 1.0
    way = []
    for i, z in enumerate(np.arange(3.35, 5.12, 0.105)):
        x = 0.62 - 0.5 * (i / 17) + 0.16 * math.sin(i * 0.55)
        y = wall(x, z)
        way.append(Vector((x, y - 0.035, z)))
        m.paint(PINK, "path").limb((x - 0.1, y - 0.045, z), (x + 0.1, y - 0.045, z), 0.016, segs=8)
        for s in (-1, 1):
            m.limb((x + s * 0.09, y - 0.045, z), (x + s * 0.09, y + 0.05, z), 0.013, segs=6)
    m.paint(SNOW, "lack").tube([w + Vector((0.17, -0.035 - 0.02 * math.sin(i * 1.7), 0.02)) for i, w in enumerate(way)], 0.008, 6)
    for k, (i, c, skin, hc, pk) in enumerate(((2, SKY, 2, SNOW, AMBER), (7, AMBER, 0, SNOW, None), (12, "#e9f0f7", 4, AMBER, FIR))):
        w = way[i]
        figure(m, T((w.x, w.y - 0.115, w.z - 0.03)) @ R("Z", 180), c, (NAVY, SLATE, NAVY)[k], skin, "helmet", hatcol=hc, pack=pk, hands=((0.09, -0.17, 1.0), (-0.09, -0.17, 0.78)), feet=((0.07, -0.15, 0.24), (-0.07, -0.12, 0.0)), look=(0, -26))
    m.put("steig")
    from worlds import dome_house

    d = Mesh()
    x, y = t.PEAK
    z = ground(f, x, y)
    dome_house(d, T((x, y, z - 0.01)) @ R("Z", 14) @ S(0.62))
    d.paint(SNOW, "lack").limb((x - 0.42, y - 0.12, z), (x - 0.42, y - 0.12, z + 0.95), 0.012, segs=8)
    d.paint(PINK, "path").beam((x - 0.54, y - 0.14, z + 0.88), (x - 0.3, y - 0.1, z + 0.88), 0.014)
    d.put("warte")
    point("wartenlicht", (x + 0.02, y - 0.22, z + 0.52), 1.6, "#ffbf73", 0.06)


def forest(f, n=330, seed=5):
    r = np.random.default_rng(seed)
    free = [(-4.4, -2.35, 1.3), (-0.4, -2.1, 0.95), (2.35, -2.2, 0.65), (4.4, -1.5, 0.5), (3.6, -0.1, 0.62), (2.7, -0.9, 0.8), (0.95, -3.7, 1.0)]
    put = []
    k = 0
    tries = 0
    while k < n and tries < 40000:
        tries += 1
        x, y = r.uniform(t.X0 + 0.22, t.X1 - 0.22), r.uniform(t.Y0 + 0.2, t.Y1 - 0.2)
        i, j = int((y - f["ys"][0]) / t.GRID), int((x - f["xs"][0]) / t.GRID)
        h = f["H"][i, j]
        if h < 0.55 or h > 4.3 or f["dist"][i, j] < 0.3 or f["brook"][i, j] < 0.24 or f["lake"][i, j] < 1.24:
            continue
        # clusters, fewer trees with height, none on the front rim in front of the camps
        dens = 0.5 + 0.5 * math.sin(x * 1.7 + 1.3 * math.sin(y * 1.3)) * math.cos(y * 1.9 + x * 0.6)
        if r.random() > dens * (1.05 - max(0, h - 1.8) / 2.7):
            continue
        if any((x - a) ** 2 + (y - b) ** 2 < c * c for a, b, c in free):
            continue
        if abs(x - t.CREVASSE) < 0.75 and y < -1.0:
            continue
        s = r.uniform(0.42, 0.86) * (1.0 - max(0, h - 1.5) * 0.12)
        # keep the trail visible: small trees in front of it
        front = f["dist"][i, j] < 0.75 and any(abs(p[0] - x) < 0.3 and 0 < p[1] - y < 0.8 for p in t.TRAIL)
        if front:
            s *= 0.62
        if any((x - a) ** 2 + (y - b) ** 2 < (0.115 * (s + c) / 0.6) ** 2 for a, b, c in put):
            continue
        put.append((x, y, s))
        z = ground(f, x, y)
        place(tree(int(r.integers(5)), h + r.normal() * 0.35 > 2.9), f"tanne{k}", T((x, y, z - 0.012)) @ R("Z", r.uniform(0, 360)) @ S(s * r.uniform(0.85, 1.1), s * r.uniform(0.85, 1.1), s * 1.12))
        k += 1
    # stones and bushes
    for i in range(150):
        x, y = r.uniform(t.X0 + 0.2, t.X1 - 0.2), r.uniform(t.Y0 + 0.15, t.Y1 - 0.2)
        a, b = int((y - f["ys"][0]) / t.GRID), int((x - f["xs"][0]) / t.GRID)
        if f["dist"][a, b] < 0.22 or f["lake"][a, b] < 1.2 or any((x - p) ** 2 + (y - q) ** 2 < (c * 0.62) ** 2 for p, q, c in free):
            continue
        s = r.uniform(0.03, 0.1)
        place(rock(int(r.integers(6))), f"stein{i}", T((x, y, ground(f, x, y) + s * 0.3)) @ R("Z", r.uniform(0, 360)) @ S(s))
    m = Mesh()
    for i in range(120):
        x, y = r.uniform(t.X0 + 0.2, t.X1 - 0.2), r.uniform(t.Y0 + 0.12, 0.5)
        a, b = int((y - f["ys"][0]) / t.GRID), int((x - f["xs"][0]) / t.GRID)
        if f["H"][a, b] > 2.7 or f["dist"][a, b] < 0.24 or f["lake"][a, b] < 1.2:
            continue
        if i % 3:
            bush(m, T((x, y, ground(f, x, y))), r.uniform(0.045, 0.085), seed=i)
        else:
            for q in range(7):
                u = (x + r.normal() * 0.09, y + r.normal() * 0.09)
                z = ground(f, *u)
                m.paint(("#ffffff", AMBER, "#ffe08a")[i % 9 // 3], "lack").ball(0.013, T((*u, z + 0.04)), 7, 5)
                m.paint("#4c9a5b", "matt").limb((*u, z), (*u, z + 0.035), 0.004, segs=4)
    m.put("gruen")


def plinth():
    m = Mesh()
    a = rounded_rect(t.W + 0.02, t.D + 0.02, 0.36)
    lift = T((0, t.CY, 0))
    m.paint("#f4f8fc", "lack").prism(a, 0.05, lift @ T((0, 0, t.FLOOR - 0.05)), 0.0, True)
    b = rounded_rect(t.W + 0.5, t.D + 0.5, 0.6)
    m.paint("#0d2b26", "matt").prism(b, 0.42, lift @ T((0, 0, t.FLOOR - 0.47)), 0.05, True)
    m.put("sockel")


def build(winter=False, people=True):
    f = t.carve_brook(t.field())
    t.build(f, winter).put("berg")
    w, _ = t.water(f)
    w.put("see")
    t.brook(f).put("bach")
    t.trail_mesh(f).put("weg")
    plinth()
    camp1(f), camp2(f), camp3(f), camp4(f), camp5(f)
    camp6(f)
    store(f)
    places(f)
    forest(f)
    return f
