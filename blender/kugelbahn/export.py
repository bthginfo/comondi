"""python export.py  – turns the finished passes into the files of the website (public/comondi/kugelbahn)"""
import glob
import json
import sys

from PIL import Image

from lib import *

IN = os.environ.get("KB_OUT", "/tmp/kugelbahn")
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../.."))
OUT = f"{ROOT}/public/comondi/kugelbahn"
CODE = f"{ROOT}/src/components/site/comondi/designs/kugelbahn/parts.json"


def load(n):
    f = f"{IN}/{n}.npy"
    return np.load(f).astype(np.float32) if os.path.exists(f) else None


def picture(name, mode, units=None):
    """finished picture from its passes; the shadow fades out over the last marble width before the edge"""
    f = f"{IN}/{name}-{mode}"
    if not os.path.exists(f + ".npy"):
        return None
    ch = read(f + ".exr")
    h, w = ch["Combined"].shape[:2]
    wall = np.broadcast_to(np.array(lin(walls[name.rstrip("0123456789")])), (h, 1, 3))
    return layer(ch, wall, fade=1.3 * w / units if units else 0).astype(np.float32)


def put(a, name, widths, q=76, aq=100):
    h, w = a.shape[:2]
    for tag, width in widths:
        size = None if width >= w else (width, round(h * width / w))
        save(a, f"{OUT}/{name}{tag}.webp", q, size, aq)
        print(f"{name}{tag}", size or (w, h), os.path.getsize(f"{OUT}/{name}{tag}.webp") // 1024, "KB")


walls = dict(start=PINK, ordnung=ROSE, schleife=TOMATO, wippe=PINK, licht=WINE, ziel=PINK, halt=TOMATO, lauf=TOMATO, rueck=TOMATO)


def turned(p, m, deg):
    """layer turned around the pivot of a moving part (degrees, against the clock)"""
    h, w = p.shape[:2]
    q = p.copy()
    q[..., :3] *= q[..., 3:]
    out = [np.asarray(Image.fromarray(q[..., i]).rotate(deg, Image.BICUBIC, center=(m["x"] * w, m["y"] * h))) for i in range(4)]
    q = np.clip(np.stack(out, -1), 0, 1)
    q[..., :3] /= np.maximum(q[..., 3:], 1e-3)
    return np.clip(q, 0, 1)


def mask(a, name, width):
    """cover as a picture that is only alpha: black with the cover in the alpha channel"""
    h, w = a.shape
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype("uint8")).resize((width, round(h * width / w)), Image.LANCZOS)
    z = Image.new("L", im.size, 0)
    Image.merge("RGBA", (z, z, z, im)).save(f"{OUT}/{name}.webp", quality=40, alpha_quality=70, method=6)
    print(name, im.size, os.path.getsize(f"{OUT}/{name}.webp") // 1024, "KB")


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    only = sys.argv[1:]
    data = json.load(open(CODE)) if os.path.exists(CODE) else {}
    for name, big, small in (("start", 1800, 1000), ("ordnung", 1200, 720), ("schleife", 1200, 720), ("wippe", 1200, 720), ("licht", 1200, 720), ("ziel", 1800, 900), ("halt", 800, 480), ("lauf", 1600, 900), ("rueck", 1600, 900)):
        if only and name not in only:
            continue
        if not os.path.exists(f"{IN}/{name}.json"):
            continue
        d = json.load(open(f"{IN}/{name}.json"))
        a = picture(name, "final", d["units"])
        if a is None:
            continue
        q = {"start": 57, "licht": 66}.get(name, 76)
        put(a, name, (("", big), ("-s", small)), q)
        for extra, as_ in (("off", "aus"), ("beam", "balken")):
            b = picture(name, extra, d["units"])
            if b is not None:
                put(b, f"{name}-{as_}", (("", big), ("-s", small)), q)
        h, w = a.shape[:2]
        d["size"] = [w, h]
        # way in whole numbers (1/5000 of the width), every second point
        p = d["way"]
        pts = [(p[i], p[i + 1]) for i in range(0, len(p), 2)]
        keep = [q for i, q in enumerate(pts) if i % 2 == 0 or i == len(pts) - 1]
        d["way"] = [round(5000 * v) for q in keep for v in (q[0], q[1] / d["ratio"])]
        masks = [load(f"{name}-cover{i}") for i in range(len(d["covers"]))]
        c = load(f"{name}-coverC")
        for i, m in enumerate(masks):
            mask(m, f"{name}-vorn{i}", min(w, 1500 if name in ("start", "ziel", "lauf", "rueck") else 900))
        if c is not None:
            mask(c, f"{name}-ringe", min(w, 1500 if name in ("start", "ziel", "lauf", "rueck") else 900))
        d["rings"] = c is not None
        r = picture(name, "rest", d["units"])
        if r is not None:
            x0, y0, x1, y1 = json.load(open(f"{IN}/{name}-rest.json"))
            X0, Y0, X1, Y1 = max(0, math.floor(x0 * w)), max(0, math.floor(y0 * h)), min(w, math.ceil(x1 * w)), min(h, math.ceil(y1 * h))
            # only what the marbles change: laid over the empty part it gives the picture with the marbles
            wall = srgb(np.array(lin(walls[name])))
            on = lambda p, bg: p[..., :3] * p[..., 3:] + bg * (1 - p[..., 3:])
            under = on(a, wall)
            if "mover" in d:
                under = on(turned(picture(name, "beam", d["units"]), d["mover"], -d["mover"]["angles"][0]), under)
            D, W = on(r, wall)[Y0:Y1, X0:X1], under[Y0:Y1, X0:X1]
            cover, F = unmix(D, W)
            gap = np.abs(D - W).max(-1, keepdims=True)
            # the beam of the seesaw is a layer of its own: its shadow differs a little all over the wall
            least, soft = (.05, .04) if "mover" in d else (.012, .02)
            cover = cover * np.clip((blur(gap, 2) - least) / soft, 0, 1)
            # the outermost pixels of a rendered cut-out are dark: leave them out and fade towards them
            yy, xx = np.mgrid[0:Y1 - Y0, 0:X1 - X0]
            rim = np.minimum(np.minimum(xx, X1 - X0 - 1 - xx), np.minimum(yy, Y1 - Y0 - 1 - yy))
            cover = cover * np.clip((rim - 3) / 8, 0, 1)[..., None]
            save(np.concatenate([F, cover], -1), f"{OUT}/{name}-ruhe.webp", 84, None, 90)
            d["still"] = [round(v, 5) for v in (X0 / w, Y0 / h, (X1 - X0) / w, (Y1 - Y0) / h)]
            print(f"{name}-ruhe", r.shape[1], r.shape[0], os.path.getsize(f"{OUT}/{name}-ruhe.webp") // 1024, "KB")
        data[name] = d
    json.dump(data, open(CODE, "w"), separators=(",", ":"))
    # sleeve of the pipe: cut out of the start, front half on its own
    for name, p in (("start", (-12.35, -2.2, -15.1)),):
        a, c = picture(name, "final"), load(f"{name}-coverC")
        if a is None or c is None:
            continue
        d = json.load(open(f"{IN}/{name}.json"))
        u = a.shape[1] / d["units"]
        x0, v1 = -13.85, -1.3
        X, Y = (p[0] - x0) * u, (v1 - screen(p)[1]) * u
        box = [round(X - u), round(Y - .5 * u), round(X + u), round(Y + .5 * u)]
        t = a[box[1]:box[3], box[0]:box[2]].copy()
        m = np.asarray(Image.fromarray(c).resize((a.shape[1], a.shape[0]), Image.BICUBIC))[box[1]:box[3], box[0]:box[2], None]
        # only the ring itself, not its shadow on the wall
        yy, xx = np.mgrid[0:t.shape[0], 0:t.shape[1]]
        e = ((xx + .5 - t.shape[1] / 2) / (.80 * u)) ** 2 + ((yy + .5 - t.shape[0] / 2) / (.445 * u)) ** 2
        solid = np.clip((t[..., 3:] - .55) / .3, 0, 1) * np.clip((1.06 - e) / .08, 0, 1)[..., None]
        ring = np.concatenate([t[..., :3], solid * t[..., 3:]], -1)
        save(ring, f"{OUT}/muffe.webp", 88)
        save(np.concatenate([t[..., :3], np.clip(m, 0, 1) * t[..., 3:]], -1), f"{OUT}/muffe-vorn.webp", 88)
        break
    # stations seen through a lens, scenes for the articles
    for f in sorted(glob.glob(f"{IN}/nahgross-*.png")):
        n = os.path.basename(f)[9:-4]
        im = Image.open(f).convert("RGB")
        for tag, width in (("", im.width), ("-s", 640)):
            t = im if width == im.width else im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
            t.save(f"{OUT}/nah-{n}{tag}.webp", quality=88, method=6)
            print("nah", n + tag, t.size, os.path.getsize(f"{OUT}/nah-{n}{tag}.webp") // 1024, "KB")
    # tiles of the puzzle
    for k, m in (("bogen", 4), ("gerade", 2)):
        for q in range(m):
            f = f"{IN}/teil{k[0]}{q}-tile.png"
            if os.path.exists(f):
                Image.open(f).convert("RGB").save(f"{OUT}/{k}-{q}.webp", quality=84, method=6)
    walls["teils"] = ROSE
    a = picture("teils", "final", 2.4)
    if a is not None:
        put(a, "schale", (("", 400),), 84)
    # single marbles with their shadow
    p = load("perlen0-final")
    if p is not None:
        u = p.shape[1] / 18.2
        for i, n in enumerate(("tomate", "pink", "wein", "rose", "gelb", "ihr", "wir")):
            cx, cy = (8.5 - 7.8 + 2.6 * i) * u, .75 * u
            t = p[int(cy - .56 * u):int(cy + 1.36 * u), int(cx - .56 * u):int(cx + 1.6 * u)].copy()
            yy, xx = np.mgrid[0:t.shape[0], 0:t.shape[1]]
            wall = np.hypot(xx - .56 * u, yy - .56 * u) > .5 * u
            # beside the ball only its shadow stays, not the light the pink wall throws back
            dark = np.clip((.62 - t[..., :3].max(-1)) / .2, 0, 1)
            rim = np.minimum(np.minimum(xx, t.shape[1] - 1 - xx), np.minimum(yy, t.shape[0] - 1 - yy)) / (.16 * u)
            t[..., 3] = np.where(wall, np.clip((t[..., 3] - .07) / .93, 0, 1) * dark * np.clip(rim, 0, 1), t[..., 3])
            save(t, f"{OUT}/perle-{n}.webp", 84)
    # marbles: 4 walls x (chrome, inlay, tomato, inlay)
    rows = [load(f"kugeln{i}-final") for i in range(4)]
    if all(r is not None for r in rows) and (not only or "kugeln" in only):
        s = 128
        rims = [(.36, .26, .32), (.13, .01, .08), (.66, .1, .04), (.86, .6, .74)]
        sheet = Image.new("RGB", (4 * s, 4 * s))
        for j, r in enumerate(rows):
            h, w = r.shape[:2]
            u = w / 8
            for i in range(4):
                cx, cy = (1 + 2 * i) * u, h / 2
                t = r[int(cy - u / 2):int(cy + u / 2), int(cx - u / 2):int(cx + u / 2)]
                rgb = np.where(t[..., 3:] > .97, t[..., :3], np.nan)
                # carry the rim outwards so that scaling never picks up the wall
                yy, xx = np.mgrid[0:t.shape[0], 0:t.shape[1]]
                c0 = (t.shape[0] - 1) / 2
                rr = np.hypot(xx - c0, yy - c0)
                k = np.minimum(1, (c0 - 1.5) / np.maximum(rr, 1e-3))
                xi = np.clip(np.round(c0 + (xx - c0) * k), 0, t.shape[1] - 1).astype(int)
                yi = np.clip(np.round(c0 + (yy - c0) * k), 0, t.shape[0] - 1).astype(int)
                rgb = np.nan_to_num(rgb[yi, xi])
                # the rim mirrors the bare wall there; a darker edge keeps the ball round in pipes and on wood
                edge = np.clip((rr / c0 - (.5, .66, .66, .66)[i]) / (.42, .34, .34, .34)[i], 0, 1)[..., None]
                rgb = rgb + (np.array(rims[i]) - rgb) * edge * edge * (3 - 2 * edge) * (.74, .5, .62, .4)[i]
                sheet.paste(Image.fromarray((rgb * 255).astype("uint8")).resize((s, s), Image.LANCZOS), (i * s, j * s))
        sheet.save(f"{OUT}/kugeln.webp", quality=90, method=6)
        print("kugeln", os.path.getsize(f"{OUT}/kugeln.webp") // 1024, "KB")
