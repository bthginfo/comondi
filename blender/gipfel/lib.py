"""Modelling kit for the Gipfel scene: mesh builder, materials, Cycles set-up.

Blender is Z-up. Props stand on the origin and look towards -Y.
"""
import math
import os

import bpy
import numpy as np
from mathutils import Matrix, Vector

T = Matrix.Translation


def R(axis, deg):
    return Matrix.Rotation(math.radians(deg), 4, axis)


def S(x, y=None, z=None):
    return Matrix.Diagonal((x, x if y is None else y, x if z is None else z, 1))


def lin(value):
    """hex colour -> linear rgb"""
    if not isinstance(value, str):
        return tuple(value)[:3]
    h = value.lstrip("#")
    c = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def mix(a, b, t):
    a, b = lin(a), lin(b)
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()
    MESHES.clear()


# ------------------------------------------------------------------ mesh builder
class Mesh:
    """Collects parts with one material slot each; vertex colours carry the paint."""

    def __init__(self):
        self.v, self.f, self.c, self.m, self.smooth = [], [], [], [], []
        self.n = 0
        self.col = (0.8, 0.8, 0.8)
        self.mat = "lack"
        self.soft = True
        self.at = Matrix.Identity(4)

    def paint(self, col, mat=None, soft=True):
        self.col = lin(col)
        if mat:
            self.mat = mat
        self.soft = soft
        return self

    def add(self, verts, faces, m=None, cols=None, soft=None):
        verts = np.asarray(verts, float).reshape(-1, 3)
        mm = np.array(self.at @ m if m is not None else self.at)
        verts = verts @ mm[:3, :3].T + mm[:3, 3]
        flip = np.linalg.det(mm[:3, :3]) < 0
        k = self.n
        self.v.append(verts)
        self.c.append(np.asarray(cols, float) if cols is not None else np.tile(self.col, (len(verts), 1)))
        soft = self.soft if soft is None else soft
        for f in faces:
            f = [int(i) + k for i in f]
            self.f.append(f[::-1] if flip else f)
            self.m.append(self.mat)
            self.smooth.append(soft)
        self.n += len(verts)
        return self

    # ---- parts
    def lathe(self, profile, segs=20, m=None, ex=1.0, ey=1.0, soft=None):
        """[(r, z)] from bottom to top, turned round Z"""
        vv, rows = [], []
        for r, z in profile:
            if r < 1e-6:
                rows.append([len(vv)] * segs)
                vv.append((0, 0, z))
            else:
                rows.append(list(range(len(vv), len(vv) + segs)))
                for j in range(segs):
                    a = 2 * math.pi * j / segs
                    vv.append((r * math.cos(a) * ex, r * math.sin(a) * ey, z))
        ff = []
        for a, b in zip(rows, rows[1:]):
            for j in range(segs):
                k = (j + 1) % segs
                q = [a[j], a[k], b[k], b[j]]
                q = [x for i, x in enumerate(q) if x not in q[:i]]
                if len(q) > 2:
                    ff.append(q)
        return self.add(vv, ff, m, soft=soft)

    def cyl(self, r, h, m=None, segs=16, bev=0.0, r2=None, soft=None):
        r2 = r if r2 is None else r2
        b = min(bev, r * 0.45, r2 * 0.45, h * 0.45)
        p = [(0, 0), (r - b, 0), (r, b), (r2, h - b), (r2 - b, h), (0, h)] if b > 0 else [(0, 0), (r, 0), (r2, h), (0, h)]
        if b <= 0:
            # hard edges: separate caps
            self.lathe([(r, 0), (r2, h)], segs, m, soft=soft)
            self.lathe([(0, 0), (r, 0)], segs, m, soft=False)
            return self.lathe([(r2, h), (0, h)], segs, m, soft=False)
        return self.lathe(p, segs, m, soft=soft)

    def ball(self, r, m=None, segs=18, rings=12, ex=1.0, ey=1.0, ez=1.0):
        p = [(max(0.0, r * math.sin(math.pi * i / rings)) if 0 < i < rings else 0.0, -r * math.cos(math.pi * i / rings) * ez) for i in range(rings + 1)]
        return self.lathe(p, segs, m, ex, ey, soft=True)

    def tube(self, pts, r, segs=8, caps=True, m=None, flat=1.0):
        P = [Vector(p) for p in pts]
        n = len(P)
        d0 = (P[1] - P[0]).normalized()
        nrm = Vector((0, 0, 1)) - d0 * d0.z
        nrm = nrm.normalized() if nrm.length > 0.05 else d0.orthogonal().normalized()
        vv, ff = [], []
        for i in range(n):
            d = (P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized()
            nrm = (nrm - d * nrm.dot(d)).normalized()
            b = d.cross(nrm)
            ri = r[i] if hasattr(r, "__len__") else r
            for j in range(segs):
                a = 2 * math.pi * j / segs
                vv.append(P[i] + nrm * math.cos(a) * ri * flat + b * math.sin(a) * ri)
            if i:
                for j in range(segs):
                    k = (j + 1) % segs
                    o0, o1 = (i - 1) * segs, i * segs
                    ff.append([o0 + j, o0 + k, o1 + k, o1 + j])
        if caps:
            ff.append(list(range(segs))[::-1])
            ff.append([(n - 1) * segs + j for j in range(segs)])
        return self.add(vv, ff, m)

    def limb(self, a, b, r0, r1=None, segs=12, m=None):
        """round rod between two points"""
        a, b = Vector(a), Vector(b)
        r1 = r0 if r1 is None else r1
        d = b - a
        length = d.length
        q = d.to_track_quat("Z", "Y").to_matrix().to_4x4()
        p = []
        for i in range(5):
            t = math.pi / 2 * i / 4
            p.append((r0 * math.sin(t), -r0 * math.cos(t)))
        for i in range(5):
            t = math.pi / 2 * i / 4
            p.append((r1 * math.cos(t), length + r1 * math.sin(t)))
        p[0] = (0, -r0)
        p[-1] = (0, length + r1)
        mm = T(a) @ q
        return self.lathe(p, segs, m @ mm if m is not None else mm, soft=True)

    def box(self, x, y, z, m=None, bev=0.0, base=True):
        """centred in x and y; stands on z=0 (base) or is centred in z too"""
        hx, hy, hz = x / 2, y / 2, z / 2
        b = min(bev, hx * 0.49, hy * 0.49, hz * 0.49)
        lift = hz if base else 0
        if b <= 0:
            vv = [(sx * hx, sy * hy, sz * hz + lift) for sz in (-1, 1) for sy in (-1, 1) for sx in (-1, 1)]
            ff = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]]
            return self.add(vv, ff, m, soft=False)
        vv, idx = [], {}
        H = (hx, hy, hz)
        for ax in range(3):
            for sx in (-1, 1):
                for sy in (-1, 1):
                    for sz in (-1, 1):
                        s = (sx, sy, sz)
                        idx[ax, s] = len(vv)
                        p = [s[i] * (H[i] - (0 if i == ax else b)) for i in range(3)]
                        vv.append((p[0], p[1], p[2] + lift))
        ff = []
        for ax in range(3):
            o1, o2 = (ax + 1) % 3, (ax + 2) % 3
            for sg in (-1, 1):
                q = []
                for c1, c2 in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    s = [0, 0, 0]
                    s[ax], s[o1], s[o2] = sg, c1, c2
                    q.append(idx[ax, tuple(s)])
                ff.append(q if sg > 0 else q[::-1])
            for c1 in (-1, 1):
                for c2 in (-1, 1):
                    s0, s1 = [0, 0, 0], [0, 0, 0]
                    s0[ax], s1[ax] = -1, 1
                    for s in (s0, s1):
                        s[o1], s[o2] = c1, c2
                    q = [idx[o1, tuple(s0)], idx[o1, tuple(s1)], idx[o2, tuple(s1)], idx[o2, tuple(s0)]]
                    ff.append(q if c1 * c2 < 0 else q[::-1])
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    s = (sx, sy, sz)
                    q = [idx[0, s], idx[1, s], idx[2, s]]
                    ff.append(q if sx * sy * sz > 0 else q[::-1])
        return self.add(vv, ff, m, soft=False)

    def beam(self, a, b, w, h=None, m=None, bev=0.0, up=(0, 0, 1)):
        """square timber between two points; h is measured along `up`"""
        a, b = Vector(a), Vector(b)
        d = (b - a)
        L = d.length
        d.normalize()
        up = Vector(up)
        side = d.cross(up)
        if side.length < 1e-3:
            side = d.orthogonal()
        side.normalize()
        upv = side.cross(d).normalized()
        mm = Matrix((side, d, upv)).transposed().to_4x4()
        mm.translation = (a + b) / 2
        return self.box(w, L, h or w, m @ mm if m is not None else mm, bev, base=False)

    def prism(self, outline, h, m=None, bev=0.0, soft_side=False):
        """closed outline [(x, y)] counter-clockwise, extruded along z from 0 to h, top edge chamfered"""
        P = np.asarray(outline, float)
        n = len(P)
        if bev:
            inner = inset(P, bev)
            rows = [np.c_[P, np.zeros(n)], np.c_[P, np.full(n, h - bev)], np.c_[inner, np.full(n, h)]]
        else:
            rows = [np.c_[P, np.zeros(n)], np.c_[P, np.full(n, h)]]
        vv = np.vstack(rows)
        side = []
        for r in range(len(rows) - 1):
            for i in range(n):
                k = (i + 1) % n
                side.append([r * n + i, r * n + k, (r + 1) * n + k, (r + 1) * n + i])
        self.add(vv, side, m, soft=soft_side)
        top = rows[-1]
        tri = tessellate([[tuple(p) for p in top]])
        self.add(top, tri, m, soft=False)
        self.add(rows[0], [t[::-1] for t in tri], m, soft=False)
        return self

    def sheet(self, grid, m=None, thick=0.0, soft=None):
        """grid[i][j] = point; optional thickness along -normal"""
        g = np.asarray(grid, float)
        a, b = g.shape[:2]
        v = g.reshape(-1, 3)
        f = [[i * b + j, i * b + j + 1, (i + 1) * b + j + 1, (i + 1) * b + j] for i in range(a - 1) for j in range(b - 1)]
        self.add(v, f, m, soft=soft)
        if thick:
            du = np.gradient(g, axis=0)
            dv = np.gradient(g, axis=1)
            n = np.cross(dv, du)
            n /= np.linalg.norm(n, axis=2, keepdims=True) + 1e-9
            w = (g - n * thick).reshape(-1, 3)
            self.add(w, [q[::-1] for q in f], m, soft=soft)
            rim = [i * b for i in range(a)] + [(a - 1) * b + j for j in range(1, b)] + [i * b + b - 1 for i in range(a - 2, -1, -1)] + [j for j in range(b - 2, 0, -1)]
            k = len(rim)
            self.add(np.vstack([v[rim], w[rim]]), [[i, (i + 1) % k, k + (i + 1) % k, k + i] for i in range(k)], m, soft=False)
        return self

    # ---- into Blender
    def data(self, name):
        me = bpy.data.meshes.new(name)
        v = np.vstack(self.v)
        me.from_pydata(v.tolist(), [], self.f)
        col = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
        c = np.vstack(self.c)
        col.data.foreach_set("color", np.c_[c, np.ones(len(c))].ravel())
        names = sorted(set(self.m))
        slot = {n: i for i, n in enumerate(names)}
        for n in names:
            me.materials.append(material(n))
        me.polygons.foreach_set("material_index", [slot[x] for x in self.m])
        me.polygons.foreach_set("use_smooth", self.smooth)
        me.update()
        return me

    def put(self, name, m=None, parent=None):
        return place(self.data(name), name, m, parent)


def place(me, name, m=None, parent=None):
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if m is not None:
        o.matrix_world = m
    return o


MESHES = {}


def shared(key, build):
    """mesh data used by many objects"""
    if key not in MESHES:
        MESHES[key] = build().data(str(key))
    return MESHES[key]


def inset(P, d):
    """moves every point of a counter-clockwise outline inwards by d (small d only)"""
    a = np.roll(P, 1, 0)
    b = np.roll(P, -1, 0)
    e0 = P - a
    e1 = b - P
    e0 /= np.linalg.norm(e0, axis=1, keepdims=True) + 1e-12
    e1 /= np.linalg.norm(e1, axis=1, keepdims=True) + 1e-12
    n0 = np.c_[-e0[:, 1], e0[:, 0]]
    n1 = np.c_[-e1[:, 1], e1[:, 0]]
    n = n0 + n1
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    c = np.clip((n * n0).sum(1), 0.45, 1)
    return P + n * (d / c)[:, None]


def tessellate(loops):
    """triangles of a polygon with holes; indices run through all loops in order"""
    from mathutils.geometry import tessellate_polygon

    tri = tessellate_polygon([[Vector((*p[:2], 0)) for p in loop] for loop in loops])
    pts = [p for loop in loops for p in loop]
    out = []
    for a, b, c in tri:
        ax, ay = pts[a][:2]
        bx, by = pts[b][:2]
        cx, cy = pts[c][:2]
        area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
        if abs(area) < 1e-12:
            continue
        out.append([a, b, c] if area > 0 else [a, c, b])
    return out


def spline(pts, n=12, closed=False):
    """Catmull-Rom through the points"""
    P = np.asarray(pts, float)
    if closed:
        Q = np.vstack([P[-1], P, P[0], P[1]])
    else:
        Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    for i in range(1, len(Q) - 2):
        p0, p1, p2, p3 = Q[i - 1 : i + 3]
        for k in range(n):
            t = k / n
            out.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t**3))
    if not closed:
        out.append(Q[-2])
    return np.array(out)


def rounded_rect(w, h, r, n=8):
    out = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            out.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return out


# ------------------------------------------------------------------ materials
MATS = {}


def material(name):
    if name not in MATS:
        MATS[name] = RECIPES[name](name)
    return MATS[name]


def _base(name, rough=0.5, metal=0.0, spec=0.5, coat=0.0, sheen=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes["Principled BSDF"]
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    p.inputs["Specular IOR Level"].default_value = spec
    p.inputs["Coat Weight"].default_value = coat
    p.inputs["Coat Roughness"].default_value = 0.15
    p.inputs["Sheen Weight"].default_value = sheen
    a = nt.nodes.new("ShaderNodeAttribute")
    a.attribute_name = "Col"
    nt.links.new(a.outputs["Color"], p.inputs["Base Color"])
    return m, nt, p, a


def _noise(nt, scale, detail=3.0, rough=0.55, coord="Object", stretch=None):
    tc = nt.nodes.new("ShaderNodeTexCoord")
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = detail
    n.inputs["Roughness"].default_value = rough
    src = tc.outputs[coord]
    if stretch:
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = stretch
        nt.links.new(src, mp.inputs[0])
        src = mp.outputs[0]
    nt.links.new(src, n.inputs["Vector"])
    return n


def _bump(nt, p, height, strength=0.2, dist=0.01):
    b = nt.nodes.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = strength
    b.inputs["Distance"].default_value = dist
    nt.links.new(height, b.inputs["Height"])
    nt.links.new(b.outputs[0], p.inputs["Normal"])
    return b


def _vary(nt, p, a, fac, lo=0.8, hi=1.12):
    """multiplies the paint by a noise"""
    r = nt.nodes.new("ShaderNodeMapRange")
    r.inputs["From Min"].default_value = 0.3
    r.inputs["From Max"].default_value = 0.7
    r.inputs["To Min"].default_value = lo
    r.inputs["To Max"].default_value = hi
    nt.links.new(fac, r.inputs["Value"])
    v = nt.nodes.new("ShaderNodeVectorMath")
    v.operation = "SCALE"
    nt.links.new(a.outputs["Color"], v.inputs[0])
    nt.links.new(r.outputs[0], v.inputs["Scale"])
    nt.links.new(v.outputs[0], p.inputs["Base Color"])


def _lack(name):
    m, nt, p, a = _base(name, 0.36, coat=0.25)
    return m


def _matt(name):
    m, nt, p, a = _base(name, 0.72, spec=0.3)
    n = _noise(nt, 60, 2)
    _bump(nt, p, n.outputs[0], 0.12, 0.004)
    return m


def _wood(name):
    m, nt, p, a = _base(name, 0.5, spec=0.35)
    n = _noise(nt, 9, 4, 0.6, "Object", (1, 1, 0.12))
    _vary(nt, p, a, n.outputs[0], 0.72, 1.12)
    f = _noise(nt, 70, 3, 0.6, "Object", (1, 1, 0.05))
    _bump(nt, p, f.outputs[0], 0.16, 0.004)
    return m


def _plank(name):
    """timber with the grain along the longest side of small boards: random per position"""
    m, nt, p, a = _base(name, 0.55, spec=0.3)
    n = _noise(nt, 14, 4, 0.65, "Object", (0.25, 1, 1))
    _vary(nt, p, a, n.outputs[0], 0.72, 1.14)
    _bump(nt, p, n.outputs[0], 0.18, 0.006)
    return m


def _cloth(name):
    m, nt, p, a = _base(name, 0.85, spec=0.2, sheen=0.35)
    n = _noise(nt, 26, 3)
    _bump(nt, p, n.outputs[0], 0.3, 0.01)
    return m


def _metal(name):
    m, nt, p, a = _base(name, 0.28, metal=1.0)
    return m


def _glow(name, power=6.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.remove(nt.nodes["Principled BSDF"])
    e = nt.nodes.new("ShaderNodeEmission")
    a = nt.nodes.new("ShaderNodeAttribute")
    a.attribute_name = "Col"
    nt.links.new(a.outputs["Color"], e.inputs[0])
    e.inputs[1].default_value = power
    nt.links.new(e.outputs[0], nt.nodes["Material Output"].inputs[0])
    m.cycles.emission_sampling = "NONE"  # they look lit; the light itself comes from few point lights
    return m


def _cotton(name):
    m, nt, p, a = _base(name, 1.0, spec=0.0, sheen=0.5)
    p.inputs["Emission Color"].default_value = (0.9, 0.94, 1.0, 1)
    p.inputs["Emission Strength"].default_value = 0.07
    m.cycles.emission_sampling = "NONE"
    n = _noise(nt, 18, 4, 0.75)
    _bump(nt, p, n.outputs[0], 0.4, 0.02)
    return m


def _glass(name):
    m, nt, p, a = _base(name, 0.03)
    p.inputs["Transmission Weight"].default_value = 1.0
    p.inputs["IOR"].default_value = 1.33
    n = _noise(nt, 7, 2)
    _bump(nt, p, n.outputs[0], 0.06, 0.01)
    return m


def _resin(name):
    """cast resin: glossy, with a slow swell on the surface"""
    m, nt, p, a = _base(name, 0.06, spec=0.6, coat=0.6)
    n = _noise(nt, 5, 3)
    _bump(nt, p, n.outputs[0], 0.12, 0.02)
    return m


def _path(name):
    """the pink trail: satin lacquer"""
    m, nt, p, a = _base(name, 0.32, coat=0.35)
    p.inputs["Emission Strength"].default_value = 0.06
    nt.links.new(a.outputs["Color"], p.inputs["Emission Color"])
    m.cycles.emission_sampling = "NONE"
    return m


def _layer(name):
    """cut layers: grass below, rock, snow. The alpha of the paint is not used; how much snow lies on a step comes from
    its height, its slope and a noise, so the edge of the snow does not follow the cut lines."""
    m, nt, p, a = _base(name, 0.78, spec=0.25)
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(geo.outputs["Position"], sep.inputs[0])
    nrm = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(geo.outputs["Normal"], nrm.inputs[0])
    big = _noise(nt, 0.95, 2, 0.6)
    fine = _noise(nt, 38, 2, 0.7)

    def math_(op, x, y=None, clamp=False):
        n = nt.nodes.new("ShaderNodeMath")
        n.operation = op
        n.use_clamp = clamp
        for i, v in enumerate((x, y)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                nt.links.new(v, n.inputs[i])
        return n.outputs[0]

    # snow share on the steps: starts near SNOW, complete two units higher
    level = math_("ADD", sep.outputs["Z"], math_("MULTIPLY", math_("SUBTRACT", big.outputs[0], 0.5), 5.2))
    level = math_("ADD", level, math_("MULTIPLY", math_("SUBTRACT", fine.outputs[0], 0.5), 0.5))
    share = math_("MULTIPLY", math_("SUBTRACT", level, SNOW), 5.0, True)
    up = math_("MULTIPLY", math_("SUBTRACT", nrm.outputs["Z"], 0.55), 6.0, True)
    snow = math_("MULTIPLY", share, up)
    # paint with a soft mottling, stronger on the steps
    mot = nt.nodes.new("ShaderNodeMapRange")
    mot.inputs["From Min"].default_value = 0.32
    mot.inputs["From Max"].default_value = 0.68
    mot.inputs["To Min"].default_value = 0.76
    mot.inputs["To Max"].default_value = 1.2
    mid = _noise(nt, 4.5, 3, 0.65)
    nt.links.new(mid.outputs[0], mot.inputs["Value"])
    v = nt.nodes.new("ShaderNodeVectorMath")
    v.operation = "SCALE"
    nt.links.new(a.outputs["Color"], v.inputs[0])
    nt.links.new(mot.outputs[0], v.inputs["Scale"])
    mx = nt.nodes.new("ShaderNodeMix")
    mx.data_type = "RGBA"
    nt.links.new(snow, mx.inputs["Factor"])
    nt.links.new(v.outputs[0], mx.inputs[6])
    mx.inputs[7].default_value = (*lin("#f3f8ff"), 1)
    nt.links.new(mx.outputs[2], p.inputs["Base Color"])
    _bump(nt, p, fine.outputs[0], 0.35, 0.016)
    return m


SNOW = 4.9


def _goat(name):
    """carved limewood: growth rings and the marks of a gouge"""
    m, nt, p, a = _base(name, 0.5, spec=0.35, coat=0.06)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Location"].default_value = (0.3, 0.22, 0.35)
    mp.inputs["Rotation"].default_value = (0.25, 0.1, 0.2)
    mp.inputs["Scale"].default_value = (0.22, 1.0, 1.0)
    nt.links.new(tc.outputs["Object"], mp.inputs[0])
    w = nt.nodes.new("ShaderNodeTexWave")
    w.wave_type = "RINGS"
    w.rings_direction = "X"
    w.wave_profile = "SAW"
    w.inputs["Scale"].default_value = 7.0
    w.inputs["Distortion"].default_value = 2.4
    w.inputs["Detail"].default_value = 3.0
    w.inputs["Detail Scale"].default_value = 1.6
    nt.links.new(mp.outputs[0], w.inputs["Vector"])
    r = nt.nodes.new("ShaderNodeMapRange")
    r.inputs["To Min"].default_value = 1.05
    r.inputs["To Max"].default_value = 0.86
    nt.links.new(w.outputs["Fac"], r.inputs["Value"])
    fine = _noise(nt, 34, 3, 0.6, "Object", (0.08, 1.0, 1.0))
    r2 = nt.nodes.new("ShaderNodeMath")
    r2.operation = "MULTIPLY_ADD"
    nt.links.new(fine.outputs[0], r2.inputs[0])
    r2.inputs[1].default_value = 0.3
    r2.inputs[2].default_value = 0.85
    r3 = nt.nodes.new("ShaderNodeMath")
    r3.operation = "MULTIPLY"
    nt.links.new(r.outputs[0], r3.inputs[0])
    nt.links.new(r2.outputs[0], r3.inputs[1])
    v = nt.nodes.new("ShaderNodeVectorMath")
    v.operation = "SCALE"
    nt.links.new(a.outputs["Color"], v.inputs[0])
    nt.links.new(r3.outputs[0], v.inputs["Scale"])
    nt.links.new(v.outputs[0], p.inputs["Base Color"])
    vo = nt.nodes.new("ShaderNodeTexVoronoi")
    vo.feature = "SMOOTH_F1"
    vo.inputs["Scale"].default_value = 13
    vo.inputs["Smoothness"].default_value = 0.2
    nt.links.new(tc.outputs["Object"], vo.inputs["Vector"])
    _bump(nt, p, vo.outputs["Distance"], 0.42, 0.014)
    return m


RECIPES = {
    "lack": _lack,
    "matt": _matt,
    "wood": _wood,
    "plank": _plank,
    "cloth": _cloth,
    "metal": _metal,
    "glow": _glow,
    "lamp": lambda n: _glow(n, 14.0),
    "window": lambda n: _glow(n, 2.6),
    "cotton": _cotton,
    "glass": _glass,
    "resin": _resin,
    "path": _path,
    "layer": _layer,
    "goat": _goat,
}


# ------------------------------------------------------------------ Cycles
def cycles(w, h, samples=24, threshold=0.05, transparent=True, threads=0):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    c = s.cycles
    c.device = "CPU"
    c.samples = samples
    c.seed = 7
    c.use_adaptive_sampling = True
    c.adaptive_threshold = threshold
    c.adaptive_min_samples = 8
    c.use_denoising = True
    c.denoiser = "OPENIMAGEDENOISE"
    c.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    c.denoising_prefilter = "FAST"
    c.max_bounces = 4
    c.diffuse_bounces = 2
    c.glossy_bounces = 2
    c.transmission_bounces = 5
    c.transparent_max_bounces = 6
    c.caustics_reflective = False
    c.caustics_refractive = False
    c.sample_clamp_indirect = 3
    s.render.use_persistent_data = True
    threads = threads or int(os.environ.get("RENDER_THREADS", 0))
    if threads:
        s.render.threads_mode = "FIXED"
        s.render.threads = threads
    s.render.resolution_x, s.render.resolution_y = w, h
    s.render.film_transparent = transparent
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = "AgX - Medium High Contrast"
    return s


def area(name, loc, target, size, power, color=(1, 1, 1), sy=None):
    d = bpy.data.lights.new(name, "AREA")
    d.energy = power
    d.color = lin(color)
    d.size = size
    if sy:
        d.shape = "RECTANGLE"
        d.size_y = sy
    o = bpy.data.objects.new(name, d)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    o.visible_camera = False
    return o


def point(name, loc, power, color="#ffb86b", size=0.05):
    d = bpy.data.lights.new(name, "POINT")
    d.energy = power
    d.color = lin(color)
    d.shadow_soft_size = size
    o = bpy.data.objects.new(name, d)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.visible_camera = False
    return o
