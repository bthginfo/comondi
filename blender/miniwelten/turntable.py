"""Turntable: each world turns once around, plus the places that can be chosen (JSON). usage: turntable.py world out [size samples frames step|list]
A list of pictures (3,12,27) instead of a step renders only these, e.g. the places where the world comes to rest."""
import json
import pathlib
import sys

from kit import *
import worlds as Wd
import parts as P

VIEW = dict(elev=5.0, dist=6.4, half=1.86, up=.05)


def aim(cam, yaw, v=VIEW):
    e = math.radians(v["elev"])
    d = np.array([0, -math.cos(e), math.sin(e)]) * v["dist"]
    look(cam, rotm(z=yaw) @ d + (0, 0, v["up"]), (0, 0, v["up"]))


def build(k):
    w = Wd.WORLDS[k]()
    if k == 2:
        psi = np.linspace(0, 360, 240)
        pts = w.ring.at(psi, w.ring.rail, .0)
        ups = np.tile(w.ring.N, (240, 1))
        mid, turns = 270, 1
    else:
        pts, ups = Wd.loop_curve(w, 360, 0, 240)
        mid = 90
    Wd.rail(pts, ups, closed=True)
    P3, U3 = np.concatenate([pts, pts[1:]]), np.concatenate([ups, ups[1:]])
    t = Wd.Track(P3, U3)
    tr = Wd.Train()
    s = t.length / 2
    tr.place(t, s * (270 / 360 if k == 2 else 270 / 360))
    return w


if __name__ == "__main__":
    k, out = int(sys.argv[1]), pathlib.Path(sys.argv[2])
    args = sys.argv[3:] + ["720", "24", "36", "1"][len(sys.argv) - 3:]
    size, smp, n = [int(x) for x in args[:3]]
    pictures = [int(x) for x in args[3].split(",")] if "," in args[3] else range(0, n, int(args[3]))
    out.mkdir(parents=True, exist_ok=True)
    reset()
    s = setup(size, size, smp)
    st = Studio()
    w = build(k)
    cam = camera()
    cam.data.lens = 36 / 2 / (VIEW["half"] / VIEW["dist"])
    from bpy_extras.object_utils import world_to_camera_view
    places = {}
    for key, (la, lo, h) in w.places.items():
        d = direction(la, lo)
        rows = []
        for i in range(n):
            aim(cam, 360 * i / n)
            bpy.context.view_layer.update()
            q = world_to_camera_view(s, cam, Vector(d * (1 + h)))
            c = np.array(cam.matrix_world.translation)
            facing = float(d @ ((c - d) / np.linalg.norm(c - d)))
            rows.append([round(q.x, 4), round(1 - q.y, 4), round(facing, 3)])
        places[key] = rows
    (out / "places.json").write_text(json.dumps(places))
    (out / "spots.json").write_text(json.dumps({k_: [v[0], v[1], v[2]] for k_, v in w.places.items()}))
    print("faces", sum(len(o.data.polygons) for o in bpy.data.objects if o.type == "MESH"), "objects", len(bpy.data.objects))
    for i in pictures:
        f = out / f"{i:03d}.png"
        if f.exists():
            continue
        aim(cam, 360 * i / n)
        st.aim(360 * i / n)
        render(f)
