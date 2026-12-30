"""python render.py <part> look|final|cover|rest|beam|off [pixels wide] [samples]

look   quick preview on the wall colour, with the marbles at rest
final  the part without the marbles, transparent, with its shadow
rest   the two marbles where they stand in the still picture (cut out around them)
cover  what stands in front of the marbles, one grey picture per stretch of the way, and the way itself as JSON
beam   parts that move on the page, on their own (seesaw); `final` leaves them out
off    the part with its lights switched off (light tunnel)
"""
import json
import sys

import parts
from lib import *

OUT = os.environ.get("KB_OUT", "/tmp/kugelbahn")


def at(way, s):
    L = way.lengths()
    s *= L[-1]
    for i in range(1, len(L)):
        if L[i] >= s:
            f = (s - L[i - 1]) / max(1e-9, L[i] - L[i - 1])
            return way.p[i - 1].lerp(way.p[i], f)
    return way.p[-1]


def hero_marbles(part):
    if not part["rest"]:
        return []
    a, b = [at(part["way"], s) for s in part["rest"]]
    return [marble(b, metal(rough=.045)), marble(a, lacquer(TOMATO, .16, .8))]


def numbers(part, name):
    """way in shares of the picture, evenly spaced, plus where covers apply"""
    x0, x1, v0, v1 = part["frame"]
    P = resample(part["way"].p, .12)
    pts = []
    for p in P:
        x, v = screen(p)
        pts += [round((x - x0) / (x1 - x0), 4), round((v1 - v) / (v1 - v0), 4)]
    d = dict(units=round(x1 - x0, 3), ratio=round((x1 - x0) / (v1 - v0), 4), way=pts, rest=[round(s, 4) for s in part["rest"]],
             covers=[[[round(a, 4), round(b, 4)] for a, b in spans] for obj, spans in part["masks"] if spans])
    for k, m in part.get("movers", {}).items():
        px, pv = screen(m["pivot"])
        a, b = part["way"].span(k)
        d["mover"] = dict(x=round((px - x0) / (x1 - x0), 4), y=round((v1 - pv) / (v1 - v0), 4), angles=m["angles"], span=[round(a, 4), round(b, 4)])
    json.dump(d, open(f"{OUT}/{name}.json", "w"), separators=(",", ":"))


if __name__ == "__main__":
    name, mode = sys.argv[1:3]
    px = int(sys.argv[3]) if len(sys.argv) > 3 else 700
    spp = int(sys.argv[4]) if len(sys.argv) > 4 else 20
    tag = os.environ.get("KB_TAG", "")
    reset()
    parts.COVERS.clear()
    part = getattr(parts, "build_" + name)()
    x0, x1, v0, v1 = part["frame"]
    h = round(px * (v1 - v0) / (x1 - x0))
    cycles(spp, int(os.environ.get("KB_THREADS", 0)))
    camera(x0, x1, v0, v1)
    os.makedirs(OUT, exist_ok=True)
    movers = [o for m in part.get("movers", {}).values() for o in m["objects"]]
    s = bpy.context.scene
    file = f"{OUT}/{name}{tag}-{mode}"
    wall = wall_colour(h, part.get("zones"), part["wall"], v0, v1)
    if mode == "off":
        for l in part["lights"]:
            n = l["mat"].node_tree.nodes["Principled BSDF"]
            n.inputs["Emission Strength"].default_value = .35
    if mode == "look":
        hero_marbles(part)
        for m in part.get("movers", {}).values():
            for o in m["objects"]:
                o.matrix_world = T(m["pivot"]) @ R("Y", part["show"]) @ T(-Vector(m["pivot"])) @ o.matrix_world
        im = layer(shoot(file, px, h), wall)
        save(over(im, part["wall"]), file + ".png")
    elif mode == "tile":
        save(over(layer(shoot(file, px, h), wall), part["wall"]), file + ".png")
    elif mode in ("final", "off"):
        for o in movers:
            o.hide_render = True
        np.save(file + ".npy", layer(shoot(file, px, h), wall).astype(np.float32))
    elif mode == "beam":
        for o in s.objects:
            if o.type == "MESH" and o not in movers and not o.get("wall"):
                o.hide_render = True
        np.save(file + ".npy", layer(shoot(file, px, h), wall).astype(np.float32))
    elif mode == "rest":
        for m in part.get("movers", {}).values():
            for o in m["objects"]:
                o.matrix_world = T(m["pivot"]) @ R("Y", part["show"]) @ T(-Vector(m["pivot"])) @ o.matrix_world
        hero_marbles(part)
        q = [screen(at(part["way"], r)) for r in part["rest"]]
        # marbles, their shadow on the parts and on the wall
        b = (max(x0, min(a for a, _ in q) - .9), min(x1, max(a for a, _ in q) + 2.9), max(v0, min(c for _, c in q) - 2.5), min(v1, max(c for _, c in q) + .9))
        s.render.use_border = True
        s.render.use_crop_to_border = False
        s.render.border_min_x, s.render.border_max_x = (b[0] - x0) / (x1 - x0), (b[1] - x0) / (x1 - x0)
        s.render.border_min_y, s.render.border_max_y = (b[2] - v0) / (v1 - v0), (b[3] - v0) / (v1 - v0)
        np.save(file + ".npy", layer(shoot(file, px, h), wall).astype(np.float32))
        json.dump([(b[0] - x0) / (x1 - x0), (v1 - b[3]) / (v1 - v0), (b[1] - x0) / (x1 - x0), (v1 - b[2]) / (v1 - v0)], open(file + ".json", "w"))
    elif mode == "cover":
        numbers(part, name)
        white = glow("#ffffff", 1)
        s.cycles.max_bounces = 0
        s.cycles.use_denoising = False
        s.cycles.use_adaptive_sampling = False
        for o in s.objects:
            if o.type in ("MESH", "LIGHT"):
                o.hide_render = True
        for i, (objs, spans) in enumerate([*part["masks"], (parts.COVERS, [(0, 1)])]):
            if not objs:
                continue
            for o in objs:
                o.hide_render = False
                o.material_slots[0].material = white
            ch = shoot(f"{file}{i}", px, h)
            np.save(f"{file}{'C' if objs is parts.COVERS else i}.npy", ch["Combined"][..., 3].astype(np.float32))
            for o in objs:
                o.hide_render = True
    print("done", name, mode, px, h)
