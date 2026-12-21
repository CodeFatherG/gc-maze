#!/usr/bin/env python3
"""Render the bow picker's thumbnails from the bow STLs the site serves.

    python3 tools/render_bow_thumbnails.py

Reads site/fixed_parts/7_Bow_*.stl and writes site/fixed_parts/thumbs/bow-a.png ... bow-j.png
(240 x 184 px, the bow on its own). Needs numpy and Pillow (both in sandbox/requirements.txt).
Rerun it whenever a bow STL changes, then commit the PNGs: CI has no Python.

The shaded z-buffer renderer is a cut-down port of the box designer's zr.py
(Secret_Present_Box 06_Design_source), with the same camera and colours as its bow sheet.
"""
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PARTS = ROOT / "site" / "fixed_parts"
OUT = PARTS / "thumbs"
SIZE = (240, 184)
SUPERSAMPLE = 3  # render bigger, then shrink, for smooth edges

RED = (0.82, 0.10, 0.16)
WHITE = (0.93, 0.93, 0.95)
LEAF = (0.08, 0.42, 0.18)
HOLLY_BERRY_LIFT = 2.6  # mm the berries sit above the leaves (design source's bow sheet)

# letter -> [(stl file, colour, z lift)]
BOWS = {
    "a": [("7_Bow_A_rosette.stl", RED, 0)],
    "b": [("7_Bow_B_classic.stl", RED, 0)],
    "c": [("7_Bow_C_pompom.stl", RED, 0)],
    "d": [("7_Bow_D_flat.stl", RED, 0)],
    "e": [("7_Bow_E_curling_ribbon.stl", RED, 0)],
    "f": [("7_Bow_F_star.stl", RED, 0)],
    "g": [("7_Bow_G_big_floppy.stl", RED, 0)],
    "h": [("7_Bow_H_twisted_loops.stl", RED, 0)],
    "i": [("7_Bow_I_snowflake.stl", WHITE, 0)],
    "j": [("7_Bow_J_holly_leaves_green.stl", LEAF, 0),
          ("7_Bow_J_holly_berries_red.stl", RED, HOLLY_BERRY_LIFT)],
}


def read_stl(path):
    """Binary STL -> (n, 3, 3) float array of triangle vertices."""
    data = path.read_bytes()
    count = int.from_bytes(data[80:84], "little")
    if len(data) < 84 or len(data) != 84 + 50 * count:
        raise ValueError(f"{path.name} is not a binary STL")
    rec = np.dtype([("n", "<f4", 3), ("v", "<f4", (3, 3)), ("attr", "<u2")])
    return np.frombuffer(data, rec, count, offset=84)["v"].astype(float)


def bed_offset(tris):
    """Shift that centres x/y on the bounding box and puts the bottom on z = 0."""
    lo, hi = tris.reshape(-1, 3).min(0), tris.reshape(-1, 3).max(0)
    return np.array([(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]])


def render(parts, elev=32, azim=-70, size=SIZE, bg=255):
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
    for letter, files in BOWS.items():
        meshes = [(read_stl(PARTS / name), colour, lift) for name, colour, lift in files]
        # Every part of a bow moves with the first one (holly: berries keep their place on the leaves).
        offset = bed_offset(meshes[0][0])
        parts = [(tris - offset + [0, 0, lift], colour) for tris, colour, lift in meshes]
        img = Image.fromarray(render(parts, size=big)).resize(SIZE, Image.LANCZOS)
        img = img.quantize(colors=64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        target = OUT / f"bow-{letter}.png"
        img.save(target, optimize=True)
        print(f"{target.relative_to(ROOT)}  {target.stat().st_size} bytes")


if __name__ == "__main__":
    main()
