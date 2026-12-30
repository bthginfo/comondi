"""Single pictures: small rocks with one scene each, horizons, pairs of worlds, station, cities, train sprites.

usage: scenes.py set out samples [names: a,b,c] [scale]   sets: rocks horizon0..3 station places pairs sprites"""
import itertools
import pathlib
import sys

from kit import *
import parts as P
import worlds as Wd
import turntable as T

W_, K_, PK = P.WHITE, P.INK, P.PINK


def matte_water():
    """no white spot of the sun on the river in close views"""
    for m in bpy.data.materials:
        if m.use_nodes and "water" in m.name.lower():
            b = m.node_tree.nodes["Principled BSDF"]
            b.inputs["Specular IOR Level"].default_value, b.inputs["Coat Weight"].default_value, b.inputs["Roughness"].default_value = .15, 0, .6


def shot(name, w, h, smp, pos, target, half=None, ortho=None):
    f = OUT / f"{name}.png"
    if (ONLY and name not in ONLY) or f.exists():
        return
    w, h = round(w * ZOOM), round(h * ZOOM)
    s = setup(w, h, smp)
    cam = bpy.data.objects.get("cam") or camera()
    s.camera = cam
    look(cam, pos, target)
    if ortho:
        cam.data.type, cam.data.ortho_scale = "ORTHO", ortho
    else:
        cam.data.type, cam.data.lens = "PERSP", 18 / half
    render(f)
    print(name, flush=True)


def wanted(name):
    return (not ONLY or name in ONLY) and not (OUT / f"{name}.png").exists()


# ---------------------------------------------------------------- rocks
class Rock(Planet):
    """a very small planet: everything stands on its top"""

    def __init__(self, seed, body, top, R=.5, spread=1.0, side=None):
        super().__init__("rock", seed=seed)
        self.R = R
        g = np.random.default_rng(seed)
        p = Part()
        P.blob(p, R, mat(body, "stone", scale=16), 0, 0, 0, seed, .035, 48)
        # smooth under the cap, flatter below
        v = p.v[-1]
        n = v / np.linalg.norm(v, axis=1, keepdims=True)
        q = np.clip((n[:, 2:] - .1) / .35, 0, 1)
        v = v * (1 - q) + n * (R - .006) * q
        v[:, 2] = np.where(v[:, 2] < 0, v[:, 2] * .56, v[:, 2])
        p.v[-1] = v
        self.put_frame(p.mesh("body"), np.eye(3), np.zeros(3))
        a = np.linspace(0, TAU, 60, endpoint=False)
        q = sum(g.uniform(.02, .05) * np.sin(k * a + g.uniform(0, 6)) for k in (2, 3, 5))
        r = R * spread * (1 + q)
        self.cap(Polygon(np.column_stack([np.cos(a) * r, np.sin(a) * r])), .02, mat(top, "flock" if side is None else "stone", scale=70))
        # a few stones around the rim
        for i in range(9):
            la, lo = g.uniform(-24, 12), g.uniform(-180, 180)
            s = Part()
            P.blob(s, g.uniform(.02, .045), mat(body, "stone", scale=20), 0, 0, 0, i, .2, 14)
            self.at(s.mesh("stone"), la, lo, 0)

    def cap(self, poly, h, m, lat=90, lon=0, up=0.0):
        p = Part()
        p.slab(poly, h, m, b=.006, s=.07, base=-.04)
        F = frame(direction(lat, lon))
        return self.put_frame(p.mesh("cap", self.R), F, F[:, 2] * (self.R + up))

    def at(self, me, lat, lon, heading=0, s=1.0, up=.02):
        return self.put_dir(me, direction(lat, lon), heading, s, self.R - 1 + up)

    def flat(self, part_or_mesh, x=0, y=0, rz=0, s=1.0, up=.02):
        """at a place given in the plane of the top, standing upright"""
        d = np.array([x, y, math.sqrt(max(0, self.R ** 2 - x * x - y * y))])
        return self.put_frame(part_or_mesh, rotm(z=rz), d + (0, 0, up - .004), s)

    def tree(self, x, y, kind="round", c=0, s=1.2):
        d = np.array([x, y, math.sqrt(max(.0001, self.R ** 2 - x * x - y * y))]) / self.R
        self.put_dir(P.tree(kind, P.GREENS[c % 4] if isinstance(c, int) else c, abs(hash((x, y))) % 7), d, 0, s, self.R - 1 + .014)


def man(pose, top, skin=0, hair=0, legs=0, long=False):
    return P.person(pose, P.TOPS[top], P.LEGS[legs], skin, hair, long)


S = 1.62  # figures are larger than on the big worlds


def rock_scenes():
    def view(name, half=.68, z=.31, elev=20, px=680):
        e = math.radians(elev)
        shot(name, px, px, SMP, (-.35, -5 * math.cos(e), 5 * math.sin(e) + z), (0, 0, z), half / 5)

    def clear():
        for o in list(bpy.data.objects):
            if o.type == "MESH":
                bpy.data.objects.remove(o)

    def flag_(r, x, y, c=PK, s=1.6):
        r.flat(P.flag(c), x, y, 0, s)

    if wanted("team"):
        clear()
        r = Rock(1, "#5B4BB3", "#5BAA62")
        r.flat(P.roundtable(6), 0, -.05, 0, 1.55)
        r.tree(-.33, .16, "round", 0, 1.7)
        r.tree(.35, .1, "cloud", 1, 1.5)
        flag_(r, .16, .24)
        view("team")
    if wanted("hands"):
        clear()
        r = Rock(2, "#B9482F", "#F0D9B0", side=1)
        b = Part()
        b.box(.5, .034, .034, mat("#D9A05B", "wood"), 0, 0, 0, b=.004)
        r.put_frame(b.mesh("beam"), rotm(z=6, y=-2), np.array([0, -.21, r.R + .098]))
        for x, t, h in ((-.17, 1, 0), (0, 0, 2), (.17, 5, 4)):
            r.flat(man("carry", t, h % 4, h, h % 3, h == 2), x, -.155 + x * .1, 0, S)
        h = Part()
        for x in (-.13, .13):
            for y in (-.09, .09):
                h.box(.02, .02, .26, mat("#D9A05B", "wood"), x, y, 0, b=.002)
        for z in (.11, .24):
            for y in (-.09, .09):
                h.box(.3, .018, .02, mat("#E2B072", "wood"), 0, y, z, b=.002)
            for x in (-.13, .13):
                h.box(.018, .2, .02, mat("#E2B072", "wood"), x, 0, z, b=.002)
        h.box(.3, .22, .012, mat(PK), 0, 0, .125, b=.002)
        P.gable_roof(h, .3, .22, .262, .09, mat("#34488A"))
        r.flat(h.mesh("frame"), .1, .14, -14, 1.15)
        r.flat(P.crates(1), -.27, .06, 20, 1.5)
        r.flat(man("point", 6, 1, 1, 3), -.19, .17, 40, S)
        view("hands", .7, .36)
    if wanted("energy"):
        clear()
        r = Rock(3, "#2F8F7A", "#8CCB4F")
        r.flat(P.windmill(.42, .19, 18), .12, .12, 0, 1.35)
        r.flat(P.solar(3), -.26, .06, 14, 1.6)
        for x, y, ps, t, rz in ((-.05, -.22, "wave", 0, -20), (.13, -.2, "wave", 1, 16), (.26, -.08, "walk", 3, 70)):
            r.flat(man(ps, t, t, t + 1, t % 3, t == 1), x, y, rz, S)
        r.tree(.36, .12, "round", 3, 1.3)
        r.tree(-.36, -.12, "bush", 1, 1.9)
        view("energy", 0.840, .47)
    if wanted("talk"):
        clear()
        r = Rock(4, "#D9A05B", "#5BAA62")
        r.flat(P.bench(), -.06, -.08, 0, 1.9)
        r.flat(man("sit", 0, 0, 1, 0, True), -.12, -.085, 12, S, .045)
        r.flat(man("sit", 3, 2, 4, 1), .01, -.085, -12, S, .045)
        r.flat(P.lamp(True), .19, -.02, 0, 2.0)
        r.tree(-.3, .1, "cloud", 0, 1.9)
        r.tree(.3, .16, "round", 2, 1.5)
        for x, z, c, s in ((-.17, .36, W_, 1), (.06, .43, PK, -1)):
            b = Part()
            with b.at(0, 0, 0, rx=90):
                b.slab(rounded(.17, .1, .04), .02, mat(c), base=0, b=.003)
                b.slab(Polygon([(s * -.02, -.045), (s * .03, -.045), (s * -.045, -.085)]), .02, mat(c), base=0, b=.001)
                for k in (-.04, 0, .04):
                    b.slab(disc(.011, k), .024, mat(K_ if c == W_ else W_), base=.01, b=.001)
            r.put_frame(b.mesh("bubble"), rotm(z=0), np.array([x, -.1, r.R + z - .1]))
        view("talk", .68, .34)
    if wanted("solution"):
        clear()
        r = Rock(5, "#34488A", "#FFD98A", side=1)
        r.flat(P.gears(), 0, .06, 0, 1.45)
        r.flat(man("point", 0, 1, 2, 1, True), -.27, -.1, 40, S)
        r.flat(man("carry", 5, 0, 0, 0), .24, -.14, -50, S)
        r.tree(.37, .12, "clip", 1, 1.4)
        view("solution", .7, .35)
    if wanted("craft"):
        clear()
        r = Rock(15, "#E8743B", "#8CCB4F")
        b = Part()
        b.box(.34, .13, .02, mat("#D9A05B", "wood"), 0, 0, .1, b=.003)
        for x in (-.15, .15):
            for y in (-.05, .05):
                b.box(.018, .018, .1, mat("#C98A4B", "wood"), x, y, 0, b=.002)
        for x, y, c, q in ((-.1, .0, "#FFD23F", .032), (.0, .01, "#7CC6FF", .032), (.1, .0, "#B9A2FF", .032)):
            b.ball(q, mat(c, rough=.35), x, y, .12 + q * .9, 22)
        b.tube([(-.1, 0, .152), (0, .01, .152), (.1, 0, .152)], .006, mat(PK), 8)
        r.flat(b.mesh("bench"), 0, .0, 4, 1.25)
        r.flat(man("point", 0, 0, 1, 0, True), -.2, -.12, 60, S)
        r.flat(man("carry", 1, 2, 3, 1), .07, -.17, 170, S)
        r.flat(man("wave", 3, 1, 0, 3), .29, -.02, -60, S)
        r.flat(P.planboard(.26, .16, "plan"), -.06, .22, 6, 1.5)
        r.tree(.36, .16, "cloud", 1, 1.4)
        r.tree(-.37, .06, "round", 0, 1.4)
        view("craft", .7, .35)
    if wanted("tempo"):
        clear()
        r = Rock(6, "#7B5BE0", "#BFE3FF", side=1)
        c = Part()
        c.cyl(.075, .03, mat(K_), n=28)
        c.rod((0, 0, 0), (0, 0, .26), .022, mat(K_))
        with c.at(0, 0, .4, rx=90):
            c.cyl(.165, .07, mat(K_), 0, 0, -.035, 48, b=.008)
            c.cyl(.143, .004, mat(W_), 0, 0, .035, 48, b=0)
            for i in range(12):
                a = math.radians(i * 30)
                q = np.array([math.sin(a), math.cos(a)])
                c.rod((*(q * .116), .041), (*(q * .132), .041), .008 if i % 3 == 0 else .005, mat(K_), .001)
            c.rod((0, 0, .044), (0, .1, .044), .012, mat(K_), .002)
            c.rod((0, 0, .048), (.075, -.03, .048), .012, mat(PK), .002)
            c.cyl(.014, .012, mat(PK), 0, 0, .042, 16)
        r.flat(c.mesh("clock"), 0, .08, 0, 1.12)
        r.flat(man("walk", 1, 0, 3, 0), -.23, -.1, 70, S)
        r.flat(man("walk", 5, 3, 0, 3, True), .2, -.13, 80, S)
        r.flat(P.bench(), .27, .08, -10, 1.5)
        r.tree(-.32, .12, "poplar", 1, 1.4)
        view("tempo", .8, .44)
    if wanted("hill"):
        clear()
        r = Rock(7, "#2F6BDE", "#5BAA62")
        st = Part()
        for i, (x, y, w, h, c) in enumerate(((-.22, -.1, .13, .06, "#FFD23F"), (-.06, .0, .13, .14, "#7CC6FF"), (.1, .06, .13, .23, "#6FD8A8"), (.26, .1, .13, .33, "#B9A2FF"))):
            st.cyl(w * .8, h + .1, mat(c, "stone"), x, y, -.1, 40, b=.008)
        r.put_frame(st.mesh("steps"), rotm(z=0), np.array([0, 0, r.R - .06]))
        z0 = r.R - .06
        for x, y, h, ps, t, rz in ((-.22, -.1, .06, "wave", 0, 20), (-.05, -.01, .14, "climb", 3, 80), (.1, .06, .23, "walk", 1, 85)):
            r.put_frame(man(ps, t, t, t + 1, t % 3, t == 0), rotm(z=rz), np.array([x, y, z0 + h]), S)
        r.put_frame(P.flag(PK), rotm(), np.array([.26, .1, z0 + .33]), 1.5)
        r.put_frame(man("wave", 5, 2, 0, 0), rotm(z=-10), np.array([.22, .06, z0 + .33]), S)
        r.tree(-.36, .08, "round", 1, 1.3)
        view("hill", .8, .39)
    if wanted("handover"):
        clear()
        r = Rock(8, "#C75B38", "#6FD8A8", side=1)
        r.flat(P.townhouse(0, "#F0DDBB", "#34488A", .22, .17, 2, 0, PK, False), .1, .14, -8, 1.35)
        r.flat(man("carry", 0, 0, 1, 0, True), -.2, -.12, 90, S * 1.1)
        r.flat(man("carry", 2, 2, 4, 1), .06, -.12, -90, S * 1.1)
        k = Part()
        with k.at(0, 0, 0, rx=90):
            k.slab(disc(.042, -.05).difference(disc(.02, -.056)), .018, mat("#FFC21A", rough=.3), base=0, b=.003)
            k.slab(rounded(.12, .018, .004, .045), .018, mat("#FFC21A", rough=.3), base=0, b=.003)
            for x in (.075, .098):
                k.slab(rounded(.013, .03, .002, x, -.018), .018, mat("#FFC21A", rough=.3), base=0, b=.002)
        r.put_frame(k.mesh("key"), rotm(), np.array([-.075, -.12, r.R + .105]), 1.0)
        r.tree(-.33, .12, "cloud", 0, 1.8)
        r.tree(.36, 0, "bush", 1, 2)
        view("handover", .72, .37)
    if wanted("camp"):
        clear()
        r = Rock(9, "#5B4BB3", "#3F9E55")
        t = Part()
        q = [(-.12, 0), (.12, 0), (0, .19)]
        t.prism(q, .24, mat("#FF7A45", rough=.7))
        t.prism([(-.05, .001), (.05, .001), (0, .11)], .244, mat("#7A2F1A"))
        t.rod((0, -.125, .19), (0, .125, .19), .008, mat(W_))
        r.flat(t.mesh("tent"), .17, .06, 24, 1.15)
        f = Part()
        for a in range(0, 180, 45):
            c, s = math.cos(math.radians(a)) * .042, math.sin(math.radians(a)) * .042
            f.rod((-c, -s, .01), (c, s, .014), .014, mat("#8A5A34", "wood"))
        for x, y, z, h, c in ((0, 0, .03, .034, "#FF8A1F"), (.014, .006, .05, .024, "#FFC21A"), (-.01, .0, .06, .018, "#FFD96B")):
            f.ball(h, mat(c, "glow", emit=2.6), x, y, z, 12, sz=1.5)
        r.flat(f.mesh("fire"), -.1, -.15, 0, 1.2)
        for x, y, tcol, rz in ((-.24, -.12, 1, 80), (-.1, -.02, 3, 0), (.04, -.13, 0, -80)):
            l = Part()
            with l.at(0, 0, .018, ry=90):
                l.cyl(.018, .09, mat("#8A5A34", "wood"), 0, 0, -.045, 14)
            r.flat(l.mesh("log"), x, y + .012, rz)
            r.flat(man("sit", tcol, tcol, tcol + 1, tcol % 3, tcol == 1), x, y, rz, S, .035)
        for x, y, s in ((-.34, .12, 1.8), (-.2, .22, 2.1), (.02, .3, 1.8), (.38, .14, 1.6)):
            r.tree(x, y, "cone", 0, s)
        view("camp", .68, .32)
    if wanted("switch"):
        clear()
        r = Rock(10, "#34488A", "#F0D9B0", side=1)
        for s in (-1, 1):
            u = np.linspace(0, 1, 40)
            x = s * .33 * u ** 1.8
            y = -.42 + .74 * u
            z = np.sqrt(np.maximum(.01, r.R ** 2 - x ** 2 - y ** 2))
            pt = np.column_stack([x, y, z])
            nn = pt / np.linalg.norm(pt, axis=1, keepdims=True)
            k = P.GAUGE
            P.GAUGE = .085
            tie = Part()
            tie.box(.04, .14, .012, mat("#D9A05B", "wood", grain=(18, 3, 18)), b=.002)
            Wd.rail(pt + nn * (.022 if s < 0 else .0225), nn, tie=tie.mesh("tie"))
            P.GAUGE = k
        r.flat(P.signpost(), .0, .16, 0, 1.55)
        q = r.flat(man("stand", 7, 1, 0, 1, True), -.16, -.13, 30, S * 1.15)
        h = Part()
        h.cyl(.017, .008, mat(K_), n=16)
        h.box(.05, .05, .004, mat(K_), 0, 0, .009, b=.001, rz=45)
        h.rod((.02, 0, .012), (.028, -.012, -.008), .003, mat("#FFC21A"))
        r.put_frame(h.mesh("cap"), rotm(z=20), np.array([-.16, -.13, r.R - .012 + .114 * S * 1.15]), 1.6)
        c = Part()
        c.box(.075, .035, .055, mat(PK), b=.006)
        c.box(.03, .008, .012, mat(K_), 0, 0, .055, b=.002)
        r.flat(c.mesh("case"), -.24, -.09, 20, 1.1)
        r.tree(.36, -.02, "round", 1, 1.5)
        r.tree(-.36, .08, "cloud", 2, 1.4)
        view("switch", .7, .36)
    if wanted("easel"):
        clear()
        r = Rock(11, "#2F8F7A", "#FFD98A", side=1)
        e = Part()
        for a, b in (((-.12, -.02, 0), (-.02, .02, .42)), ((.12, -.02, 0), (.02, .02, .42)), ((0, .14, 0), (0, .02, .4))):
            e.rod(a, b, .016, mat("#C98A4B", "wood"))
        with e.at(0, -.022, .235, rx=80):
            e.box(.34, .24, .012, mat(W_), 0, 0, 0, b=.003)
            for x, y, q, c in ((-.09, .03, .045, "#FFD23F"), (-.02, .05, .04, "#7CC6FF"), (.05, .02, .042, "#6FD8A8"), (.11, .055, .034, "#B9A2FF")):
                e.cyl(q, .006, mat(c), x, y, .011, 30, b=.001)
            u = np.linspace(0, 1, 30)
            e.tube(np.column_stack([-.14 + .28 * u, -.045 - .022 * np.sin(u * 9), np.full(30, .0165)]), .006, mat(PK), 6)
        e.box(.3, .03, .014, mat("#C98A4B", "wood"), 0, -.045, .11, b=.003)
        r.flat(e.mesh("easel"), .05, .06, -6, 1.12)
        r.flat(man("point", 0, 0, 1, 1, True), -.15, -.12, 150, S * 1.05)
        r.flat(man("stand", 3, 2, 4, 0), .3, -.1, 210, S * 1.05)
        n = Part()
        with n.at(0, 0, .03, ry=90):
            n.cyl(.028, .24, mat("#FFC21A"), 0, 0, -.12, 6, b=.002)
            n.cyl(.028, .05, mat("#F0D9B0"), 0, 0, .12, 6, r2=.009)
            n.cyl(.009, .02, mat(K_), 0, 0, .168, 6, r2=.001)
            n.cyl(.0285, .02, mat("#C9C3D6", "metal"), 0, 0, -.14, 6)
            n.cyl(.028, .025, mat(PK), 0, 0, -.163, 6)
        r.flat(n.mesh("pencil"), .04, -.24, 14, 1.0)
        for x, y, c in ((-.29, -.02, PK), (-.25, .04, "#2F7BEA"), (-.32, .06, "#1FA77A")):
            b = Part()
            b.cyl(.026, .045, mat(W_), n=20)
            b.cyl(.022, .003, mat(c), 0, 0, .044, 20)
            r.flat(b.mesh("pot"), x, y, 0, 1.3)
        view("easel", .7, .36)
    if wanted("post"):
        clear()
        r = Rock(12, "#7B5BE0", "#5BAA62")
        b = Part()
        b.box(.16, .13, .05, mat(K_), b=.006)
        b.box(.2, .16, .2, mat(PK, rough=.3), 0, 0, .05, b=.014)
        with b.at(0, 0, .25, ry=90):
            b.prism([(0, -.0)] + [(-.1 * math.sin(t), .1 * math.cos(t)) for t in np.linspace(0, math.pi, 18)], .16, mat(PK, rough=.3))
        b.box(.13, .008, .016, mat(K_), 0, -.082, .2, b=.002)
        b.box(.09, .006, .05, mat(W_), 0, -.082, .1, b=.003)
        r.flat(b.mesh("box"), .06, .03, -8, 1.25)

        def letter(w=.12):
            l = Part()
            with l.at(0, 0, 0, rx=90):
                l.slab(rounded(w, w * .64, .006), .01, mat(W_), base=0, b=.002)
                l.tube([(-w * .46, w * .27, .011), (0, -w * .02, .012), (w * .46, w * .27, .011)], .0032, mat("#B9A2FF"), 6)
                l.slab(disc(.012, 0, -.004), .015, mat(PK), base=.008, b=.001)
            return l.mesh("letter")

        r.flat(man("carry", 1, 0, 3, 1), -.21, -.12, 60, S * 1.1)
        r.put_frame(letter(), rotm(z=30), np.array([-.13, -.16, r.R + .08]), .8)
        r.put_frame(P.drone(), rotm(z=20), np.array([-.2, .0, r.R + .4]), 2.3)
        r.put_frame(letter(), rotm(z=14), np.array([.3, -.05, r.R + .36]), .9)
        r.put_frame(letter(), rotm(z=-14, y=14), np.array([.02, -.02, r.R + .5]), .75)
        r.tree(-.33, .1, "round", 0, 1.7)
        r.tree(.36, .06, "cloud", 1, 1.4)
        view("post", .76, .42)
    if wanted("archive"):
        clear()
        r = Rock(13, "#8A5A34", "#EDE6DA", side=1)
        b = Part()
        g = np.random.default_rng(4)
        for z in (0, .12, .24, .36):
            b.box(.42, .11, .014, mat("#D9A05B", "wood"), 0, 0, z, b=.002)
        for x in (-.205, 0, .205):
            b.box(.014, .11, .374, mat("#D9A05B", "wood"), x, 0, 0, b=.002)
        for z in (.014, .134, .254):
            x = -.19
            while x < .185:
                w = g.uniform(.018, .03)
                if abs(x + w / 2) < .02:
                    x = .012
                if g.random() < .88:
                    b.box(w - .003, .08, g.uniform(.07, .092), mat(P.TOPS[g.integers(7)]), x + w / 2, -.008, z, b=.003)
                x += w
        r.flat(b.mesh("shelf"), .02, .1, -4, 1.2)
        l = Part()
        for x in (-.03, .03):
            l.rod((x, -.09, 0), (x, .02, .36), .01, mat(PK))
        for i in range(6):
            t = (i + .7) / 6.5
            l.rod((-.03, -.09 + .11 * t, .36 * t), (.03, -.09 + .11 * t, .36 * t), .008, mat(PK))
        r.flat(l.mesh("ladder"), -.1, .0, 0, 1.15)
        r.flat(man("climb", 3, 0, 1, 1), -.1, -.055, 180, S, .12)
        r.flat(man("carry", 1, 2, 4, 0, True), .2, -.12, -60, S)
        r.tree(.37, .08, "clip", 0, 1.4)
        r.flat(P.lamp(True), -.3, .06, 0, 2.0)
        view("archive", .74, .4)
    if wanted("info"):
        clear()
        r = Rock(14, "#2F6BDE", "#FFD98A", side=1)
        q = Part()
        a = np.linspace(200, -60, 26)
        arc = [(.085 * math.cos(math.radians(t)), 0, .36 + .085 * math.sin(math.radians(t))) for t in a]
        q.tube(arc + [(.012, 0, .27), (0, 0, .235), (0, 0, .2)], .034, mat(PK, rough=.3), 18)
        q.ball(.034, mat(PK, rough=.3), *arc[0], 18)
        q.ball(.034, mat(PK, rough=.3), 0, 0, .2, 18)
        q.ball(.04, mat(PK, rough=.3), 0, 0, .095, 20)
        q.cyl(.12, .05, mat(K_), 0, 0, 0, 36, b=.006)
        r.flat(q.mesh("question"), .02, .05, 0, 1.1)
        r.flat(man("point", 1, 1, 3, 0), -.22, -.08, -30, S * 1.05)
        r.flat(man("wave", 5, 0, 1, 1, True), .22, -.12, -20, S * 1.05)
        r.flat(man("walk", 3, 3, 0, 2), .33, .05, 100, S)
        r.tree(-.32, .13, "round", 1, 1.6)
        r.tree(.28, .22, "poplar", 0, 1.3)
        view("info", .74, .4)


# ---------------------------------------------------------------- one world from its horizon
def horizon(k):
    T.build(k)
    matte_water()
    if k == 2:
        shot("horizon-2", 1480, 720, SMP, (.5, -5.6, 1.9), (0, 0, .92), 1.42 / 5.6)
    else:
        yaw = (14, -16, 0, 12)[k]
        d = rotm(z=yaw) @ np.array([0, -5.4, .75])
        shot(f"horizon-{k}", 1480, 720, SMP, d + (0, 0, 1.0), (0, 0, (1.11, 1.1, 0, 1.09)[k]), 1.14 / 5.4)


# ---------------------------------------------------------------- the station of co:mondi
def dome(k=1.0, ground="#5BAA62", body="#46527F", loop=None):
    w = Planet("home", loop=loop or Loop(12), seed=8)
    Wd.sphere(w, mat(body, "stone", scale=60))
    return w


def place_train(w, n, mid):
    pts, ups = Wd.loop_curve(w, 360, 0, 240)
    Wd.rail(pts, ups, closed=True)
    t = Wd.Track(np.concatenate([pts, pts[1:]]), np.concatenate([ups, ups[1:]]))
    tr = Wd.Train(n)
    tr.place(t, t.length / 2 * mid / 360)


def station_scene():
    w = dome()
    g = mat("#5BAA62", "flock", scale=110)
    for a in range(0, 360, 60):
        Wd.latlon_tile(w, 20, 77, a - 28.5, a + 28.5, .012, g if a % 120 else mat("#EDE6DA", "stone"))
    w.tile(disc(math.radians(11)), .012, mat("#EDE6DA", "stone"), 90, 0)
    Wd.add_station(w, 90, L=.62)
    place_train(w, 5, 273)
    # the four worlds as a sculpture on the square
    for i, (lo, c) in enumerate(((-21, "#FFD23F"), (-7.5, "#7CC6FF"), (7.5, "#6FD8A8"), (21, "#B9A2FF"))):
        p = Part()
        h = (.12, .17, .14, .19)[i]
        p.rod((0, 0, 0), (0, 0, h), .007, mat(W_))
        p.ball(.036, mat(c, rough=.35), 0, 0, h + .03, 28)
        if i == 2:
            a = np.linspace(0, TAU, 40)
            p.tube(np.column_stack([np.cos(a) * .06, np.sin(a) * .06, h + .03 + np.cos(a) * .015]), .005, mat(PK), 8)
        w.put(p.mesh("globe"), 55, lo * 1.25, 0, 1, .012, .05)
    r = np.random.default_rng(6)
    for la, lo, ps in ((48, -26, "walk"), (49, -14, "wave"), (47, 0, "talk"), (48.5, 5, "talk"), (50, 17, "walk"), (47, 28, "wave"), (62, -36, "walk"), (61, 38, "walk"), (43, -8, "walk"), (42, 14, "walk"), (44, 36, "stand"), (42, -33, "walk")):
        w.put(P.anyone(r, ps), la, lo, r.uniform(-60, 60), 1.05, .012, .03)
    for la, lo in ((57, -48), (57, 48), (50, -52), (52, 56), (46, -44), (44, 46)):
        w.put(P.tree(("round", "cloud")[int(lo) % 2], P.GREENS[abs(int(la)) % 4], abs(int(lo))), la, lo, 0, 1.15, .012, .05)
    for lo in (-32, 32, -12, 12):
        w.put(P.lamp(True), 40, lo, 0, 1, .012, .03)
    w.scatter([P.tree(k, P.GREENS[i % 4], i) for i, k in enumerate(("round", "cloud", "cone", "poplar", "round"))], 90, .05, (10, 84), scale=(.85, 1.25), test=lambda a, o: abs((o + 180) % 360 - 180) > 42 or a > 80)
    w.scatter([P.townhouse(i % 3, ("#B9482F", "#F0DDBB", "#C75B38")[i % 3], ("#34488A", "#2E8C86")[i % 2], .17, .15, 1 + i % 2, 0, PK, i % 3 != 1) for i in range(4)], 14, .1, (20, 80), scale=(.9, 1), test=lambda a, o: abs((o + 180) % 360 - 180) > 60)
    shot("station", 1760, 720, SMP, (.5, -5.6, 1.7), (0, 0, .93), 1.26 / 5.6)
    # second view for the closing sections of the other pages
    shot("arrival", 1480, 640, SMP, (-1.9, -3.6, 1.62), (-.02, -.1, .98), .84 / 4.0)


# ---------------------------------------------------------------- Munich and Stuttgart on one line
def places_scene():
    R = 2.6
    w = Planet("land", seed=9)
    p = Part()
    p.ball(R, mat("#5BAA62", "flock", scale=60), 0, 0, 0, 160, k=90)
    w.put_frame(p.mesh("ground"), np.eye(3), np.array([0, 0, -R]))

    def on(me, x, y, rz=0, s=1.0, up=0.0):
        d = np.array([x, y, math.sqrt(R * R - x * x - y * y)])
        return w.put_frame(me, frame(d, 0) @ rotm(z=rz), d * (1 + up / R) - (0, 0, R), s)

    # line across the hill, bleeding out on both sides
    x = np.linspace(-2.1, 2.1, 160)
    y = -.18 + .07 * np.sin(x * 2.1)
    z = np.sqrt(R * R - x * x - y * y)
    pt = np.column_stack([x, y, z])
    nn = pt / np.linalg.norm(pt, axis=1, keepdims=True)
    pt = pt + nn * .004 - (0, 0, R)
    Wd.rail(pt, nn)
    t = Wd.Track(pt, nn)
    Wd.Train(4).place(t, t.length * .5)
    # twin towers of Munich
    m = Part()
    BR, RD, GN = mat("#B9482F", "brick", scale=34), mat("#C24E33", "tiles"), mat("#3FAE8E", rough=.35)
    m.box(.2, .5, .26, BR, 0, .1, 0, b=.004)
    m.prism([(-.12, 0), (.12, 0), (0, .17)], .5, RD, 0, .1, .26)
    for x_ in (-.13, .13):
        m.box(.13, .13, .5, BR, x_, -.16, 0, b=.004)
        for z_ in (.14, .27, .4):
            for s in (-.028, .028):
                m.box(.02, .006, .06, mat(K_), x_ + s, -.226, z_, b=.001)
        m.box(.142, .142, .014, mat("#F0DDBB"), x_, -.16, .5, b=.003)
        m.cyl(.06, .05, BR, x_, -.16, .51, 16)
        m.ball(.077, GN, x_, -.16, .605, 24, sz=.95)
        m.cyl(.012, .05, GN, x_, -.16, .67, 10, r2=.002)
        m.ball(.01, mat("#FFC21A"), x_, -.16, .725, 8)
    m.box(.07, .006, .12, mat("#5B3A22"), 0, -.152, 0, b=.002)
    on(m.mesh("munich"), -.98, .28, 10, .98)
    # tv tower of Stuttgart
    s_ = Part()
    C, G = mat("#E6E1DA", "stone"), mat("#1F2A52", "glass", rough=.08)
    s_.cyl(.052, .66, C, 0, 0, 0, 24, r2=.026)
    s_.cyl(.036, .03, C, 0, 0, .655, 24, r2=.09)
    W = mat(W_)
    s_.cyl(.092, .022, W, 0, 0, .685, 32)
    s_.cyl(.096, .034, G, 0, 0, .707, 32)
    s_.cyl(.1, .014, W, 0, 0, .741, 32)
    s_.cyl(.098, .03, G, 0, 0, .755, 32)
    s_.cyl(.102, .012, W, 0, 0, .785, 32)
    s_.cyl(.07, .02, W, 0, 0, .797, 32)
    s_.cyl(.016, .14, mat("#E0432F"), 0, 0, .815, 12, r2=.012)
    s_.cyl(.011, .12, W, 0, 0, .955, 12, r2=.008)
    s_.cyl(.007, .1, mat("#E0432F"), 0, 0, 1.075, 10, r2=.003)
    on(s_.mesh("stuttgart"), 1.02, .3, 0, .92)
    r = np.random.default_rng(3)
    walls, roofs = ("#F0DDBB", "#E9C07A", "#F6F4F2", "#C75B38", "#D88A4E"), ("#C24E33", "#34488A", "#C24E33", "#2E8C86", "#C24E33")
    for i, (x_, y_) in enumerate(((-1.42, .22), (-1.3, .5), (-1.52, .02), (-.62, .5), (-.6, .16), (-.82, -.02), (-1.16, 0), (-.42, .3), (.52, .3), (.7, .52), (.72, .1), (.92, 0), (1.3, .14), (1.32, .42), (1.5, .24), (1.16, -.02), (.38, .5))):
        on(P.townhouse(i % 4, walls[i % 5], roofs[i % 5], .18, .16, 1 + i % 2, 0, P.TOPS[i % 7], i % 5 > 2), x_, y_, r.uniform(-14, 14), .92)
    for i in range(130):
        x_, y_ = r.uniform(-1.9, 1.9), r.uniform(-.85, .85)
        if abs(y_ + .18 - .07 * math.sin(x_ * 2.1)) < .12:
            continue
        if (abs(x_ + .98) < .32 or abs(x_ - 1.02) < .3) and y_ > -.1:
            continue
        if .0 < y_ < .6 and .35 < abs(x_) < 1.65 and r.random() < .8:
            continue
        on(P.tree(("round", "cloud", "cone", "poplar")[i % 4], P.GREENS[i % 4], i % 7), x_, y_, 0, r.uniform(.8, 1.25))
    for i in range(18):
        x_ = r.uniform(-1.5, 1.5)
        on(P.anyone(r), x_, r.uniform(-.52, -.34), r.uniform(-90, 90), 1.0)
    shot("cities", 1760, 700, SMP, (0, -6.2, 1.5), (0, 0, .27), 1.62 / 6.2)


# ---------------------------------------------------------------- pairs
def pairs_scene():
    """two worlds side by side, the railway swings from one to the other"""
    todo = [(a, b) for a, b in itertools.permutations(range(4), 2) if wanted(f"pair-{a}{b}")]
    if not todo:
        return
    A = np.array([-1.72, 0, -.12])
    B = np.array([1.72, .3, .12])
    W = [f(turn=0) for f in Wd.WORLDS]
    matte_water()
    own = []
    for w in W:
        e = bpy.data.objects.new(w.name, None)
        bpy.context.scene.collection.objects.link(e)
        for o in w.objects:
            o.parent = e
        own.append(e)
    tr = Wd.Train()
    for a, b in todo:
        for i, (w, e) in enumerate(zip(W, own)):
            on = i in (a, b)
            for o in w.objects:
                o.hide_render = not on
            if on:
                w.C = A if i == a else B
                t = 14 if i == a else -14
                if i in (2,):
                    t = 0
                w.W = rotm(z=t)
                e.location, e.rotation_euler = w.C, (0, 0, math.radians(t))
        rails = []

        def arc(w, left):
            """from the outside over the front to the side of the partner"""
            if hasattr(w, "ring"):
                a0, a1 = (222, 322) if left else (218, 318)
                q = np.linspace(a0, a1, 60)
                rest = np.linspace(a1, a0 + 360, 160)
                f = lambda psi: (np.array([w.world(v) for v in w.ring.at(psi, w.ring.rail, .001)]), np.tile(w.W @ w.ring.N, (len(psi), 1)))
            else:
                a0, a1 = (150, 38) if left else (142, 30)
                q = np.linspace(a0, a1, 60)
                rest = np.linspace(a1, a0 - 360, 160)
                f = lambda phi: (np.array([w.world(v * (1 + Wd.RAIL_H * .4)) for v in w.loop.dir(phi)]), w.loop.dir(phi) @ w.W.T)
            rails.extend(Wd.rail(*f(rest), "loop"))
            return f(q)

        import ride
        (p0, u0), (p1, u1) = arc(W[a], True), arc(W[b], False)
        L = np.linalg.norm(p1[0] - p0[-1])
        h = ride.hermite(p0[-1], ride.tangent(p0, 1) * L * 1.35, p1[0], ride.tangent(p1, 0) * L * 1.35)
        q = ride.smooth(np.linspace(0, 1, 64))[:, None]
        m = u0[-1] * (1 - q) + u1[0] * q + np.array([0, 0, 1.0]) * np.sin(np.pi * q) * .9
        pts, ups = np.concatenate([p0, h[1:-1], p1]), np.concatenate([u0, (m / np.linalg.norm(m, axis=1, keepdims=True))[1:-1], u1])
        t = Wd.Track(pts, ups)
        rails += Wd.rail(pts, ups, "line")
        tr.place(t, (t.s[59] + t.s[59 + 63]) / 2)
        # the ring of the third world needs room on its side
        x = -.3 if a == 2 else .3 if b == 2 else 0
        shot(f"pair-{a}{b}", 1120, 620, SMP, (x, -9, .9), (x, 0, .1), 3.42 / 9)
        for o in rails:
            bpy.data.objects.remove(o)


# ---------------------------------------------------------------- sprites
def sprites():
    def clear():
        for o in list(bpy.data.objects):
            if o.type == "MESH":
                bpy.data.objects.remove(o)

    def side(name, w, h, ortho, x=0, z=.09, up=.12, smp=None):
        shot(name, w, h, smp or SMP, (x, -8, z + 8 * up), (x, 0, z), ortho=ortho)

    # train from the side
    if wanted("train"):
        clear()
        for i, k in enumerate(("end", "middle", "front")):
            obj(P.car(k), Matrix.Translation(((i - 1) * Wd.CAR, 0, 0)))
        side("train", 1200, 220, 1.17, 0, .094)
    # train from above
    for k in ("front", "middle", "end"):
        if wanted(f"top-{k}"):
            clear()
            obj(P.car(k, roof=PK))
            shot(f"top-{k}", 420, 180, SMP, (0, -.01, 6), (0, 0, 0), ortho=.392)
    if wanted("loco"):
        clear()
        obj(P.car("front"))
        side("loco", 1000, 520, .375, 0, .094)
    # wagon with a round window: a portrait looks out of it, whole and uncut
    if wanted("window"):
        clear()
        p = Part()
        M, W, D, F = mat(PK, rough=.3), mat(W_, rough=.3), mat(K_, rough=.4), mat("#C9C3D6", "metal")
        with p.at(0, 0, 0, rx=90):
            wall = rounded(1.0, .86, .05, 0, .55)
            hole = disc(.325, 0, .575)
            p.slab(wall.difference(hole), .05, M, base=0, b=.012, s=.12)
            p.slab(hole.buffer(.028).difference(hole.buffer(-.004)), .066, W, base=0, b=.008, s=.1)
            for x in (-.426, .426):
                p.slab(rounded(.078, .28, .03, x, .74), .054, mat("#1F2A52", "glass", rough=.08), base=.03, b=.004)
            p.slab(rounded(1.0, .035, .01, 0, .2), .058, W, base=.03, b=.006, s=.12)
        p.box(1.02, .2, .06, W, 0, .1, .955, b=.026, div=6)
        p.box(.42, .12, .05, D, 0, .1, 1.012, b=.014)
        p.box(.94, .14, .07, D, 0, .06, .075, b=.016)
        for x in (-.3, .3):
            p.box(.3, .16, .05, D, x, .05, .06, b=.012)
            for dx in (-.09, .09):
                with p.at(x + dx, -.03, .062, rx=90):
                    p.cyl(.062, .04, F, 0, 0, 0, 32)
                    p.cyl(.026, .012, D, 0, 0, .036, 20)
        for s in (-1, 1):
            p.box(.08, .05, .03, D, s * .53, .1, .13, b=.008)
        obj(p.mesh("window"))
        shot("window", 1000, 1000, SMP, (0, -8, 1.06), (0, 0, .54), ortho=1.1)
    # goods wagon with a plain side for a word: ends keep their shape, the middle can be stretched
    for name, c in (("wagon-0", "#FFD23F"), ("wagon-1", "#7CC6FF"), ("wagon-2", "#6FD8A8"), ("wagon-3", "#B9A2FF"), ("wagon-4", "#F6F4F2")):
        if wanted(name):
            clear()
            p = Part()
            M, D, F = mat(c, rough=.5), mat(K_, rough=.4), mat("#C9C3D6", "metal")
            p.box(1.86, .3, .055, D, 0, 0, .1, b=.014)
            p.box(1.8, .34, .42, M, 0, 0, .155, b=.035)
            for x in (-.62, .62):
                p.box(.34, .24, .05, D, x, 0, .07, b=.012)
                for dx in (-.095, .095):
                    with p.at(x + dx, -.135, .068, rx=90):
                        p.cyl(.068, .04, F, 0, 0, 0, 32)
                        p.cyl(.028, .012, D, 0, 0, .036, 20)
            for s in (-1, 1):
                p.box(.09, .06, .03, D, s * .955, 0, .12, b=.008)
            obj(p.mesh("wagon"))
            shot(name, 900, 300, SMP, (0, -8, .95), (0, 0, .287), ortho=1.98)
    # robots
    for i, (n, ps) in enumerate((("robot-wave", "wave"), ("robot-carry", "carry"), ("robot-point", "point"), ("robot-stand", "stand"))):
        if wanted(n):
            clear()
            q = P.robot(ps, bend=0)
            obj(q, Matrix.Rotation(math.radians((-14, 18, -24, 16)[i]), 4, "Z"))
            if ps == "carry":
                b = Part()
                b.box(.05, .04, .036, mat("#D9A05B", "wood"), 0, -.05, .022, b=.003)
                b.box(.051, .008, .037, mat(PK), 0, -.05, .0215, b=.002)
                obj(b.mesh("parcel"), Matrix.Rotation(math.radians(18), 4, "Z"))
            shot(n, 420, 520, SMP, (0, -2, .36), (0, -.008, .056), .062 / 2)
    # people who stand on the steps
    P.EYES = True
    for n, a in (("folk-0", (("wave", 0, 0, 1, True), ("stand", 3, 2, 4, False))), ("folk-1", (("talk", 1, 1, 3, False), ("talk", 5, 0, 0, True))), ("folk-2", (("point", 4, 3, 0, False), ("stand", 2, 0, 2, True))), ("folk-3", (("walk", 6, 2, 4, True), ("wave", 1, 1, 0, False)))):
        if wanted(n):
            clear()
            for i, (ps, t, sk, ha, lo) in enumerate(a):
                obj(P.person(ps, P.TOPS[t], P.LEGS[i * 2 % 5], sk, ha, lo, 0), Matrix.Translation(((i - .5) * .062, 0, 0)) @ Matrix.Rotation(math.radians((24, -24)[i]), 4, "Z"))
            shot(n, 420, 420, SMP, (0, -2, .3), (0, 0, .056), .066 / 2)
    if wanted("crane"):
        clear()
        obj(P.towercrane(jib=.5, h=.52, hook=.16), Matrix.Rotation(math.radians(-8), 4, "Z"))
        shot("crane", 900, 640, SMP, (0, -4, .8), (.12, 0, .33), .5 / 4)
    if wanted("bridge"):
        clear()
        bridge_scene()
        shot("bridge", 1760, 560, SMP, (0, -11, 1.5), (0, 0, .3), 1.88 / 11)


def bridge_scene():
    """a long bridge: brick arches on the left, a suspended deck on the right"""
    p = Part()
    BR, ST, W, PKM, D = mat("#B9482F", "brick", scale=22), mat("#E9D9C8", "stone"), mat(W_, rough=.3), mat(PK, rough=.35), mat("#E2B072", "wood", grain=(9, 9, 9))
    zd = .24
    d = .26
    # arches
    sh = Polygon([(-1.9, -.12), (0, -.12), (0, zd), (-1.9, zd)])
    for c in (-1.5, -.98, -.46):
        a = np.linspace(0, math.pi, 28)
        sh = sh.difference(Polygon([(c - .2, -.2)] + [(c - .2 * math.cos(t), .02 + .16 * math.sin(t)) for t in a] + [(c + .2, -.2)]))
    from shapely.geometry import MultiPolygon
    for y in (-d / 2, d / 2 - .02):
        with p.at(0, y + .02, 0, rx=90):
            p.slab(sh, .02, BR, base=0, b=.002, s=.2)
    for c in (-1.5, -.98, -.46):
        a = np.linspace(0, math.pi, 25)
        for i in range(24):
            t = (a[i] + a[i + 1]) / 2
            with p.at(c - .2 * math.cos(t), 0, .02 + .16 * math.sin(t), ry=90 - math.degrees(t) - 90 + 90):
                p.box(.03, d + .012, .0285, ST, 0, 0, -.0142, b=.002)
        p.box(.42, d - .04, .004, mat("#7E3222"), c, 0, .19, b=0)
    for c in (-1.76, -1.24, -.72, -.2):
        p.box(.11, d + .03, .36, BR, c, 0, -.12, b=.003)
        p.box(.13, d + .05, .03, ST, c, 0, -.0, b=.004)
    p.box(1.95, d + .03, .024, ST, -.95, 0, zd, b=.005)
    # suspended half
    p.box(1.95, d + .02, .026, W, .95, 0, zd, b=.006)
    for q in (.0, .98):
        x = q + .06
        for y in (-d / 2 - .01, d / 2 + .01):
            p.box(.05, .035, .86, W, x, y, -.12, b=.01)
        p.box(.052, d + .06, .035, PKM, x, 0, .7, b=.01)
        for s in (-1, 1):
            for k in range(1, 6):
                xx = x + s * k * .16
                if xx < .02 or xx > 1.9:
                    continue
                for y in (-d / 2 - .008, d / 2 + .008):
                    p.rod((x, y, .7 - k * .02), (xx, y, zd + .02), .0055, mat(PK), .0055)
    # deck, rail, people
    p.box(3.8, d - .05, .008, D, 0, 0, zd + .024, b=.001)
    for y in (-d / 2, d / 2):
        p.box(1.9, .012, .05, ST, -.95, y, zd + .024, b=.003)
        p.rod((0, y, zd + .09), (1.9, y, zd + .09), .006, W)
        for i in range(24):
            p.rod((i * .08, y, zd + .02), (i * .08, y, zd + .09), .005, W)
    obj(p.mesh("bridge"))
    x = np.linspace(-1.9, 1.9, 60)
    pt = np.column_stack([x, np.full(60, .035), np.full(60, zd + .032)])
    Wd.rail(pt, np.tile((0, 0, 1.0), (60, 1)))
    t = Wd.Track(pt, np.tile((0, 0, 1.0), (60, 1)))
    Wd.Train(3).place(t, t.length * .5)
    r = np.random.default_rng(5)
    for i in range(16):
        xx = -1.6 + i * .215 + r.uniform(-.04, .04)
        obj(P.anyone(r, bend=0), Matrix.Translation((xx, -.085, zd + .032)) @ Matrix.Rotation(r.uniform(-1.6, 1.6), 4, "Z") @ Matrix.Scale(1.05, 4))
    for i, xx in enumerate((-1.3, .45, 1.45)):
        obj(P.boat(i % 2), Matrix.Translation((xx + .2, -.42, -.1)) @ Matrix.Rotation((.1, -.2, .25)[i], 4, "Z") @ Matrix.Scale(1.3, 4))


if __name__ == "__main__":
    what, OUT, SMP = sys.argv[1], pathlib.Path(sys.argv[2]), int(sys.argv[3])
    ONLY = set(sys.argv[4].split(",")) if len(sys.argv) > 4 and sys.argv[4] != "all" else set()
    ZOOM = float(sys.argv[5]) if len(sys.argv) > 5 else 1.0
    OUT.mkdir(parents=True, exist_ok=True)
    reset()
    setup(640, 640, SMP)
    Studio()
    camera()
    if what == "rocks":
        rock_scenes()
    elif what.startswith("horizon"):
        horizon(int(what[-1]))
    elif what == "station":
        station_scene()
    elif what == "places":
        places_scene()
    elif what == "pairs":
        pairs_scene()
    elif what == "sprites":
        sprites()
