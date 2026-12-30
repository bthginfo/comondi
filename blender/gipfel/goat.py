"""The mountain goat, sculpted from smooth volumes (signed distances) and painted like carved limewood.

She looks towards +X; withers height is 1. Use goat().put(...) with a turn.
"""
import math

import numpy as np
from mathutils import Matrix, Vector
from skimage.measure import marching_cubes

from lib import Mesh, lin, spline

WOOD, LIGHT, DARK, HOOF = "#c08a55", "#ead3ae", "#4f2f1f", "#221917"


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h), h


class Sculpt:
    def __init__(self, lo, hi, res):
        self.lo = np.array(lo, float)
        self.res = res
        n = np.ceil((np.array(hi) - self.lo) / res).astype(int) + 1
        g = [self.lo[i] + np.arange(n[i]) * res for i in range(3)]
        self.P = np.stack(np.meshgrid(*g, indexing="ij"), -1).astype(np.float32)
        self.d = np.full(self.P.shape[:3], 9.0, np.float32)
        self.c = np.zeros((*self.d.shape, 3), np.float32)

    def join(self, d, col, k=0.05):
        self.d, h = smin(self.d, d, k)
        h = h[..., None]
        self.c = self.c * h + np.array(lin(col), np.float32) * (1 - h)

    def cut(self, d, k=0.02):
        h = np.clip(0.5 - 0.5 * (self.d + d) / k, 0, 1)
        self.d = self.d * (1 - h) - d * h + k * h * (1 - h)

    def ell(self, c, r, col=WOOD, k=0.05, rot=None):
        q = self.P - np.array(c, np.float32)
        if rot is not None:
            q = q @ np.array(rot, np.float32)
        r = np.array(r, np.float32)
        a = np.linalg.norm(q / r, axis=-1)
        b = np.linalg.norm(q / (r * r), axis=-1)
        self.join(a * (a - 1) / np.maximum(b, 1e-6), col, k)

    def cone(self, a, b, r0, r1, col=WOOD, k=0.05):
        a, b = np.array(a, np.float32), np.array(b, np.float32)
        ab = b - a
        t = np.clip(((self.P - a) @ ab) / (ab @ ab), 0, 1)
        d = np.linalg.norm(self.P - a - t[..., None] * ab, axis=-1) - (r0 + (r1 - r0) * t)
        self.join(d, col, k)

    def chain(self, pts, radii, col=WOOD, k=0.05, inner=0.03):
        d = None
        for a, b, r0, r1 in zip(pts, pts[1:], radii, radii[1:]):
            a, b = np.array(a, np.float32), np.array(b, np.float32)
            ab = b - a
            t = np.clip(((self.P - a) @ ab) / (ab @ ab), 0, 1)
            e = np.linalg.norm(self.P - a - t[..., None] * ab, axis=-1) - (r0 + (r1 - r0) * t)
            d = e if d is None else smin(d, e, inner)[0]
        self.join(d, col, k)

    def mesh(self, paint=None):
        from scipy.ndimage import label

        parts, n = label(self.d < 0)
        if n > 1:
            main = np.argmax(np.bincount(parts.ravel())[1:]) + 1
            self.d[(parts != main) & (parts > 0)] = 0.02
        v, f, _, _ = marching_cubes(self.d, 0.0)
        i = np.clip(np.round(v).astype(int), 0, np.array(self.d.shape) - 1)
        c = self.c[i[:, 0], i[:, 1], i[:, 2]]
        # the paint of the neighbouring cells, so colour edges stay soft
        for ax in range(3):
            for s in (-1, 1):
                j = i.copy()
                j[:, ax] = np.clip(j[:, ax] + s, 0, self.d.shape[ax] - 1)
                c = c + self.c[j[:, 0], j[:, 1], j[:, 2]]
        c = c / 7
        v = v * self.res + self.lo
        if paint:
            c = paint(v, c)
        return v, f[:, ::-1], c


def frame(o, yaw=0.0, pitch=0.0, roll=0.0):
    return Matrix.Translation(o) @ Matrix.Rotation(math.radians(yaw), 4, "Z") @ Matrix.Rotation(math.radians(pitch), 4, "Y") @ Matrix.Rotation(math.radians(roll), 4, "X")


def goat(rise=0.2, turn=30, nod=0, res=0.011, collar=True, step=0.0):
    """rise: how much higher the front hooves stand; turn: the head towards the viewer (right-hand side is negative)"""
    pitch = math.degrees(math.atan2(rise, 0.72)) * 0.86
    body = Matrix.Translation((-0.36, 0, 0.62)) @ Matrix.Rotation(math.radians(-pitch), 4, "Y") @ Matrix.Translation((0.36, 0, -0.62))
    B = lambda *p: tuple(body @ Vector(p))
    Brot = body.to_3x3()
    s = Sculpt((-0.95, -0.42, -0.06), (1.35, 0.42, 1.62 + rise), res)
    # trunk
    s.ell(B(-0.34, 0, 0.755), (0.27, 0.175, 0.225), k=0.02, rot=Brot)
    s.ell(B(-0.02, 0, 0.725), (0.38, 0.185, 0.205), k=0.12, rot=Brot)
    s.ell(B(0.27, 0, 0.735), (0.27, 0.178, 0.255), k=0.12, rot=Brot)
    s.ell(B(0.2, 0, 0.9), (0.24, 0.085, 0.1), k=0.1, rot=Brot)
    s.ell(B(-0.42, 0, 0.88), (0.17, 0.11, 0.09), k=0.1, rot=Brot)
    # neck: strong, upright, with a mane along the chest
    n0, n1, n2 = Vector(B(0.4, 0, 0.82)), Vector(B(0.52, 0, 1.0)), Vector(B(0.6, 0, 1.2))
    s.chain([n0, n1, n2], [0.195, 0.145, 0.108], k=0.1)
    s.ell(B(0.53, 0, 0.8), (0.12, 0.1, 0.17), LIGHT, k=0.09, rot=Brot)
    for a in (-0.055, 0.0, 0.055):
        s.cone(B(0.62, a, 0.86), B(0.6, a * 1.3, 0.6), 0.042, 0.012, LIGHT, 0.035)
        s.cone(B(0.66, a * 0.8, 0.98), B(0.665, a * 1.2, 0.74), 0.042, 0.012, LIGHT, 0.035)
    # tail
    s.chain([B(-0.57, 0, 0.9), B(-0.65, 0, 0.99), B(-0.67, 0, 1.07)], [0.05, 0.045, 0.014], DARK, 0.04)

    # legs: front hooves on the higher stone
    def leg(pts, radii, side, thigh=None):
        pts = [(x, y * side, z) for x, y, z in pts]
        s.chain(pts, radii, k=0.06, inner=0.025)
        if thigh:
            s.ell((thigh[0], thigh[1] * side, thigh[2]), thigh[3], k=0.08)
        x, y, z = pts[-1]
        for dy in (-0.021, 0.021):
            s.cone((x + 0.012, y + dy, z - 0.016), (x + 0.052, y + dy * 1.15, z - 0.05), 0.03, 0.027, HOOF, 0.01)

    sh = B(0.31, 0.1, 0.62)
    f = step
    leg([sh, (0.36 + f * 0.5, 0.108, 0.36 + rise), (0.345 + f, 0.108, 0.12 + rise), (0.36 + f, 0.108, 0.075 + rise)], [0.098, 0.052, 0.037, 0.042], 1, (sh[0] - 0.01, sh[1] + 0.005, sh[2] + 0.06, (0.105, 0.07, 0.17)))
    leg([sh, (0.42, 0.108, 0.35 + rise), (0.44, 0.108, 0.12 + rise), (0.46, 0.108, 0.075 + rise)], [0.098, 0.052, 0.037, 0.042], -1, (sh[0] - 0.01, sh[1] + 0.005, sh[2] + 0.06, (0.105, 0.07, 0.17)))
    hp = B(-0.37, 0.1, 0.7)
    leg([hp, (-0.29, 0.128, 0.5), (-0.475, 0.12, 0.33), (-0.45, 0.118, 0.11), (-0.435, 0.118, 0.075)], [0.13, 0.085, 0.046, 0.037, 0.042], 1, (hp[0], hp[1] + 0.02, hp[2] - 0.03, (0.15, 0.08, 0.19)))
    leg([hp, (-0.36, 0.128, 0.49), (-0.57, 0.12, 0.33), (-0.555, 0.118, 0.11), (-0.54, 0.118, 0.075)], [0.13, 0.085, 0.046, 0.037, 0.042], -1, (hp[0], hp[1] + 0.02, hp[2] - 0.03, (0.15, 0.08, 0.19)))

    # head: x along the muzzle, tilted down
    H = frame(n2 + Vector((0.055, 0, 0.075)), turn, 21 + nod) @ Matrix.Scale(1.1, 4)
    h = lambda *p: tuple(H @ Vector(p))
    Hr = H.to_3x3().normalized()
    sc = 1.1
    R3 = lambda x, y, z: (x * sc, y * sc, z * sc)
    s.ell(h(-0.01, 0, 0.022), R3(0.11, 0.08, 0.098), k=0.07, rot=Hr)
    s.ell(h(0.06, 0, 0.06), R3(0.085, 0.062, 0.05), k=0.05, rot=Hr)
    s.cone(h(0.06, 0, 0.015), h(0.31, 0, -0.022), 0.076 * sc, 0.042 * sc, WOOD, 0.05)
    s.cone(h(0.1, 0, 0.052), h(0.3, 0, 0.014), 0.034 * sc, 0.026 * sc, DARK, 0.03)
    s.ell(h(0.335, 0, -0.012), R3(0.036, 0.041, 0.037), "#33211b", k=0.028, rot=Hr)
    s.cone(h(0.05, 0, -0.045), h(0.29, 0, -0.052), 0.05 * sc, 0.027 * sc, LIGHT, 0.035)  # jaw
    for side in (-1, 1):
        s.ell(h(0.078, 0.066 * side, 0.052), R3(0.045, 0.024, 0.024), k=0.026, rot=Hr)  # brow
        s.ell(h(0.005, 0.062 * side, -0.03), R3(0.07, 0.03, 0.055), k=0.04, rot=Hr)  # cheek
        s.cone(h(0.115, 0.065 * side, 0.02), h(0.28, 0.038 * side, -0.02), 0.014 * sc, 0.009 * sc, DARK, 0.012)
        e = H @ frame((-0.05, 0.075 * side, 0.05), 0, 0, 0)
        for t in np.linspace(0, 1, 8):
            w = (0.03 + 0.024 * math.sin(math.pi * min(1, 0.2 + t))) * (1 - 0.55 * t**2) * sc
            c = e @ Vector((-0.085 * t, (0.02 + 0.155 * t) * side, 0.03 * t - 0.085 * t * t))
            s.ell(tuple(c), (w, 0.03, 0.019), WOOD if t < 0.8 else DARK, k=0.024, rot=Hr)
        s.cut(np.linalg.norm((s.P - np.array(e @ Vector((-0.035, 0.09 * side, 0.034)), np.float32)) @ np.array(Hr, np.float32) / np.array((0.022, 0.06, 0.016), np.float32), axis=-1) * 0.018 - 0.018, 0.012)
        s.cut(np.linalg.norm(s.P - np.array(h(0.362, 0.021 * side, 0.004), np.float32), axis=-1) - 0.011, 0.012)
        s.cut(np.linalg.norm(s.P - np.array(h(0.112, 0.086 * side, 0.036), np.float32), axis=-1) - 0.026, 0.02)
    # mouth line
    q = (s.P - np.array(h(0.31, 0, -0.048), np.float32)) @ np.array(Hr, np.float32)
    s.cut(np.maximum(np.maximum(np.abs(q[..., 2] + 0.05 * q[..., 0]) - 0.004, np.abs(q[..., 0]) - 0.085), np.abs(q[..., 1]) - 0.08), 0.012)
    # beard: strands that end at different lengths, hanging free from the chin
    down = Vector((0, 0, -1))
    r = np.random.default_rng(4)
    back = Hr @ Vector((-1, 0, 0))
    left = Hr @ Vector((0, 1, 0))
    for i in range(11):
        a = (i - 5) / 5
        p = Vector(h(0.265 - 0.03 * (i % 3), 0.024 * a, -0.066))
        L = 0.36 - 0.13 * abs(a) - 0.06 * r.random()
        s.chain([p, p + down * L * 0.5 + back * 0.012 + left * 0.012 * a, p + down * L + back * (0.055 + 0.03 * r.random()) + left * 0.004 * a], [0.024, 0.02, 0.004], LIGHT, 0.014, 0.01)
    # coat: soft locks along the body and on the thighs
    locks = np.sin(s.P[..., 0] * 34 + s.P[..., 2] * 11 + 2.2 * np.sin(s.P[..., 1] * 19)) * np.sin(s.P[..., 2] * 27 - s.P[..., 0] * 9 + 1.7 * np.sin(s.P[..., 0] * 13))
    fade = np.clip((s.P[..., 2] - 0.42) / 0.2, 0, 1) * np.clip((n2.z - 0.06 - s.P[..., 2]) / 0.15, 0, 1)
    s.d += (0.0055 * locks * fade).astype(np.float32)

    def paint(v, c):
        # dark stripe along the back, dark front of the legs, light belly
        inv = np.array(body.inverted())
        q = v @ inv[:3, :3].T + inv[:3, 3]
        def blend(mask, col):
            nonlocal c
            c = c * (1 - mask[:, None]) + np.array(lin(col)) * mask[:, None]
        ramp = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1)
        wob = 0.012 * np.sin(v[:, 0] * 17 + v[:, 2] * 9)
        stripe = ramp(0.05 + wob - np.abs(q[:, 1]), 0, 0.02) * ramp(q[:, 2], 0.86, 0.92) * ramp(0.42 - q[:, 0], 0, 0.1)
        blend(stripe * 0.9, DARK)
        belly = ramp(0.62 - q[:, 2] + wob, 0, 0.08) * ramp(0.24 - np.abs(q[:, 0] - 0.0), 0, 0.08)
        blend(belly * 0.85, LIGHT)
        legs = ramp(0.36 + wob * 2 - v[:, 2] + np.where(v[:, 0] > 0.1, rise, 0), 0, 0.1) * (np.abs(v[:, 0]) < 0.75)
        blend(legs * 0.88 * (np.linalg.norm(c - np.array(lin(HOOF)), axis=1) > 0.05), DARK)
        flank = ramp(0.03 - np.abs(q[:, 2] - 0.62 - wob * 0.6), 0, 0.025) * ramp(0.3 - np.abs(q[:, 0]), 0, 0.08)
        blend(flank * 0.7, DARK)
        return c

    v, faces, c = s.mesh(paint)
    m = Mesh().paint(WOOD, "goat")
    m.add(v, faces, cols=c, soft=True)

    # horns: long scimitars with ridges on the front
    for side in (-1, 1):
        k = [(-0.005, 0.034, 0.08), (-0.03, 0.05, 0.2), (-0.11, 0.078, 0.36), (-0.245, 0.115, 0.49), (-0.42, 0.155, 0.555), (-0.6, 0.19, 0.53), (-0.74, 0.21, 0.43), (-0.81, 0.215, 0.33)]
        P = spline([(x, y * side, z) for x, y, z in k], 22)
        n = len(P)
        t = np.linspace(0, 1, n)
        base = 0.056 * (1 - t) ** 0.6 + 0.006
        saw = (t * 17) % 1.0
        ridge = np.where(t < 0.86, np.exp(-((saw - 0.5) ** 2) / 0.03), 0) * (1 - t * 0.7)
        seg = 14
        vv, cc, ff = [], [], []
        Hn = np.array(H)
        for i in range(n):
            d = P[min(i + 1, n - 1)] - P[max(i - 1, 0)]
            d /= np.linalg.norm(d)
            out = np.array([0, side, 0.0]) - d * (d[1] * side)
            out /= np.linalg.norm(out)
            front = np.cross(out, d) * side  # the outer curve
            for j in range(seg):
                a = 2 * math.pi * j / seg
                bulge = 1 + 0.26 * ridge[i] * max(0.0, math.cos(a)) ** 0.5
                p = P[i] + (front * math.cos(a) * 1.12 * bulge + out * math.sin(a) * 0.8) * base[i]
                vv.append(p @ Hn[:3, :3].T + Hn[:3, 3])
                lightness = 0.45 * ridge[i] * max(0.0, math.cos(a)) + 0.12 * t[i]
                cc.append(np.array(lin("#3d261b")) * (1 - lightness) + np.array(lin("#c69a68")) * lightness)
        for i in range(n - 1):
            for j in range(seg):
                b = (j + 1) % seg
                q = [i * seg + j, i * seg + b, (i + 1) * seg + b, (i + 1) * seg + j]
                ff.append(q if side > 0 else q[::-1])
        ff.append([(n - 1) * seg + j for j in range(seg)][:: 1 if side > 0 else -1])
        m.mat = "goat"
        m.add(vv, ff, cols=cc, soft=True)
        # eye: amber with a level pupil, set a little to the front
        look = Vector((0.42, 0.9 * side, 0.06)).normalized()
        c = Vector((0.108, 0.064 * side, 0.037))
        m.paint("#1a0f0c", "lack").ball(0.0285, H @ Matrix.Translation(c), 28, 20)
        m.paint("#e09324", "lack").ball(0.0215, H @ Matrix.Translation(c + look * 0.0112), 28, 20)
        side_ = Vector((0, 0, 1)).cross(look).normalized()
        q = Matrix((side_, look, Vector((0, 0, 1)))).transposed().to_4x4()
        m.paint("#120b0a", "lack").ball(0.0128, H @ Matrix.Translation(c + look * 0.0262) @ q, 20, 12, ex=1.05, ey=0.7, ez=0.42)
    if collar:
        # the trail ends as her collar
        mid = n1 + (n2 - n1) * 0.3
        ax = (n2 - n1).normalized()
        q = ax.to_track_quat("Z", "Y").to_matrix().to_4x4()
        CM = Matrix.Translation(mid) @ q
        ring = [(0.146 * math.cos(a), 0.138 * math.sin(a), 0) for a in np.linspace(0, 2 * math.pi, 41)]
        rows = []
        for x, y, _ in ring:
            rows.append([(x * 1.0, y, -0.032), (x * 1.1, y * 1.1, -0.026), (x * 1.1, y * 1.1, 0.026), (x, y, 0.032)])
        m.paint("#e4127f", "path").sheet(rows, CM, soft=False)
        fwd = CM.inverted().to_3x3() @ Vector((1, 0, -0.35))
        fwd.z = 0
        fwd.normalize()
        p = CM @ (fwd * 0.163)
        m.paint("#d9a441", "metal")
        m.lathe([(0.018, 0.0), (0.03, -0.02), (0.036, -0.055), (0.05, -0.085), (0.046, -0.085), (0.0, -0.07)][::-1], 18, Matrix.Translation(p + Vector((0.012, 0, 0.012))))
        m.ball(0.014, Matrix.Translation(p + Vector((0.012, 0, -0.08))), 10, 8)
    return m
