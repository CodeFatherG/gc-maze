#!/usr/bin/env python3
"""Render the base picker's pictures from the base STLs the site serves.

    python3 tools/render_base_pictures.py

Reads site/fixed_parts/2_Box_base*.stl and writes site/fixed_parts/thumbs/base-hidden.png, base-window.png and
base-open.png, and the same with -dense for the bases of dense mazes (240 x 184 px): each base seen straight from below, with a sample drawer of its own kind closed in it, so the picture
shows how much of the maze the solver sees. The maker's logo, engraved in the floor, is drawn darker: it is too shallow
to show in one colour. The page gives the pictures their colours (src/presentation/components/PictureColours.tsx), so they
hold only how light each spot is: the red channel is the base, the green one the sample drawer and the blue one the white
ground. Needs numpy and Pillow (both in sandbox/requirements.txt).
Rerun it whenever a base STL changes, then commit the PNGs: CI has no Python.
"""
import hashlib

import numpy as np
from PIL import Image
from PIL.PngImagePlugin import PngInfo

from render_bow_thumbnails import OUT, PARTS, ROOT, SIZE, SUPERSAMPLE, WHITE_GROUND, read_stl, render

BASE = (1, 0, 0)
ENGRAVED = (0.45, 0, 0)
DRAWER = (0, 1, 0)
LOGO_DEPTH = 0.4  # mm
SPARSE_DRAWER = ROOT / "test" / "fixtures" / "reference" / "3_Card_drawer_seed70.stl"
# The drawer the site makes for dense seed 70. Any dense drawer would do: the pictures only show how much of a maze is seen.
DENSE_DRAWER = ROOT / "tools" / "samples" / "dense-drawer-seed70.stl"
# Both files are exported with their lowest corner at the origin. In the box, the closed drawer lies on the 2.4 mm floor;
# front to back, its panel's grip reaches 4 mm out of the box.
DRAWER_IN_BASE = (0, -4.0, 2.4)

BASES = {
    "hidden": ("2_Box_base.stl", SPARSE_DRAWER),
    "window": ("2_Box_base_cutout_peek.stl", SPARSE_DRAWER),
    "open": ("2_Box_base_cutout_open.stl", SPARSE_DRAWER),
    "hidden-dense": ("2_Box_base_dense.stl", DENSE_DRAWER),
    "window-dense": ("2_Box_base_cutout_peek_dense.stl", DENSE_DRAWER),
    "open-dense": ("2_Box_base_cutout_open_dense.stl", DENSE_DRAWER),
}


def main():
    big = (SIZE[0] * SUPERSAMPLE, SIZE[1] * SUPERSAMPLE)
    for name, (file, sample) in BASES.items():
        drawer = read_stl(sample) + np.array(DRAWER_IN_BASE)
        base = read_stl(PARTS / file)
        # Nothing but the bottom of the engraving lies flat at its depth.
        logo = np.isclose(base[..., 2], LOGO_DEPTH, atol=1e-3).all(axis=1)
        parts = [(base[~logo], BASE), (base[logo], ENGRAVED), (drawer, DRAWER)]
        img = Image.fromarray(render(parts, elev=-89.9, azim=-90, size=big, bg=WHITE_GROUND)).resize(SIZE, Image.LANCZOS)
        img = img.quantize(colors=64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        target = OUT / f"base-{name}.png"
        # The base drawn, so the tests notice a picture of an older one.
        source = PngInfo()
        source.add_text("Source", hashlib.sha256((PARTS / file).read_bytes()).hexdigest())
        img.save(target, optimize=True, pnginfo=source)
        print(f"{target.relative_to(ROOT)}  {target.stat().st_size} bytes")


if __name__ == "__main__":
    main()
