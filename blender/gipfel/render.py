"""Renders the stills and the ride.

    python render.py <folder> still [name ...]     single pictures
    python render.py <folder> ride large|small [first last step]

Finished files are skipped, so a run can be stopped and taken up again. RENDER_THREADS limits the cores.
"""
import json
import math
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector

import camps
import terrain as t
import worlds
from lib import area, cycles, lin, mix, place, reset

# sun from, power, colour, sky above, sky at the horizon, strength of the sky
LIGHT = {
    "morgen": ((-0.95, -0.6, 0.55), 3.3, "#fff0dc", "#c3d9f4", "#eef3f8", 0.95),
    "tag": ((-0.6, -0.8, 0.95), 3.7, "#fff7ec", "#cfe1f6", "#f3f6fa", 0.98),
    "spaet": ((-0.95, -0.5, 0.42), 3.2, "#ffd2a4", "#b4c6ec", "#ffe2cc", 0.66),
    "gluehen": ((-0.92, -0.62, 0.2), 4.1, "#ffa583", "#9e97dc", "#ffa9b4", 0.6),
    "abend": ((-0.9, -0.45, 0.22), 2.0, "#ffb08e", "#8a9fd8", "#dcc0dc", 0.62),
    "nacht": ((-0.5, -0.6, 0.8), 1.1, "#b4ccf6", "#6f8dca", "#9ab0dc", 0.6),
    "winter": ((-0.75, -0.35, 0.8), 3.6, "#fff4e4", "#bcd4f2", "#e6eef8", 0.82),
}

ORDER = ("morgen", "tag", "tag", "tag", "spaet", "gluehen", "gluehen")


class Stage:
    def __init__(self, scene):
        self.s = scene
        d = bpy.data.lights.new("sonne", "SUN")
        d.angle = 0.045
        self.sun = bpy.data.objects.new("sonne", d)
        scene.collection.objects.link(self.sun)
        w = bpy.data.worlds.new("himmel")
        scene.world = w
        w.use_nodes = True
        nt = w.node_tree
        self.bg = nt.nodes["Background"]
        tc = nt.nodes.new("ShaderNodeTexCoord")
        sep = nt.nodes.new("ShaderNodeSeparateXYZ")
        nt.links.new(tc.outputs["Generated"], sep.inputs[0])
        self.ramp = nt.nodes.new("ShaderNodeValToRGB")
        e = self.ramp.color_ramp.elements
        e[0].position, e[1].position = 0.0, 0.55
        nt.links.new(sep.outputs["Z"], self.ramp.inputs[0])
        nt.links.new(self.ramp.outputs[0], self.bg.inputs[0])
        c = bpy.data.cameras.new("kamera")
        c.clip_end = 200
        self.cam = bpy.data.objects.new("kamera", c)
        scene.collection.objects.link(self.cam)
        scene.camera = self.cam

    def light(self, a, b=None, u=0.0):
        A, B = LIGHT[a], LIGHT[b or a]
        k = lambda x, y: x + (y - x) * u
        d = Vector(A[0]).normalized().lerp(Vector(B[0]).normalized(), u)
        self.sun.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
        self.sun.data.energy = k(A[1], B[1])
        self.sun.data.color = mix(A[2], B[2], u)
        e = self.ramp.color_ramp.elements
        e[1].color = (*mix(A[3], B[3], u), 1)
        e[0].color = (*mix(A[4], B[4], u), 1)
        self.bg.inputs[1].default_value = k(A[5], B[5])

    def look(self, eye, target, lens, shift=(0, 0)):
        eye, target = Vector(eye), Vector(target)
        self.cam.location = eye
        self.cam.rotation_euler = (target - eye).to_track_quat("-Z", "Y").to_euler()
        self.cam.data.lens = lens
        self.cam.data.shift_x, self.cam.data.shift_y = shift

    def pixel(self, p):
        q = world_to_camera_view(self.s, self.cam, Vector(p))
        return [round(q.x * 100, 2), round((1 - q.y) * 100, 2)]


def ground():
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, t.FLOOR - 0.471))
    o = bpy.context.object
    o.name = "boden"
    o.is_shadow_catcher = True
    return o


def show(pattern, on):
    for o in bpy.data.objects:
        if o.name.startswith(pattern):
            o.hide_render = not on


# ------------------------------------------------------------------ the ride
# eye, target, lens for the wide and for the tall picture; the wide one leaves room for the elevation profile below
STOPS = [
    (((-6.7, -8.5, 2.8), (-4.3, -2.35, 1.08), 62), ((-6.1, -8.6, 3.0), (-4.3, -2.35, 1.16), 68)),
    (((-2.3, -8.4, 3.2), (-0.72, -2.3, 1.98), 60), ((-2.0, -9.0, 3.4), (-0.72, -2.3, 2.06), 68)),
    (((1.2, -8.3, 4.3), (3.0, -2.1, 3.0), 58), ((1.7, -8.6, 4.5), (3.0, -2.1, 3.12), 68)),
    (((0.9, -6.7, 6.0), (2.55, -0.75, 4.72), 60), ((1.1, -7.2, 6.1), (2.5, -0.75, 4.76), 70)),
    (((-2.7, -5.7, 7.05), (-1.02, 0.9, 6.2), 58), ((-2.3, -6.5, 7.1), (-1.02, 0.9, 6.26), 66)),
    (((-1.5, -4.5, 8.75), (1.12, 1.2, 9.0), 41), ((-1.6, -5.4, 8.6), (1.12, 1.2, 9.0), 62)),
    (((-6.6, -14.2, 8.9), (0.1, 0.4, 7.6), 44), ((-6.4, -15.6, 8.9), (0.2, 0.4, 6.9), 52)),
]
PER = 8
COUNT = PER * (len(STOPS) - 1) + 1


def catmull(P, u):
    i = min(int(u), len(P) - 2)
    f = u - i
    f = 0.55 * f + 0.45 * f * f * (3 - 2 * f)
    p = [np.array(P[max(0, min(len(P) - 1, j))], float) for j in (i - 1, i, i + 1, i + 2)]
    m1, m2 = (p[2] - p[0]) * 0.36, (p[3] - p[1]) * 0.36
    h = f * f * (3 - 2 * f)
    return (2 * f**3 - 3 * f**2 + 1) * p[1] + (f**3 - 2 * f**2 + f) * m1 + h * p[2] + (f**3 - f**2) * m2


def ride(st, i, size):
    k = 0 if size == "large" else 1
    u = i / PER
    eye = catmull([s[k][0] for s in STOPS], u)
    tgt = catmull([s[k][1] for s in STOPS], u)
    lens = catmull([(s[k][2],) for s in STOPS], u)[0]
    j = min(int(u), len(STOPS) - 2)
    st.light(ORDER[j], ORDER[j + 1], u - j)
    st.look(eye, tgt, lens, (-0.15, -0.05) if k == 0 else (0, 0))


# ------------------------------------------------------------------ stills
def mountain(winter=False):
    camps.build(winter)
    ground()


# name: (set, light, eye, target, lens, width, height, transparent, options); pack.py puts a sky behind most of them
STILLS = {
    # home
    "berg": ("berg", "morgen", (-8.6, -21.5, 6.6), (0.1, -0.3, 4.2), 52.5, 1500, 1440, True, dict(hide=("wolke",), shift=-0.04)),
    "gipfel": ("berg", "gluehen", (-3.1, -3.5, 7.75), (0.95, 1.2, 9.0), 46, 1440, 1160, True, dict(hide=("wolke",))),
    "wolke-a": ("wolke", "morgen", (0, -8, 0.6), (0, 0, 0.12), 80, 760, 420, True, dict(seed=3)),
    "wolke-b": ("wolke", "morgen", (0, -8, 0.6), (0, 0, 0.12), 80, 760, 420, True, dict(seed=5)),
    "rast": ("berg", "spaet", (1.25, -4.4, 5.05), (3.2, -0.6, 4.46), 58, 1320, 900, True, {}),
    # four places
    "ort-weg": ("weg", "morgen", (-3.4, -10.6, 5.4), (0.0, 0.0, 1.42), 60, 1100, 960, True, {}),
    "ort-wand": ("wand", "tag", (-3.4, -10.6, 4.6), (0.0, -0.1, 1.98), 62, 1000, 1080, True, {}),
    "ort-grat": ("grat", "tag", (-2.6, -10.8, 4.3), (0.05, 0.0, 1.5), 53, 1300, 860, True, {}),
    "ort-warte": ("warte", "abend", (-3.0, -10.4, 4.6), (-0.05, 0.0, 1.62), 66, 1000, 1000, True, {}),
    "nah-weg": ("weg", "tag", (-1.6, -5.2, 2.6), (0.45, -0.45, 1.5), 40, 1440, 1000, True, {}),
    "nah-wand": ("wand", "tag", (-2.9, -4.3, 1.9), (0.05, -0.4, 2.2), 45, 1440, 1000, True, dict(shift=0.045)),
    "nah-grat": ("grat", "spaet", (-2.7, -4.7, 3.1), (0.1, 0.0, 2.38), 46, 1440, 1000, True, {}),
    "nah-warte": ("warte", "nacht", (-2.9, -4.9, 2.7), (-0.2, 0.0, 2.05), 46, 1440, 1000, True, {}),
    # camps from another side
    "lager-1": ("berg", "morgen", (-6.75, -5.2, 2.05), (-4.45, -2.2, 0.98), 50, 1080, 760, True, {}),
    "lager-2": ("berg", "tag", (1.75, -5.7, 2.75), (-0.75, -2.25, 1.95), 52, 1080, 760, True, {}),
    "lager-3": ("berg", "tag", (5.6, -5.9, 4.5), (3.05, -2.05, 3.02), 48, 1080, 760, True, {}),
    "lager-4": ("berg", "tag", (3.9, -4.6, 5.6), (2.35, -0.7, 4.62), 50, 1080, 760, True, {}),
    "lager-5": ("berg", "spaet", (-3.3, -2.3, 6.75), (-0.75, 0.95, 6.18), 44, 1080, 760, True, {}),
    "lager-6": ("berg", "gluehen", (2.7, -2.9, 8.6), (1.18, 1.1, 8.98), 36, 1080, 760, True, {}),
    # further pages
    "flanke": ("berg", "tag", (9.6, -19.5, 7.4), (-0.1, -0.2, 4.15), 45, 1560, 1340, True, dict(shift=-0.044)),
    "karte": ("winter", "winter", (-3.5, -19.0, 14.6), (0.05, -0.15, 3.15), 52.5, 1560, 1560, True, dict(shift=0.028)),
    "ziege": ("berg", "tag", (-1.55, -0.9, 9.35), (0.72, 1.28, 9.3), 58, 900, 1080, True, dict(hide=("wolke", "lager6"))),
    "schilder": ("berg", "morgen", (-4.35, -5.3, 1.45), (-3.62, -2.92, 1.25), 66, 1000, 1080, True, {}),
    "magazin": ("berg", "spaet", (0.35, -6.6, 0.55), (0.95, -3.6, 0.2), 52, 1300, 860, True, {}),
    "zelt": ("berg", "nacht", (-5.9, -4.9, 1.5), (-4.75, -2.25, 0.98), 52, 1300, 900, True, {}),
    "seil": ("berg", "tag", (-2.6, -4.6, 3.3), (-0.6, -2.1, 1.98), 50, 1300, 900, True, {}),
    "bruecke": ("berg", "gluehen", (0.7, -2.6, 6.9), (-1.35, 0.95, 6.15), 46, 1300, 900, True, {}),
    "tisch": ("berg", "morgen", (-4.1, -4.3, 2.4), (-4.36, -2.2, 0.98), 62, 1200, 900, True, {}),
    "fernrohr": ("warte", "abend", (-1.5, -3.0, 2.5), (0.42, 0.1, 2.35), 52, 1200, 1000, True, {}),
    "huette": ("berg", "abend", (2.0, -4.4, 5.2), (3.45, -0.4, 4.62), 56, 1200, 900, True, {}),
}


def main():
    out, what = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    samples = int(os.environ.get("SAMPLES", 0))
    zoom = float(os.environ.get("ZOOM", 1))
    if what == "ride":
        size = sys.argv[3]
        a, b, step = (list(map(int, sys.argv[4:7])) + [0, COUNT - 1, 1])[: 3] if len(sys.argv) > 6 else (0, COUNT - 1, 1)
        w, h = (1280, 800) if size == "large" else (660, 780)
        todo = [i for i in range(a, b + 1, step) if not os.path.exists(f"{out}/{i:03d}.png")]
        if not todo:
            return
        reset()
        mountain()
        s = cycles(int(w * zoom), int(h * zoom), samples or 10, 0.08)
        st = Stage(s)
        for i in todo:
            path = f"{out}/{i:03d}.png"
            if os.path.exists(path):
                continue
            t0 = time.time()
            ride(st, i, size)
            s.render.filepath = path
            bpy.ops.render.render(write_still=True)
            print("frame", i, round(time.time() - t0, 1), flush=True)
        return

    names = sys.argv[3:] or list(STILLS)
    now = None
    marks = {}
    for n in sorted(names, key=lambda n: STILLS[n][0]):
        path = f"{out}/{n}.png"
        if os.path.exists(path):
            continue
        t0 = time.time()
        where, light, eye, tgt, lens, w, h, clear, opt = STILLS[n]
        key = where if where != "wolke" else n
        if key != now:
            reset()
            if where == "berg":
                mountain()
            elif where == "winter":
                mountain(True)
            elif where == "wolke":
                place(camps.cloud(opt["seed"]), "wolke", None)
            else:
                worlds.WORLDS[where]()
            now = key
            s = cycles(w, h, 32, 0.04)
            st = Stage(s)
        s.render.resolution_x, s.render.resolution_y = int(w * zoom), int(h * zoom)
        s.cycles.samples = samples or 20
        s.render.film_transparent = clear
        s.render.image_settings.color_mode = "RGBA" if clear else "RGB"
        for o in bpy.data.objects:
            o.hide_render = False
        for p in opt.get("hide", ()):
            show(p, False)
        st.light(light)
        st.look(eye, tgt, lens, (0, opt.get("shift", 0)))
        s.render.filepath = path
        bpy.ops.render.render(write_still=True)
        print("still", n, round(time.time() - t0, 1), flush=True)


if __name__ == "__main__":
    main()
