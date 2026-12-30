"""Finished pictures (PNG with alpha) to WebP for the website.

usage: pack.py renders public/comondi/miniwelten
renders/wide, renders/tall: the ride · renders/tt/<k>: turntables · renders/front/<k>: their large first
picture · renders/st: single pictures"""
import sys
from pathlib import Path
from PIL import Image

SRC, OUT = Path(sys.argv[1]), Path(sys.argv[2])


def save(src, dst, quality, size=None):
    if dst.exists() and dst.stat().st_mtime > src.stat().st_mtime:
        return
    im = Image.open(src).convert("RGBA")
    if size and im.size != size:
        im = im.resize(size, Image.LANCZOS)
    dst.parent.mkdir(parents=True, exist_ok=True)
    im.save(dst, "WEBP", quality=quality, alpha_quality=60, method=6)


for sub, name, quality in (("wide", "large", 68), ("tall", "small", 60)):
    for f in sorted((SRC / sub).glob("*.png")):
        # the stops stay on the screen, the pictures between them only pass by
        save(f, OUT / "fahrt" / name / f"{f.stem}.webp", quality + (10 if int(f.stem) % 12 == 0 else 0))
for k in range(4):
    for f in sorted((SRC / "tt" / str(k)).glob("*.png")):
        save(f, OUT / f"welt-{k}" / f"{int(f.stem):02d}.webp", 64)
    front = SRC / "front" / str(k) / "000.png"
    if front.exists():
        save(front, OUT / f"welt-{k}" / "front.webp", 76)
        save(front, OUT / f"world-{k}.webp", 80, (480, 480))
for f in sorted((SRC / "st").glob("*.png")):
    save(f, OUT / f"{f.stem}.webp", 80)
for d in sorted({p.parent for p in OUT.rglob("*.webp")}):
    files = list(d.glob("*.webp"))
    print(f"{d.relative_to(OUT)}: {len(files)} files, {sum(f.stat().st_size for f in files) / 1024:.0f} KB")
