"""Writes the measured data of the model for the page: elevation profile, contour lines, layered edges, places on the map.

    python export.py <file.ts>
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy  # noqa: F401  (brings mathutils)
from contourpy import contour_generator
from mathutils import Matrix, Vector
from shapely.geometry import LineString

import terrain as t


def path(p, k=1, close=False):
    f = lambda v: f"{v:.{k}f}".rstrip("0").rstrip(".") if k else str(int(round(v)))
    out = [f"M{f(p[0][0])} {f(p[0][1])}"]
    out += [f"L{f(a)} {f(b)}" for a, b in p[1:]]
    return "".join(out) + ("Z" if close else "")


def profile():
    """distance walked against height, 0…1000 by 0…300"""
    P = np.array(t.trail(16))
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[:, :2], axis=0), axis=1))]
    # a little life between the control points, the camps stay where they are
    z = P[:, 2] + 0.05 * np.sin(d * 5.1) + 0.035 * np.sin(d * 11.7 + 1)
    x = 20 + 960 * d / d[-1]
    y = 285 - 262 * (z - z.min()) / (z.max() - z.min())
    line = np.array(LineString(np.c_[x, y]).simplify(0.7).coords)
    camps = [[round(float(x[i * 16]), 1), round(float(np.interp(x[i * 16], line[:, 0], line[:, 1])), 1)] for i in t.CAMP_AT]
    camps[-1] = [round(float(line[-1][0]), 1), round(float(line[-1][1]), 1)]
    return line, camps


def contours(f):
    """seen from above, 0…1240 by 0…780, every second layer"""
    gen = contour_generator(x=f["xs"], y=f["ys"], z=f["H"])
    out = []
    for z in np.arange(0.6, 7.9, 0.32):
        d = []
        for l in gen.lines(float(z)):
            if len(l) < 26:
                continue
            p = np.c_[(l[:, 0] - t.X0) * 100, (t.Y1 - l[:, 1]) * 100]
            p = np.array(LineString(p).simplify(1.6).coords)
            d.append(path(p, 0, np.allclose(p[0], p[-1])))
        if d:
            out.append("".join(d))
    P = np.array(t.trail(8))
    way = path(np.array(LineString(np.c_[(P[:, 0] - t.X0) * 100, (t.Y1 - P[:, 1]) * 100]).simplify(1).coords), 0)
    marks = [[round((t.TRAIL[i][0] - t.X0) * 100), round((t.Y1 - t.TRAIL[i][1]) * 100)] for i in t.CAMP_AT]
    return out, way, marks


def edges():
    """three layered edges, 0…1440 by 0…90: the steps of the model as the seam between two grounds"""
    r = np.random.default_rng(11)
    sets = []
    for s in range(3):
        base = None
        one = []
        for k in range(3):
            x = np.linspace(0, 1440, 97)
            y = np.zeros_like(x)
            for f, a in ((0.0042, 15), (0.0091, 9), (0.021, 4)):
                y += a * np.sin(x * f + r.random() * 6.28 + 0)
            if base is None:
                base = y
            y = base * (0.8 + 0.1 * k) + y * 0.32 + 26 + k * 17
            p = np.array(LineString(np.c_[x, np.clip(y, 3, 88)]).simplify(0.5).coords)
            one.append(path(p, 1) + "L1440 91L0 91Z")
        sets.append(one)
    return sets


def camera(eye, target, lens, w, h, points, shift=0):
    eye, target = Vector(eye), Vector(target)
    q = (target - eye).to_track_quat("-Z", "Y").to_matrix().transposed()
    out = {}
    for n, p in points.items():
        v = q @ (Vector(p) - eye)
        s = lens / 36
        x = v.x / -v.z * s
        y = v.y / -v.z * s * (w / h)
        out[n] = [round((0.5 + x) * 100, 1), round((0.5 - y + shift * w / h) * 100, 1)]
    return out


def main():
    f = t.carve_brook(t.field())
    line, camps = profile()
    lines, way, marks = contours(f)
    from render import STILLS

    _, _, eye, tgt, lens, w, h, _, opt = STILLS["karte"]
    P = np.array(t.trail(6))
    pts = {
        "0": (-2.5, -2.72, 1.45),
        "1": (0.3, -1.1, 4.5),
        "2": (-1.05, 0.9, 6.1),
        "3": (t.PEAK[0], t.PEAK[1], 7.5),
    }
    places = camera(eye, tgt, lens, w, h, pts, opt.get("shift", 0))
    with open(sys.argv[1], "w") as o:
        o.write("/** Measured from the model by blender/gipfel/export.py; do not edit by hand. */\n\n")
        o.write("/** Elevation profile of the trail: distance walked (0…1000) and height (0…300, down is low). */\n")
        o.write(f"export const profileLine =\n  {json.dumps(path(line, 1))};\n")
        o.write(f"export const profilePoints: readonly (readonly [number, number])[] = {json.dumps([[round(float(a), 1), round(float(b), 1)] for a, b in line[:: 1]])};\n")
        o.write(f"/** The six camps on the profile. */\nexport const profileCamps: readonly (readonly [number, number])[] = {json.dumps(camps)};\n")
        o.write(f"/** Contour lines seen from above, viewBox 0 0 1240 780. */\nexport const contourLines: readonly string[] = {json.dumps(lines)};\n")
        o.write(f"export const contourTrail =\n  {json.dumps(way)};\nexport const contourCamps: readonly (readonly [number, number])[] = {json.dumps(marks)};\n")
        o.write(f"/** Layered seams, viewBox 0 0 1440 90. */\nexport const seams: readonly (readonly string[])[] = {json.dumps(edges())};\n")
        o.write(f"/** The four places on the picture karte.webp, in percent. */\nexport const mapPlaces: readonly (readonly [number, number])[] = {json.dumps([places[str(i)] for i in range(4)])};\n")


if __name__ == "__main__":
    main()
