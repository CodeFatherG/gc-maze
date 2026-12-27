#!/usr/bin/env python3
"""Render the bow picker's thumbnails from the bow STLs the site serves.

    python3 tools/render_bow_thumbnails.py

Reads site/fixed_parts/6_Bow_*.stl and writes a picture of each bow, site/fixed_parts/thumbs/bow-<id>.png
(240 x 184 px, the bow on its own). Needs numpy and Pillow (both in sandbox/requirements.txt).
Rerun it whenever a bow STL changes, then commit the PNGs: CI has no Python.

A bow that takes the ribbon colour isn't drawn in a colour: the picture holds how light each spot is, and the page colours
it (src/presentation/components/PictureColours.tsx). The green channel is the bow and the blue one the white ground.

The shaded z-buffer renderer is a cut-down port of the box designer's own renderer,
with the same camera and colours as its bow sheet.
"""
import hashlib
from pathlib import Path

import numpy as np
from PIL import Image
from PIL.PngImagePlugin import PngInfo

ROOT = Path(__file__).resolve().parent.parent
PARTS = ROOT / "site" / "fixed_parts"
OUT = PARTS / "thumbs"
SIZE = (240, 184)
SUPERSAMPLE = 3  # render bigger, then shrink, for smooth edges

RIBBON = (0, 1, 0)
WHITE_GROUND = (0, 0, 255)
RED = (0.82, 0.10, 0.16)
WHITE = (0.93, 0.93, 0.95)
LEAF = (0.08, 0.42, 0.18)
HOLLY_CAP_LIFT = 4.6  # mm above the bed the berry cap sits on the leaves' hub (hub 6.8 mm less 2.2, design source)

# bow id -> [(stl file, colour, z lift)]
BOWS = {
    "rosette": [("6_Bow_rosette.stl", RIBBON, 0)],
    "classic": [("6_Bow_classic.stl", RIBBON, 0)],
    "pompom": [("6_Bow_pompom.stl", RIBBON, 0)],
    "flat": [("6_Bow_flat.stl", RIBBON, 0)],
    "curling-ribbon": [("6_Bow_curling_ribbon.stl", RIBBON, 0)],
    "star": [("6_Bow_star.stl", RIBBON, 0)],
    "big-floppy": [("6_Bow_big_floppy.stl", RIBBON, 0)],
    "twisted-loops": [("6_Bow_twisted_loops.stl", RIBBON, 0)],
    "snowflake": [("6_Bow_snowflake.stl", WHITE, 0)],
    "holly": [("6_Bow_holly_leaves.stl", LEAF, 0),
              ("6_Bow_holly_berry_cap.stl", RED, HOLLY_CAP_LIFT)],
}


def read_stl(path):
    """Binary STL -> (n, 3, 3) float array of triangle vertices."""
    data = path.read_bytes()
    count = int.from_bytes(data[80:84], "little")
    if len(data) < 84 or len(data) != 84 + 50 * count:
        raise ValueError(f"{path.name} is not a binary STL")
    rec = np.dtype([("n", "<f4", 3), ("v", "<f4", (3, 3)), ("attr", "<u2")])
    return np.frombuffer(data, rec, count, offset=84)["v"].astype(float)


def render(parts, elev=32, azim=-70, size=SIZE, bg=(255, 255, 255)):
    w, h = size
    tri = np.concatenate([t for t, _ in parts])
    col = np.concatenate([np.repeat(np.array(c)[None], len(t), 0) for t, c in parts])
    a, e = np.radians(azim), np.radians(elev)
    f = np.array([np.cos(e) * np.cos(a), np.cos(e) * np.sin(a), np.sin(e)])  # towards the camera
    r = np.cross([0, 0, 1], f)
    r /= np.linalg.norm(r)
    u = np.cross(f, r)
    n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    nl = np.linalg.norm(n, axis=1)
    ok = nl > 1e-9
    tri, col, n = tri[ok], col[ok], n[ok] / nl[ok][:, None]
    light = 0.6 * f + 0.5 * u + 0.3 * r
    light /= np.linalg.norm(light)
    shade = 0.35 + 0.65 * np.abs(n @ light)
    p = np.stack([tri @ r, tri @ u, tri @ f], -1)
    mn = p[..., :2].reshape(-1, 2).min(0)
    mx = p[..., :2].reshape(-1, 2).max(0)
    s = 0.9 * min(w / (mx - mn)[0], h / (mx - mn)[1])
    off = (np.array([w, h]) - (mx - mn) * s) / 2
    xs = (p[..., 0] - mn[0]) * s + off[0]
    ys = h - ((p[..., 1] - mn[1]) * s + off[1])
    zs = p[..., 2]
    zbuf = np.full((h, w), -1e9)
    img = np.full((h, w, 3), bg, float)
    for i in range(len(tri)):
        x, y, z = xs[i], ys[i], zs[i]
        x0, x1 = int(max(0, np.floor(x.min()))), int(min(w - 1, np.ceil(x.max())))
        y0, y1 = int(max(0, np.floor(y.min()))), int(min(h - 1, np.ceil(y.max())))
        if x1 < x0 or y1 < y0:
            continue
        d = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2])
        if abs(d) < 1e-12:
            continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        l0 = ((y[1] - y[2]) * (gx - x[2]) + (x[2] - x[1]) * (gy - y[2])) / d
        l1 = ((y[2] - y[0]) * (gx - x[2]) + (x[0] - x[2]) * (gy - y[2])) / d
        l2 = 1 - l0 - l1
        inside = (l0 >= -1e-6) & (l1 >= -1e-6) & (l2 >= -1e-6)
        if not inside.any():
            continue
        zz = l0 * z[0] + l1 * z[1] + l2 * z[2]
        sub = zbuf[y0:y1 + 1, x0:x1 + 1]
        nearer = inside & (zz > sub)
        sub[nearer] = zz[nearer]
        img[y0:y1 + 1, x0:x1 + 1][nearer] = col[i] * 255 * shade[i]
    # Darken depth jumps to draw outlines.
    valid = zbuf > -1e8
    filled = np.where(valid, zbuf, zbuf[valid].min() - 50)
    edge = np.zeros_like(zbuf)
    edge[1:] += np.abs(np.diff(filled, axis=0)) > 1.5
    edge[:, 1:] += np.abs(np.diff(filled, axis=1)) > 1.5
    img[edge > 0] *= 0.45
    return img.clip(0, 255).astype(np.uint8)


def main():
    OUT.mkdir(exist_ok=True)
    big = (SIZE[0] * SUPERSAMPLE, SIZE[1] * SUPERSAMPLE)
    for bow_id, files in BOWS.items():
        meshes = [(read_stl(PARTS / name), colour, lift) for name, colour, lift in files]
        # Every file has its hub's centre at the origin, so holly's cap lands on the middle of its leaves.
        parts = [(tris + [0, 0, lift], colour) for tris, colour, lift in meshes]
        coloured_by_page = all(colour == RIBBON for _, colour in parts)
        ground = {"bg": WHITE_GROUND} if coloured_by_page else {}
        img = Image.fromarray(render(parts, size=big, **ground)).resize(SIZE, Image.LANCZOS)
        img = img.quantize(colors=64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        target = OUT / f"bow-{bow_id}.png"
        # The files drawn, so the tests notice a picture of an older bow.
        source = PngInfo()
        source.add_text("Source", " ".join(hashlib.sha256((PARTS / name).read_bytes()).hexdigest() for name, _, _ in files))
        img.save(target, optimize=True, pnginfo=source)
        print(f"{target.relative_to(ROOT)}  {target.stat().st_size} bytes")


if __name__ == "__main__":
    main()
