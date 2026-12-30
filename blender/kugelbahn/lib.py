"""Modelling kit, materials, studio and picture output of the marble run.

Units: one marble has a diameter of 1. The wall is the plane y = 0, everything stands in front of it (y < 0), z is up.
The camera is orthographic and looks down by PITCH degrees, so every picture has the same scale and all parts of the
run fit together. The wall itself is a shadow catcher: the picture keeps its shadows, the colour comes from the page.
"""
import math
import os

import bpy
import bmesh
import numpy as np
from mathutils import Matrix, Vector

PITCH = math.radians(20)
SINP, COSP = math.sin(PITCH), math.cos(PITCH)
RB = 0.5  # radius of a marble
GAIN = .777  # a plate parallel to the wall shows its own colour (measured)
SUN = Vector((0.62, 0.74, -0.80)).normalized()  # direction the key light travels

PINK, TOMATO, WINE, ROSE, WHITE = "#ed62b9", "#ff4a26", "#3a0726", "#ffe3f2", "#fff6fb"
MAGENTA, AMBER, BERRY = "#e10686", "#f59401", "#a3125f"


def lin(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]


def srgb(a):
    a = np.clip(a, 0, 1)
    return np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055)


def R(axis, deg):
    return Matrix.Rotation(math.radians(deg), 4, axis)


T = Matrix.Translation


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()
    MESHES.clear()


# ------------------------------------------------------------------ materials
MATS, MESHES = {}, {}


def _mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    MATS[name] = m
    return m, nt, b


def lacquer(col, rough=.22, coat=.5, name=None, bump=0):
    """sprayed colour with a clear coat"""
    key = name or f"lack{col}{rough}{coat}"
    if key in MATS:
        return MATS[key]
    m, nt, b = _mat(key)
    b.inputs["Base Color"].default_value = (*lin(col), 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = .06
    b.inputs["Specular IOR Level"].default_value = .45
    return m


def satin(col, rough=.5):
    return lacquer(col, rough, 0)


def metal(col="#e9e6ea", rough=.08):
    key = f"metal{col}{rough}"
    if key in MATS:
        return MATS[key]
    m, nt, b = _mat(key)
    b.inputs["Base Color"].default_value = (*lin(col), 1)
    b.inputs["Metallic"].default_value = 1
    b.inputs["Roughness"].default_value = rough
    return m


def vcolor(rough=.2, coat=.6):
    """lacquer whose colour comes from the vertices (gradients along a track)"""
    key = f"vcol{rough}"
    if key in MATS:
        return MATS[key]
    m, nt, b = _mat(key)
    c = nt.nodes.new("ShaderNodeVertexColor")
    c.layer_name = "col"
    nt.links.new(c.outputs[0], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = .05
    return m


def wood(light="#e3b184", dark="#b97a4a", scale=1.0):
    """beech: long grain along u of the uv map, fine pores, matt oil"""
    key = f"wood{light}{dark}{scale}"
    if key in MATS:
        return MATS[key]
    m, nt, b = _mat(key)
    N, L = nt.nodes, nt.links
    uv = N.new("ShaderNodeUVMap")
    uv.uv_map = "uv"
    mp = N.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (.32 * scale, 3.4 * scale, 1)
    info = N.new("ShaderNodeObjectInfo")
    off = N.new("ShaderNodeVectorMath")
    off.operation = "ADD"
    mul = N.new("ShaderNodeMath")
    mul.operation = "MULTIPLY"
    mul.inputs[1].default_value = 37
    L.new(info.outputs["Random"], mul.inputs[0])
    L.new(uv.outputs[0], off.inputs[0])
    L.new(mul.outputs[0], off.inputs[1])
    L.new(off.outputs[0], mp.inputs[0])
    n1 = N.new("ShaderNodeTexNoise")
    n1.inputs["Scale"].default_value = 1.6
    n1.inputs["Detail"].default_value = 5
    n1.inputs["Distortion"].default_value = .8
    L.new(mp.outputs[0], n1.inputs["Vector"])
    wav = N.new("ShaderNodeTexWave")
    wav.bands_direction = "Y"
    wav.inputs["Scale"].default_value = .9
    wav.inputs["Distortion"].default_value = 5
    wav.inputs["Detail"].default_value = 3
    L.new(mp.outputs[0], wav.inputs["Vector"])
    por = N.new("ShaderNodeTexNoise")
    mp2 = N.new("ShaderNodeMapping")
    mp2.inputs["Scale"].default_value = (2.2 * scale, 46 * scale, 1)
    L.new(off.outputs[0], mp2.inputs[0])
    L.new(mp2.outputs[0], por.inputs["Vector"])
    por.inputs["Scale"].default_value = 2
    mix = N.new("ShaderNodeMath")
    mix.operation = "MULTIPLY_ADD"
    L.new(wav.outputs["Fac"], mix.inputs[0])
    mix.inputs[1].default_value = .42
    L.new(n1.outputs["Fac"], mix.inputs[2])
    ramp = N.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = .34
    ramp.color_ramp.elements[0].color = (*lin(dark), 1)
    ramp.color_ramp.elements[1].position = .92
    ramp.color_ramp.elements[1].color = (*lin(light), 1)
    L.new(mix.outputs[0], ramp.inputs[0])
    dk = N.new("ShaderNodeMix")
    dk.data_type = "RGBA"
    dk.blend_type = "MULTIPLY"
    pr = N.new("ShaderNodeMapRange")
    pr.inputs[1].default_value, pr.inputs[2].default_value = .58, .72
    pr.inputs[3].default_value, pr.inputs[4].default_value = 0, .5
    L.new(por.outputs["Fac"], pr.inputs[0])
    L.new(pr.outputs[0], dk.inputs["Factor"])
    L.new(ramp.outputs[0], dk.inputs["A"])
    dk.inputs["B"].default_value = (.55, .36, .25, 1)
    L.new(dk.outputs["Result"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = .42
    b.inputs["Specular IOR Level"].default_value = .35
    bump = N.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = .12
    bump.inputs["Distance"].default_value = .02
    L.new(por.outputs["Fac"], bump.inputs["Height"])
    L.new(bump.outputs[0], b.inputs["Normal"])
    return m


def acrylic(col, density=.55, rough=.03):
    """thin coloured acrylic sheet: tinted see-through plus a clear reflection; no refraction, so it stays clean"""
    key = f"acryl{col}{density}"
    if key in MATS:
        return MATS[key]
    m, nt, b = _mat(key)
    N, L = nt.nodes, nt.links
    out = N["Material Output"]
    tr = N.new("ShaderNodeBsdfTransparent")
    c = lin(col)
    tr.inputs[0].default_value = (*[1 - density * (1 - x) for x in c], 1)
    df = N.new("ShaderNodeBsdfDiffuse")
    df.inputs[0].default_value = (*c, 1)
    tl = N.new("ShaderNodeBsdfTranslucent")
    tl.inputs[0].default_value = (*c, 1)
    ad = N.new("ShaderNodeMixShader")
    ad.inputs[0].default_value = .5
    L.new(df.outputs[0], ad.inputs[1])
    L.new(tl.outputs[0], ad.inputs[2])
    body = N.new("ShaderNodeMixShader")
    body.inputs[0].default_value = density * .42
    L.new(tr.outputs[0], body.inputs[1])
    L.new(ad.outputs[0], body.inputs[2])
    gl = N.new("ShaderNodeBsdfGlossy")
    gl.inputs["Roughness"].default_value = rough
    fr = N.new("ShaderNodeLayerWeight")
    fr.inputs[0].default_value = .22
    mx = N.new("ShaderNodeMixShader")
    cl = N.new("ShaderNodeMath")
    cl.operation = "MULTIPLY_ADD"
    L.new(fr.outputs["Fresnel"], cl.inputs[0])
    cl.inputs[1].default_value = .75
    cl.inputs[2].default_value = .035
    L.new(cl.outputs[0], mx.inputs[0])
    L.new(body.outputs[0], mx.inputs[1])
    L.new(gl.outputs[0], mx.inputs[2])
    L.new(mx.outputs[0], out.inputs[0])
    N.remove(b)
    return m


def glow(col, strength=6, base=None):
    key = f"glow{col}{strength}"
    if key in MATS:
        return MATS[key]
    m, nt, b = _mat(key)
    b.inputs["Base Color"].default_value = (*lin(base or col), 1)
    b.inputs["Emission Color"].default_value = (*lin(col), 1)
    b.inputs["Emission Strength"].default_value = strength
    b.inputs["Roughness"].default_value = .3
    return m


# ------------------------------------------------------------------ meshes
def link(me, name, mat, m=None, coll=None):
    o = bpy.data.objects.new(name, me)
    if mat is not None:
        if not me.materials:
            me.materials.append(mat)
        o.material_slots[0].link = "OBJECT"  # shared meshes, own colours
        o.material_slots[0].material = mat
    if m is not None:
        o.matrix_world = m
    bpy.context.scene.collection.objects.link(o)
    if coll is not None:
        coll.append(o)
    return o


def mesh(verts, faces, uvs=None, cols=None, smooth=40, bevel=0, seg=3, name="m"):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    if uvs is not None:
        lay = me.uv_layers.new(name="uv")
        flat = [c for f in uvs for uv in f for c in uv]
        lay.data.foreach_set("uv", flat)
    if cols is not None:
        at = me.color_attributes.new("col", "FLOAT_COLOR", "POINT")
        at.data.foreach_set("color", [x for c in cols for x in (*c, 1)])
    me.update()
    if bevel:
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        ed = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(28)]
        bmesh.ops.bevel(bm, geom=ed, offset=bevel, segments=seg, profile=.5, affect="EDGES", clamp_overlap=True)
        bm.to_mesh(me)
        bm.free()
    if smooth:
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        me.set_sharp_from_angle(angle=math.radians(smooth))
    return me


def fix(me):
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    return me


def box(sx, sy, sz, bevel=.04, seg=3, uvdir=0):
    """centred box; the wood grain runs along axis `uvdir`"""
    key = ("box", sx, sy, sz, bevel, uvdir)
    if key in MESHES:
        return MESHES[key]
    x, y, z = sx / 2, sy / 2, sz / 2
    v = [(i * x, j * y, k * z) for k in (-1, 1) for j in (-1, 1) for i in (-1, 1)]
    f = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]]
    me = mesh(v, f, None, None, 40, bevel, seg)
    boxuv(me, uvdir)
    MESHES[key] = me
    return me


def boxuv(me, uvdir=0):
    lay = me.uv_layers.get("uv") or me.uv_layers.new(name="uv")
    for p in me.polygons:
        n = p.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        o = [i for i in range(3) if i != ax]
        if uvdir in o:
            u, w = uvdir, o[0] if o[1] == uvdir else o[1]
        else:
            u, w = o
        for li in p.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co
            lay.data[li].uv = (c[u] * (1 if uvdir in o else .15) + .31 * ax, c[w] + .17 * ax)


def lathe(prof, seg=48, smooth=35, a0=0, a1=360):
    """surface of revolution around z; prof = [(r, z)] from bottom to top"""
    full = abs(a1 - a0 - 360) < 1e-6
    n = seg if full else seg + 1
    v, f, idx = [], [], []
    for r, z in prof:
        row = []
        if r < 1e-6:
            v.append((0, 0, z))
            row = [len(v) - 1] * n
        else:
            for j in range(n):
                a = math.radians(a0 + (a1 - a0) * j / seg)
                v.append((r * math.cos(a), r * math.sin(a), z))
                row.append(len(v) - 1)
        idx.append(row)
    for a, b in zip(idx, idx[1:]):
        for j in range(seg):
            k = (j + 1) % n
            q = []
            for i in (a[j], a[k], b[k], b[j]):
                if i not in q:
                    q.append(i)
            if len(q) > 2:
                f.append(q)
    return fix(mesh(v, f, None, None, smooth))


def rounded(prof, rad=.05, seg=4):
    """rounds the corners of a polyline [(r, z)] or [(r, z, radius)]"""
    P = [(Vector((p[0], p[1])), p[2] if len(p) > 2 else rad) for p in prof]
    out = [P[0][0]]
    for (a, _), (b, r), (c, _) in zip(P, P[1:], P[2:]):
        u, w = a - b, c - b
        lu, lw = u.length, w.length
        if r <= 0 or lu < 1e-6 or lw < 1e-6:
            out.append(b)
            continue
        u, w = u / lu, w / lw
        ang = math.acos(max(-1, min(1, u.dot(w))))
        if math.pi - ang < .02:
            out.append(b)
            continue
        t = min(r / math.tan(ang / 2), lu * .49, lw * .49)
        p0, p1 = b + u * t, b + w * t
        for i in range(seg + 1):
            s = i / seg
            out.append(p0 * (1 - s) ** 2 + b * 2 * s * (1 - s) + p1 * s ** 2)
    out.append(P[-1][0])
    return [tuple(p) for p in out]


def cyl(r, h, bev=.03, seg=32):
    key = ("cyl", r, h, bev, seg)
    if key not in MESHES:
        MESHES[key] = lathe(rounded([(0, 0, 0), (r, 0), (r, h), (0, h, 0)], bev), seg)
    return MESHES[key]


def sphere(r=RB, seg=64):
    key = ("sph", r, seg)
    if key not in MESHES:
        MESHES[key] = lathe([(r * math.sin(math.pi * i / (seg // 2)), -r * math.cos(math.pi * i / (seg // 2))) for i in range(seg // 2 + 1)], seg, 180)
    return MESHES[key]


def frames(P, up=None, closed=False):
    """tangent, side and up at every point; `up` is a vector, a function(i) or None (stable transport)"""
    n = len(P)
    P = [Vector(p) for p in P]
    out, last = [], None
    for i in range(n):
        a = P[(i - 1) % n if closed else max(i - 1, 0)]
        b = P[(i + 1) % n if closed else min(i + 1, n - 1)]
        t = (b - a).normalized()
        u = up(i) if callable(up) else up
        if u is None:
            u = last or t.orthogonal()
        u = Vector(u)
        u = (u - t * u.dot(t))
        u = u.normalized() if u.length > 1e-6 else (last or t.orthogonal().normalized())
        s = t.cross(u).normalized()
        out.append((P[i], t, s, u))
        last = u
    return out


def sweep(P, prof, up=(0, 0, 1), closed=False, caps=True, smooth=40, cols=None, scale=None, uscale=1.0):
    """sweeps a closed profile [(side, up)] along P"""
    fr = frames(P, up, closed)
    k = len(prof)
    v, f, uv, vc = [], [], [], []
    per = [0]
    for a, b in zip(prof, prof[1:] + prof[:1]):
        per.append(per[-1] + math.dist(a, b))
    L = 0
    Ls = []
    for i, (p, t, s, u) in enumerate(fr):
        if i:
            L += (p - fr[i - 1][0]).length
        Ls.append(L * uscale)
        q = scale(i) if scale else 1
        for a, b in prof:
            v.append(p + s * a * q + u * b * q)
            if cols:
                vc.append(cols(i))
    n = len(fr)
    for i in range(n if closed else n - 1):
        j = (i + 1) % n
        for a in range(k):
            b = (a + 1) % k
            f.append([i * k + a, i * k + b, j * k + b, j * k + a])
            uv.append([(Ls[i], per[a]), (Ls[i], per[a + 1]), (Ls[j] if j else L, per[a + 1]), (Ls[j] if j else L, per[a])])
    if caps and not closed:
        f.append(list(range(k))[::-1])
        uv.append([(b, a) for a, b in prof][::-1])
        f.append([(n - 1) * k + a for a in range(k)])
        uv.append([(b, a) for a, b in prof])
    return fix(mesh(v, f, uv, vc or None, smooth))


def circle(r, n=12, cx=0, cy=0):
    return [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def tube(P, r, n=14, up=None, closed=False, **kw):
    return sweep(P, circle(r, n), up, closed, smooth=60, **kw)


def gutter_profile(ri=.63, th=.1, half=0, lip=.16, n=16, rise=0.0):
    """open half pipe around the marble; half = -1 / +1 only the side s < 0 / s > 0, 0 = whole. Up is +."""
    a0, a1 = -math.pi, 0
    pts = [(ri * math.cos(a0 + (a1 - a0) * i / n), ri * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
    ro = ri + th
    outer = [(ro * math.cos(a0 + (a1 - a0) * i / n), ro * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
    top = rise
    ring = lambda s: [(s * (ri + th / 2 + th / 2 * math.cos(q)), top + th / 2 * math.sin(q)) for q in (0, math.pi / 4, math.pi / 2, 3 * math.pi / 4, math.pi)]
    if half == 0:
        # inner left->right, right lip, outer right->left, left lip
        return pts + ring(1)[::-1][1:-1] + outer[::-1] + [(-a, b) for a, b in ring(1)[1:-1]]
    if half < 0:
        m = n // 2
        return pts[:m + 1] + outer[:m + 1][::-1] + [(-a, b) for a, b in ring(1)[1:-1]]
    m = n // 2
    return pts[m:] + ring(1)[::-1][1:-1] + outer[m:][::-1]


def extrude(outline, depth, bevel=.04, seg=3, holes=(), uvdir=0):
    """flat shape [(x, z)] with thickness in y, centred on y = 0"""
    cu = bpy.data.curves.new("shape", "CURVE")
    cu.dimensions = "2D"
    cu.fill_mode = "BOTH"
    for pts in (outline, *holes):
        sp = cu.splines.new("POLY")
        sp.points.add(len(pts) - 1)
        for q, (x, z) in zip(sp.points, pts):
            q.co = (x, z, 0, 1)
        sp.use_cyclic_u = True
    cu.extrude = max(.001, depth / 2 - bevel)
    cu.bevel_depth = bevel
    cu.bevel_resolution = seg - 1
    cu.offset = -bevel
    o = bpy.data.objects.new("shape", cu)
    bpy.context.scene.collection.objects.link(o)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    bpy.data.objects.remove(o)
    me.transform(R("X", 90))
    me.materials.clear()
    boxuv(me, uvdir)
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.set_sharp_from_angle(angle=math.radians(35))
    return me


def arc(cx, cz, r, a0, a1, n=24):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cz + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def spline(pts, step=.12):
    """Catmull-Rom through 3D points, resampled to an even spacing"""
    P = [Vector(p) for p in pts]
    P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    out = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        # centripetal parametrisation: no overshoot between uneven points
        t0 = 0
        t1 = t0 + max(1e-4, (b - a).length ** .5)
        t2 = t1 + max(1e-4, (c - b).length ** .5)
        t3 = t2 + max(1e-4, (d - c).length ** .5)
        n = max(2, int((c - b).length / step * 3))
        for k in range(n):
            t = t1 + (t2 - t1) * k / n
            A1 = a * ((t1 - t) / (t1 - t0)) + b * ((t - t0) / (t1 - t0))
            A2 = b * ((t2 - t) / (t2 - t1)) + c * ((t - t1) / (t2 - t1))
            A3 = c * ((t3 - t) / (t3 - t2)) + d * ((t - t2) / (t3 - t2))
            B1 = A1 * ((t2 - t) / (t2 - t0)) + A2 * ((t - t0) / (t2 - t0))
            B2 = A2 * ((t3 - t) / (t3 - t1)) + A3 * ((t - t1) / (t3 - t1))
            out.append(B1 * ((t2 - t) / (t2 - t1)) + B2 * ((t - t1) / (t2 - t1)))
    out.append(P[-2])
    return resample(out, step)


def resample(P, step=.12):
    P = [Vector(p) for p in P]
    L = [0]
    for a, b in zip(P, P[1:]):
        L.append(L[-1] + (b - a).length)
    n = max(2, round(L[-1] / step))
    out, j = [], 0
    for i in range(n + 1):
        s = L[-1] * i / n
        while j < len(P) - 2 and L[j + 1] < s:
            j += 1
        d = max(1e-9, L[j + 1] - L[j])
        out.append(P[j].lerp(P[j + 1], (s - L[j]) / d))
    return out


def fillet3(pts, rad, step=.12):
    """3D polyline with round corners; rad is one radius or a list per inner corner"""
    P = [Vector(p) for p in pts]
    out = [P[0]]
    for i in range(1, len(P) - 1):
        a, b, c = P[i - 1], P[i], P[i + 1]
        r = rad[i - 1] if isinstance(rad, (list, tuple)) else rad
        u, w = (a - b), (c - b)
        lu, lw = u.length, w.length
        u.normalize()
        w.normalize()
        ang = u.angle(w)
        if math.pi - ang < .01 or r <= 0:
            out.append(b)
            continue
        t = min(r / math.tan(ang / 2), lu * .499, lw * .499)
        rr = t * math.tan(ang / 2)
        cen = b + (u + w).normalized() * (rr / math.sin(ang / 2))
        p0, p1 = b + u * t - cen, b + w * t - cen
        turn = math.pi - ang
        n = max(3, int(rr * turn / step * 2))
        for k in range(n + 1):
            f = k / n
            out.append(cen + (p0 * math.sin((1 - f) * turn) + p1 * math.sin(f * turn)) / math.sin(turn))
    out.append(P[-1])
    return resample(out, step)


# ------------------------------------------------------------------ fittings
def screw(m, r=.09, mat=None, coll=None):
    """button head screw with a hexagon socket, head towards local +z"""
    key = ("screw", r)
    if key not in MESHES:
        MESHES[key] = lathe(rounded([(r * .42, .012, 0), (r * .42, r * .5, .01), (r * .72, r * .52), (r, r * .18), (r, 0, 0)], r * .16), 20)
        MESHES[("hex", r)] = lathe([(0, .012), (r * .43, .012)], 6)
    a = link(MESHES[key], "screw", mat or metal(rough=.16), m, coll)
    b = link(MESHES[("hex", r)], "socket", satin("#241019", .6), m, coll)
    return a, b


def post(x, z, y, r=.13, mat=None, foot=None, coll=None, foot_r=.36, screws=3):
    """round bar from the wall to y (< 0), with a screwed flange"""
    mat = mat or metal(rough=.12)
    foot = foot or mat
    out = []
    out.append(link(cyl(r, -y, .02), "bar", mat, T((x, 0, z)) @ R("X", 90), coll))
    out.append(link(cyl(foot_r, .12, .035, 40), "flange", foot, T((x, 0, z)) @ R("X", 90), coll))
    out.append(link(cyl(r * 1.65, .3, .05), "collar", foot, T((x, 0, z)) @ R("X", 90), coll))
    for i in range(screws):
        a = math.radians(90 + 360 * i / screws)
        out += screw(T((x + math.cos(a) * foot_r * .68, -.12, z + math.sin(a) * foot_r * .68)) @ R("X", 90), .055, None, coll)
    return out


def marble(p, mat, coll=None, r=RB):
    return link(sphere(r), "marble", mat, T(p) @ R("X", 37) @ R("Z", 21), coll)


# ------------------------------------------------------------------ studio
def studio(wall=PINK, sky=1.0, key=1.0, zones=None, dark=False):
    """zones: [(z_top, z_bottom, colour)] of the wall; one colour otherwise"""
    s = bpy.context.scene
    w = bpy.data.worlds.new("w")
    s.world = w
    w.use_nodes = True
    nt = w.node_tree
    img = bpy.data.images.new("sky", 1024, 512, float_buffer=True)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(sky_map().astype(np.float32).ravel())
    e = nt.nodes.new("ShaderNodeTexEnvironment")
    e.image = img
    # mirrors see a studio with more contrast than the one that lights the matt surfaces
    img2 = bpy.data.images.new("mirror", 1024, 512, float_buffer=True)
    img2.colorspace_settings.name = "Non-Color"
    img2.pixels.foreach_set(mirror_map().astype(np.float32).ravel())
    e2 = nt.nodes.new("ShaderNodeTexEnvironment")
    e2.image = img2
    lp = nt.nodes.new("ShaderNodeLightPath")
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    nt.links.new(lp.outputs["Is Glossy Ray"], mix.inputs["Factor"])
    nt.links.new(e.outputs[0], mix.inputs["A"])
    nt.links.new(e2.outputs[0], mix.inputs["B"])
    nt.links.new(mix.outputs["Result"], nt.nodes["Background"].inputs[0])
    nt.nodes["Background"].inputs[1].default_value = sky
    l = bpy.data.lights.new("key", "SUN")
    l.energy = 3.0 * key
    l.angle = math.radians(5.5)
    l.color = (1, .965, .93)
    o = bpy.data.objects.new("key", l)
    o.rotation_euler = SUN.to_track_quat("-Z", "Y").to_euler()
    s.collection.objects.link(o)
    for top, bottom, col in zones or [(400, -400, wall)]:
        m = bpy.data.materials.new("wall")
        m.use_nodes = True
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = (*lin(col), 1)
        b.inputs["Roughness"].default_value = .8
        b.inputs["Specular IOR Level"].default_value = .15
        me = bpy.data.meshes.new("wall")
        me.from_pydata([(-400, 0, bottom), (400, 0, bottom), (400, 0, top), (-400, 0, top)], [], [[0, 1, 2, 3]])
        p = link(me, "wall", m)
        p.is_shadow_catcher = True
        p["wall"] = 1
    return o


def sky_map(W=1024, H=512):
    """studio as an environment picture: soft room light, a large window left, a strip right, a bar above"""
    # Blender reads u = .75 - lon / 360, with lon = 0 towards the camera (-y) and lon > 0 to the right
    lon = (.75 - (np.arange(W) + .5) / W) * 2 * np.pi
    lon = (lon + np.pi) % (2 * np.pi) - np.pi
    lat = (np.arange(H) + .5) / H * np.pi - np.pi / 2
    lo, la = np.meshgrid(lon, lat)
    d = np.stack([np.cos(la) * np.sin(lo), -np.cos(la) * np.cos(lo), np.sin(la)], -1)
    base = .50 + .34 * np.clip(d[..., 2], -1, 1) + .10 * np.clip(-d[..., 1], 0, 1)
    out = np.repeat(base[..., None], 3, -1) * np.array([1.0, .975, .985])

    def soft(lon0, lat0, wl, hl, power, tint=(1, 1, 1), edge=2.5):
        x = np.abs((np.degrees(lo) - lon0 + 180) % 360 - 180) - wl / 2
        y = np.abs(np.degrees(la) - lat0) - hl / 2
        q = np.clip(.5 - x / edge, 0, 1) * np.clip(.5 - y / edge, 0, 1)
        return q[..., None] * power * np.array(tint)

    out += soft(-58, 34, 46, 40, 5.2, (1, .98, .95))
    out += soft(66, 8, 12, 74, 3.4, (1, .95, .98))
    out += soft(8, 74, 90, 14, 3.0)
    img = np.ones((H, W, 4))
    img[..., :3] = out
    return img


def mirror_map(W=1024, H=512):
    """what polished parts see: dim room, big softbox with falloff on the left, thin strip on the right, bright ceiling"""
    lon = (.75 - (np.arange(W) + .5) / W) * 2 * np.pi
    lon = (lon + np.pi) % (2 * np.pi) - np.pi
    lat = (np.arange(H) + .5) / H * np.pi - np.pi / 2
    lo, la = np.meshgrid(np.degrees(lon), np.degrees(lat))
    up = np.sin(np.radians(la))
    front = np.clip(np.cos(np.radians(la)) * np.cos(np.radians(lo)), 0, 1)
    base = .34 + .62 * np.clip(up, 0, 1) ** 1.3 + .10 * np.clip(up, -1, 0) - .16 * front ** 3
    out = np.repeat(base[..., None], 3, -1) * np.array([1.0, .95, .985])

    def box(lon0, lat0, wl, hl, power, tint, edge, fall=.45):
        dx = np.abs((lo - lon0 + 180) % 360 - 180) / (wl / 2)
        dy = np.abs(la - lat0) / (hl / 2)
        q = np.clip((1 - dx) * wl / 2 / edge + .5, 0, 1) * np.clip((1 - dy) * hl / 2 / edge + .5, 0, 1)
        q = q * q * (3 - 2 * q) * (1 - fall * np.clip(dx * dx + dy * dy, 0, 2) / 2)
        return q[..., None] * power * np.array(tint)

    out += box(-52, 36, 54, 44, 5.4, (1, .985, .96), 5)
    out += box(74, 4, 14, 100, 2.6, (1, .95, .98), 5, .2)
    out += box(20, 80, 120, 16, 2.2, (1, 1, 1), 6, .2)
    out += box(12, -34, 110, 10, .5, (1, .93, .97), 7, .2)
    img = np.ones((H, W, 4))
    img[..., :3] = out
    return img


def camera(x0, x1, v0, v1):
    """orthographic camera showing screen x from x0 to x1 and screen height from v0 (bottom) to v1 (top)"""
    c = bpy.data.cameras.get("cam") or bpy.data.cameras.new("cam")
    c.type = "ORTHO"
    c.ortho_scale = max(x1 - x0, v1 - v0)
    c.sensor_fit = "AUTO"
    c.clip_start, c.clip_end = 1, 400
    o = bpy.data.objects.get("cam") or bpy.data.objects.new("cam", c)
    if not o.users_collection:
        bpy.context.scene.collection.objects.link(o)
    cx, cv = (x0 + x1) / 2, (v0 + v1) / 2
    # screen height v = y * sin(pitch) + z * cos(pitch); start at a point of the wall and step back
    p = Vector((cx, 0, cv / COSP)) - Vector((0, COSP, -SINP)) * 100
    o.location = p
    o.rotation_euler = Vector((0, COSP, -SINP)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = o
    return o


def screen(p):
    """world -> screen (x, height)"""
    return p[0], p[1] * SINP + p[2] * COSP


def cycles(samples=64, threads=0):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    c = s.cycles
    c.device = "CPU"
    c.samples = samples
    c.use_adaptive_sampling = True
    c.adaptive_threshold = .015
    c.use_denoising = False  # own denoising per pass below
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces = 7, 2, 4
    c.transparent_max_bounces, c.transmission_bounces = 24, 6
    c.caustics_reflective = c.caustics_refractive = False
    c.sample_clamp_indirect = 5
    c.seed = 7
    s.render.use_persistent_data = True
    s.render.film_transparent = True
    s.render.filter_size = 1.3
    s.view_settings.view_transform = "Standard"
    if threads:
        s.render.threads_mode = "FIXED"
        s.render.threads = threads
    vl = bpy.context.view_layer
    vl.cycles.use_pass_shadow_catcher = True
    s.cycles.use_denoising = True
    s.cycles.denoiser = "OPENIMAGEDENOISE"
    s.cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    s.cycles.denoising_prefilter = "ACCURATE"
    s.render.image_settings.media_type = "MULTI_LAYER_IMAGE" if hasattr(s.render.image_settings, "media_type") else "IMAGE"
    s.render.image_settings.file_format = "OPEN_EXR_MULTILAYER"
    s.render.image_settings.color_depth = "16"
    s.render.image_settings.exr_codec = "ZIP"


def shoot(path, w, h):
    s = bpy.context.scene
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)
    return read(path + ("" if path.endswith(".exr") else ".exr"))


def read(path):
    """all passes of a multi part EXR as {name: array}"""
    import OpenEXR
    out = {}
    for part in OpenEXR.File(path, separate_channels=False).parts:
        for k, v in part.channels.items():
            out[k.split(".", 1)[-1]] = np.array(v.pixels, dtype=np.float32)
    return out


# ------------------------------------------------------------------ picture output
def tone(c):
    """keeps colours as they are up to 0.8 and rolls highlights off softly (after the Khronos neutral curve)"""
    c = np.maximum(c, 0)
    x = c.min(-1, keepdims=True)
    off = np.where(x < .08, x - 6.25 * x * x, .04)
    c = c - off * .5
    peak = c.max(-1, keepdims=True)
    start, desat = .76, .15
    d = 1 - start
    new = 1 - d * d / (peak + d - start)
    out = np.where(peak < start, c, c * new / np.maximum(peak, 1e-6))
    g = 1 - 1 / (desat * (peak - new) + 1)
    return np.where(peak < start, out, out * (1 - g) + new * g)


def wall_colour(h, zones=None, wall=PINK, v0=0, v1=1):
    """colour of the wall behind every row of the picture"""
    v = v1 - (np.arange(h) + .5) / h * (v1 - v0)
    out = np.zeros((h, 1, 3))
    for top, bottom, col in zones or [(1e9, -1e9, wall)]:
        out[(v <= top * COSP) & (v > bottom * COSP)] = lin(col)
    return out


def blur(a, r):
    """box blur, two passes of a running sum"""
    for ax in (0, 1):
        n = a.shape[ax]
        c = np.cumsum(np.concatenate([np.zeros_like(np.take(a, [0], ax)), a], ax), ax)
        i0 = np.clip(np.arange(n) - r, 0, n)
        i1 = np.clip(np.arange(n) + r + 1, 0, n)
        shape = [1] * a.ndim
        shape[ax] = n
        a = (np.take(c, i1, ax) - np.take(c, i0, ax)) / (i1 - i0).reshape(shape)
    return a


def guided(a, g, r=5, eps=2e-4):
    """smooths a along the clean picture g (guided filter)"""
    ma, mg = blur(a, r), blur(g, r)
    va = blur(g * g, r) - mg * mg
    k = (blur(a * g, r) - ma * mg) / (va + eps)
    b = ma - k * mg
    return blur(k, r) * g + blur(b, r)


def cover(C):
    """alpha without the grain of see-through parts; sharp edges of solid parts stay"""
    a = np.clip(C[..., 3].astype(np.float64), 0, 1)
    g = C[..., :3].astype(np.float64).mean(-1)
    soft = (a > .02) & (a < .97)
    share = blur(soft.astype(np.float64), 3)
    q = np.clip(guided(a, np.minimum(g, 1.2)), 0, 1)
    w = np.clip((share - .45) / .3, 0, 1)  # thin edge lines are no areas
    return a * (1 - w) + q * w


def layer(ch, wall, gain=GAIN, dead=.012, shade=(.94, 1.06, 1.0), fade=0):
    """passes -> RGBA in display colours. Over the flat wall colour of the page the picture looks exactly as rendered."""
    C = ch["Combined"]
    o = cover(C)[..., None]
    S = ch.get("Shadow Catcher")
    # Combined holds the objects only (premultiplied by their cover), the catcher pass is a factor for the wall
    obj = srgb(tone(C[..., :3] * gain / np.maximum(o, 1e-3)))
    W = srgb(np.broadcast_to(wall, C.shape[:2] + (3,)))
    if S is None:
        a = np.zeros_like(o)
        F = np.zeros_like(W)
    else:
        S = S[..., :3]
        d = S - 1
        S = 1 + np.sign(d) * np.maximum(0, np.abs(d) - dead) / (1 - dead)
        S = np.where(S < 1, np.maximum(S, 1e-4) ** np.array(shade), S)
        D = srgb(tone_wall(np.broadcast_to(wall, S.shape) * S))
        base = srgb(tone_wall(np.broadcast_to(wall, S.shape)))
        D = np.clip(D - base + W, 0, 1)
        a, F = unmix(D, W)
        if fade:  # shadows run out before the picture ends, so it has no visible edge on the page
            h, w = a.shape[:2]
            x, y = np.arange(w) + .5, np.arange(h) + .5
            q = np.minimum(np.minimum(x, w - x)[None, :], np.minimum(y, h - y)[:, None]) / fade
            q = np.clip(q, 0, 1)
            a = a * (q * q * (3 - 2 * q))[..., None]
    A = o + (1 - o) * a
    P = o * obj + (1 - o) * a * F
    rgb = np.where(A > 1e-4, P / np.maximum(A, 1e-4), 0)
    return np.concatenate([np.clip(rgb, 0, 1), np.clip(A, 0, 1)], -1)


def tone_wall(c):
    peak = c.max(-1, keepdims=True)
    start = .9
    d = 1 - start
    return np.where(peak < start, c, c * (1 - d * d / (peak + d - start)) / np.maximum(peak, 1e-6))


def unmix(D, W):
    """smallest cover a and colour F with D = (1 - a) W + a F"""
    down = (W - D) / np.maximum(W, 1e-3)
    up = (D - W) / np.maximum(1 - W, 1e-3)
    a = np.clip(np.maximum(down, up).max(-1, keepdims=True), 0, 1)
    F = np.where(a > 1e-3, (D - (1 - a) * W) / np.maximum(a, 1e-3), 0)
    return a, np.clip(F, 0, 1)


def over(rgba, bg):
    """picture on a flat colour (hex) for looking at it"""
    b = srgb(np.array(lin(bg)))
    return rgba[..., :3] * rgba[..., 3:] + b * (1 - rgba[..., 3:])


def save(rgba, path, quality=None, size=None, alpha_quality=100):
    from PIL import Image
    im = Image.fromarray((np.clip(rgba, 0, 1) * 255 + .5).astype("uint8"), "RGBA" if rgba.shape[-1] == 4 else "RGB")
    if size:
        # resample premultiplied so that clear pixels do not bleed into the edge
        a = np.asarray(im).astype(np.float32)
        if a.shape[-1] == 4:
            p = a.copy()
            p[..., :3] *= p[..., 3:] / 255
            pp = [Image.fromarray(p[..., i]).resize(size, Image.LANCZOS) for i in range(4)]
            q = np.stack([np.asarray(x) for x in pp], -1)
            q[..., :3] = np.where(q[..., 3:] > .5, q[..., :3] * 255 / np.maximum(q[..., 3:], .5), 0)
            im = Image.fromarray(np.clip(q + .5, 0, 255).astype("uint8"), "RGBA")
        else:
            im = im.resize(size, Image.LANCZOS)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if path.endswith(".webp"):
        im.save(path, quality=quality or 80, method=6, alpha_quality=alpha_quality, exact=False)
    else:
        im.save(path)
    return im
