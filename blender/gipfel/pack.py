"""Turns the renders into the files of the page.

    python pack.py still <folder of the PNGs> <public/comondi/gipfel> <sizes.ts>
    python pack.py ride  <folder with large/ and small/> <public/comondi/gipfel/aufstieg>

Single objects keep their transparent ground and are cut to size; views get a sky. Every still is written twice (full
and half width); sizes.ts tells the page how large they are.
"""
import os
import sys

import numpy as np
from PIL import Image

# sky above and at the horizon
SKY = {
    "morgen": ("#b9d0ea", "#eaf1f8"),
    "tag": ("#a9c6e6", "#e6eff8"),
    "spaet": ("#a7b9e0", "#ffe3cf"),
    "gluehen": ("#8f6fb8", "#ffb79a"),
    "abend": ("#4b6399", "#d9b3cf"),
    "nacht": ("#1f3462", "#6d86bd"),
}
# width of the pictures without a sky; "karte" keeps its frame, because the page places labels on it
CLEAR = {
    "berg": 1480, "flanke": 1400, "karte": 1500, "gipfel": 1320, "ziege": 760, "wolke-a": 640, "wolke-b": 640,
    "ort-weg": 1040, "ort-wand": 960, "ort-grat": 1200, "ort-warte": 960, "wegweiser": 900,
}
FRAME = ("karte",)
# objects on a floor of their own: the shadow runs out before the picture ends
FLOOR = ("berg", "flanke", "karte", "ort-weg", "ort-wand", "ort-grat", "ort-warte")
LIGHT = {
    "nah-warte": "nacht", "zelt": "nacht", "fernrohr": "abend", "huette": "abend", "lager-5": "spaet",
    "nah-grat": "spaet", "rast": "spaet", "lager-6": "gluehen", "bruecke": "gluehen", "magazin": "spaet",
    "lager-1": "morgen", "schilder": "morgen", "tisch": "morgen",
}


def rgb(h):
    return np.array([int(h[i : i + 2], 16) for i in (1, 3, 5)], float)


def brand(im):
    """The film look of the renderer takes the strength out of the pink; the trail gets the pink of the page back."""
    a = np.asarray(im).astype(float) / 255
    c = a[..., :3]
    hi, lo = c.max(-1), c.min(-1)
    d = np.maximum(hi - lo, 1e-5)
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    # hue in degrees for colours whose strongest channel is red
    hue = np.where(hi == r, ((g - b) / d) % 6, 3) * 60
    near = np.clip(1 - np.abs(hue - 334) / 20, 0, 1) * np.clip((d / np.maximum(hi, 1e-5) - 0.38) / 0.2, 0, 1)
    k = (0.62 * np.minimum(near * 1.6, 1))[..., None]
    mean = hi[..., None]
    strong = mean - (mean - c) * np.array([1.0, 1.34, 1.02])
    strong = strong * np.array([1.05, 1.0, 1.0])
    a[..., :3] = np.clip(c * (1 - k) + strong * k, 0, 1)
    return Image.fromarray((a * 255).round().astype(np.uint8), "RGBA")


def clean(im):
    """removes the last grains of the shadow"""
    a = np.asarray(im).astype(float)
    al = a[..., 3]
    a[..., 3] = np.where(al < 9, 0, np.clip((al - 9) * 255 / 246, 0, 255))
    return Image.fromarray(a.astype(np.uint8), "RGBA")


def floor(im):
    """the soft shadow fades towards the border of the picture"""
    a = np.asarray(im).astype(float)
    h, w = a.shape[:2]
    y, x = np.mgrid[0:h, 0:w]
    edge = np.minimum(np.minimum(x / (0.1 * w), (w - 1 - x) / (0.1 * w)), (h - 1 - y) / (0.1 * h))
    edge = np.clip(edge, 0, 1)
    edge = edge * edge * (3 - 2 * edge)
    solid = np.clip((a[..., 3] - 185) / 45, 0, 1)
    a[..., 3] *= solid + (1 - solid) * edge
    a[..., 3] = np.where(a[..., 3] < 150, np.clip(a[..., 3] - 7, 0, 255) * 150 / 143, a[..., 3])  # no edge where it is cut
    return Image.fromarray(a.astype(np.uint8), "RGBA")


def sky(im, name):
    top, low = map(rgb, SKY[name])
    h, w = im.height, im.width
    t = np.linspace(0, 1, h)[:, None] ** 0.9
    g = (top * (1 - t) + low * t)[:, None, :] * np.ones((1, w, 1))
    g += np.random.default_rng(1).normal(0, 0.7, (h, w, 1))  # against bands
    a = np.asarray(im).astype(float)
    k = a[..., 3:] / 255
    return Image.fromarray(np.clip(a[..., :3] * k + g * (1 - k), 0, 255).astype(np.uint8), "RGB")


def write(im, path, limit, q=80):
    while True:
        im.save(path, "WEBP", quality=q, method=6, alpha_quality=88)
        if os.path.getsize(path) < limit or q <= 56:
            return q
        q -= 4


def still(src, dst, table):
    os.makedirs(dst, exist_ok=True)
    lines = []
    for f in sorted(os.listdir(src)):
        n = f[:-4]
        if not f.endswith(".png"):
            continue
        im = brand(Image.open(f"{src}/{f}").convert("RGBA"))
        if n in CLEAR:
            im = clean(im)
            if n in FLOOR:
                im = floor(im)
            if n not in FRAME:
                im = im.crop(im.getchannel("A").point(lambda v: 255 if v > (3 if n in FLOOR else 20) else 0).getbbox())
            if im.width > CLEAR[n]:
                im = im.resize((CLEAR[n], round(im.height * CLEAR[n] / im.width)), Image.LANCZOS)
        else:
            im = sky(im, LIGHT.get(n, "tag"))
        q = write(im, f"{dst}/{n}.webp", 250_000)
        half = im.resize((im.width // 2, round(im.height * (im.width // 2) / im.width)), Image.LANCZOS)
        write(half, f"{dst}/{n}-s.webp", 90_000)
        lines.append(f'  "{n}": [{im.width}, {im.height}],')
        print(n, im.size, os.path.getsize(f"{dst}/{n}.webp") // 1024, "KB q", q)
    with open(table, "w") as out:
        out.write("/* Written by blender/gipfel/pack.py: width and height of the stills. */\nexport const sizes = {\n")
        out.write("\n".join(lines) + "\n} as const;\n")


def ride(src, dst):
    for size, q, frame in (("large", 72, (1280, 800)), ("small", 68, (660, 780))):
        os.makedirs(f"{dst}/{size}", exist_ok=True)
        total = 0
        for f in sorted(os.listdir(f"{src}/{size}")):
            im = clean(brand(Image.open(f"{src}/{size}/{f}").convert("RGBA")))
            if im.size != frame:  # pictures on the way between two stops may be rendered smaller (ZOOM)
                im = im.resize(frame, Image.LANCZOS)
            to = f"{dst}/{size}/{f[:-4]}.webp"
            im.save(to, "WEBP", quality=q, method=6, alpha_quality=70)
            total += os.path.getsize(to)
        print(size, total // 1024, "KB")


if __name__ == "__main__":
    dict(still=still, ride=ride)[sys.argv[1]](*sys.argv[2:])
