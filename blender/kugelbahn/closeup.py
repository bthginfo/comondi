"""python closeup.py <station> <file.png|.npy> [width] [height] [samples] – a station through a lens, wall included"""
import sys

import parts
from lib import *
from render import at

name, out = sys.argv[1:3]
w, h, spp = [int(a) for a in (sys.argv[3:6] or (420, 400, 12))]
part_name, wall, eye, aim, focal, stop, spots = parts.shot(name)
os.environ["KB_WALL"] = wall
reset()
part = getattr(parts, "build_" + part_name)()
s = bpy.context.scene
for m in part.get("movers", {}).values():
    for o in m["objects"]:
        o.matrix_world = T(m["pivot"]) @ R("Y", part["show"]) @ T(-Vector(m["pivot"])) @ o.matrix_world
a, b = [at(part["way"], q) for q in spots]
marble(b, metal(rough=.045))
red = marble(a, lacquer(TOMATO, .16, .8))
# inlays, as on the page
for p, m, q in ((a, lacquer(WHITE, .16, .8), (28, 64)), (b, lacquer(WINE, .16, .8), (62, 15))):
    link(lathe([(RB * math.cos(x) * 1.0015, RB * math.sin(x) * 1.0015) for x in [math.asin(v) for v in (-.17, -.1, 0, .1, .17)]], 64), "inlay", m, T(p) @ R("X", q[0]) @ R("Y", q[1]))
for o in s.objects:
    if o.get("wall"):
        o.is_shadow_catcher = False
cycles(spp, int(os.environ.get("KB_THREADS", 0)))
bpy.context.view_layer.cycles.use_pass_shadow_catcher = False
s.cycles.max_bounces = 8
c = bpy.data.cameras.new("lens")
c.lens, c.sensor_width = focal, 36
c.dof.use_dof = True
c.dof.aperture_fstop = stop * .035
c.dof.focus_distance = (Vector(eye) - Vector(a)).length
cam = bpy.data.objects.new("lens", c)
s.collection.objects.link(cam)
cam.location = eye
cam.rotation_euler = (Vector(aim) - Vector(eye)).to_track_quat("-Z", "Y").to_euler()
s.camera = cam
ch = shoot(out.rsplit(".", 1)[0], w, h)
im = srgb(tone(ch["Combined"][..., :3] * GAIN))
save(im, out)
print("closeup", name, w, h)
