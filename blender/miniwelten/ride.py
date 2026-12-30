"""The ride: four worlds on one line. The camera travels with the train.

usage: ride.py wide|tall out width height samples [frames: a,b,c | from:to:step]

In the opening picture the worlds stand close together. While the camera moves to the first one they glide apart, so that
at every stop only one world is in the picture and the side of its text stays free."""
import pathlib
import sys

from kit import *
import worlds as Wd

LEG = 12  # pictures per leg; 0, 12, 24, 36, 48 are the stops (all worlds, then world 0..3)
LAST = 4 * LEG
STOPS = [0, LEG, 2 * LEG, 3 * LEG, LAST]

NEAR = np.array([(0, 0, 0), (2.62, 1.5, .34), (3.42, 5.6, 3.3), (-.12, 5.0, 2.95)])
FAR = np.array([(0, 0, 0), (5.7, 0, 0), (5.7, .3, 4.5), (0, .1, 4.6)])
TURN = (-10, 12, -4, -14)


def smooth(a):
    a = np.clip(a, 0, 1)
    return a * a * (3 - 2 * a)


def mix(a, b, q):
    return a + (b - a) * q


def hermite(p0, t0, p1, t1, n=64):
    u = np.linspace(0, 1, n)[:, None]
    return (2 * u ** 3 - 3 * u ** 2 + 1) * p0 + (u ** 3 - 2 * u ** 2 + u) * t0 + (-2 * u ** 3 + 3 * u ** 2) * p1 + (u ** 3 - u ** 2) * t1


def tangent(p, end):
    t = p[1] - p[0] if end == 0 else p[-1] - p[-2]
    return t / np.linalg.norm(t)


def line(W, q):
    """points and up vectors of the whole line, the numbers of the station points, and the remaining loops.
    q: 0 worlds close together, 1 far apart"""
    n = 60
    a0 = (mix(140, 160, q), mix(50, 20, q))
    a1 = (mix(134, 160, q), 52)
    a3 = (mix(50, 22, q), 128)
    ring = (298, mix(236, 214, q))
    arcs = [a0, a1, ring, a3]
    ends, loops = [], []
    for w, (x, y) in zip(W, arcs):
        mid = 270 if hasattr(w, "ring") else 90
        phi = np.concatenate([np.linspace(x, mid, n // 2), np.linspace(mid, y, n // 2 + 1)[1:]])
        rest = np.linspace(y, x - 360 if y < x else x + 360, 170)
        if hasattr(w, "ring"):
            f = lambda psi: (np.array([w.world(v) for v in w.ring.at(psi, w.ring.rail, .001)]), np.tile(w.W @ w.ring.N, (len(psi), 1)))
        else:
            f = lambda phi: (np.array([w.world(v * (1 + Wd.RAIL_H * .4)) for v in w.loop.dir(phi)]), w.loop.dir(phi) @ w.W.T)
        ends.append(f(phi))
        loops.append(f(rest))
    Z = np.array([0, 0, 1.0])
    P_, U_, marks = [], [], []

    def join(p0, u0, t0, p1, u1, t1, lift=.9):
        h = hermite(p0, t0, p1, t1)
        a = smooth(np.linspace(0, 1, len(h)))[:, None]
        m = u0 * (1 - a) + u1 * a + Z * np.sin(np.pi * a) * lift
        P_.append(h[1:-1])
        U_.append((m / np.linalg.norm(m, axis=1, keepdims=True))[1:-1])

    p, u = ends[0]
    start = np.array([-6.4, -2.2, -1.25])
    join(start, Z, np.array([4.6, .3, -.1]) , p[0], u[0], tangent(p, 0) * mix(2.6, 3.4, q), .3)
    for i, (p, u) in enumerate(ends):
        marks.append(sum(len(x) for x in P_) + n // 2 - 1)
        P_.append(p)
        U_.append(u)
        if i == 3:
            break
        p1, u1 = ends[i + 1]
        t0, t1 = tangent(p, 1), tangent(p1, 0)
        if i == 0:
            k0 = k1 = mix(2.1, 8.2, q)
        elif i == 1:
            t0 = t0 * (1, 1, .4) + (0, -.25 * q, 0)
            k0, k1 = mix(3.4, 5.2, q), mix(3.6, 5.2, q)
        else:
            t0 = t0 + (0, 0, -.5 * q)
            k0, k1 = mix(2.0, 5.0, q), mix(2.4, 7.4, q)
        join(p[-1], u[-1], t0 * k0, p1[0], u1[0], t1 * k1)
    pts, ups = np.concatenate(P_), np.concatenate(U_)
    return pts, ups, marks, loops


class Scene:
    def __init__(self):
        self.W = [f(turn=t) for f, t in zip(Wd.WORLDS, TURN)]
        self.hooks = []
        for w in self.W:
            e = bpy.data.objects.new(w.name, None)
            bpy.context.scene.collection.objects.link(e)
            for o in w.objects:
                o.parent = e
            self.hooks.append(e)
        self.rails, self.q = [], None
        self.train = Wd.Train()

    def spread(self, q):
        if self.q is not None and abs(q - self.q) < 1e-6:
            return
        self.q = q
        for w, e, a, b in zip(self.W, self.hooks, NEAR, FAR):
            w.C = mix(a, b, q)
            e.location = w.C
        for o in self.rails:
            me = o.data
            bpy.data.objects.remove(o)
            if me.users == 0 and me.name.startswith(("line", "loop")):
                bpy.data.meshes.remove(me)
        pts, ups, marks, loops = line(self.W, q)
        self.track = Wd.Track(pts, ups)
        self.stops = [self.track.s[m] for m in marks]
        self.rails = Wd.rail(pts, ups, "line")
        for p, u in loops:
            self.rails += Wd.rail(p, u, "loop")

    def at(self, f):
        """moves worlds, line and train to picture f"""
        self.spread(float(smooth(min(1, f / LEG))))
        i = min(3, int(f // LEG))
        a = f / LEG - i
        s = self.stops
        if i == 0:
            d = s[0] - 3.35 * (1 - smooth(a))
        else:
            d = s[i - 1] + (s[i] - s[i - 1]) * float(smooth(a) * .6 + (a * a * a * (a * (a * 6 - 15) + 10)) * .4)
        self.train.place(self.track, d)


class Shot:
    """position, target and half width (at distance 1) of the camera at every stop and on the way"""

    def __init__(self, layout):
        wide = layout == "wide"
        # opening: the group stands on the right (wide) or fills the picture (tall)
        c = np.array([-.72, 0, 1.12]) if wide else np.array([1.36, 0, 1.0])
        self.keys = [(c + (0, -10.4, .0), c, .42 if wide else .286)]
        for i, p in enumerate(FAR):
            ring = i == 2
            if wide:
                o = np.array([(-.93, -.93, -.96, -.86)[i], 0, .12 if not ring else -.02])
                self.keys.append((p + o + (-.5 if i < 2 else .35, -4.3 if not ring else -5.0, .42), p + o, .6))
            else:
                o = np.array([0, 0, .14 if not ring else 0])
                self.keys.append((p + o + (-.3 if i < 2 else .3, -4.7, .42), p + o, .335 if not ring else .39))
        self.back = [.0, 2.1, 1.5, 2.1]
        self.side = [np.zeros(3), np.array([0, 0, -.35]), np.array([.55, 0, 0]), np.array([0, 0, -.25])]

    def at(self, f):
        i = min(3, int(f // LEG))
        a = f / LEG - i
        e = float(smooth(a) * .6 + (a * a * a * (a * (a * 6 - 15) + 10)) * .4)
        (p0, t0, h0), (p1, t1, h1) = self.keys[i], self.keys[i + 1]
        hump = math.sin(math.pi * e) ** 2
        p = mix(p0, p1, e) + (self.side[i] + np.array([0, -self.back[i], 0])) * hump
        t = mix(t0, t1, e) + self.side[i] * hump
        # opening angle changes evenly to the eye
        return p, t, h0 * (h1 / h0) ** e


def frames(arg):
    if ":" in arg:
        a, b, c = map(int, arg.split(":"))
        return list(range(a, b, c))
    return [int(x) for x in arg.split(",")]


if __name__ == "__main__":
    layout, out = sys.argv[1], pathlib.Path(sys.argv[2])
    w, h, smp = map(int, sys.argv[3:6])
    todo = frames(sys.argv[6]) if len(sys.argv) > 6 else STOPS + [i for i in range(LAST + 1) if i not in STOPS]
    out.mkdir(parents=True, exist_ok=True)
    reset()
    setup(w, h, smp)
    Studio()
    S, C, cam = Scene(), Shot(layout), camera()
    for f in todo:
        g = out / f"{f:03d}.png"
        if g.exists():
            continue
        S.at(f)
        p, t, half = C.at(f)
        look(cam, p, t)
        cam.data.lens = 18 / half
        render(g)
