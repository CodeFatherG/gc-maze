#!/usr/bin/env python3
"""Render the base picker's pictures from the base STLs the site serves.

    python3 tools/render_base_pictures.py

Reads site/fixed_parts/2_Box_base*.stl and writes site/fixed_parts/thumbs/base-hidden.png, base-window.png and
base-open.png (240 x 184 px): each base seen straight from below, with a sample drawer closed in it, so the picture
shows how much of the maze the solver sees. The maker's logo, engraved in the floor, is drawn darker: it is too shallow
to show in one colour. Needs numpy and Pillow (both in sandbox/requirements.txt).
Rerun it whenever a base STL changes, then commit the PNGs: CI has no Python.
"""
import hashlib

import numpy as np
from PIL import Image
from PIL.PngImagePlugin import PngInfo

from render_bow_thumbnails import OUT, PARTS, ROOT, SIZE, SUPERSAMPLE, read_stl, render

GREEN = (0.12, 0.42, 0.27)
ENGRAVED = (0.05, 0.19, 0.12)
YELLOW = (0.95, 0.78, 0.35)  # a contrasting drawer, as the print notes advise
LOGO_DEPTH = 0.4  # mm
SAMPLE_DRAWER = ROOT / "test" / "fixtures" / "reference" / "3_Card_drawer_seed70.stl"
# Both files are exported with their lowest corner at the origin. In the box, the closed drawer lies on the 2.4 mm floor;
# front to back, its panel's grip reaches 4 mm out of the box.
DRAWER_IN_BASE = (0, -4.0, 2.4)

BASES = {
    "hidden": "2_Box_base.stl",
    "window": "2_Box_base_cutout_peek.stl",
    "open": "2_Box_base_cutout_open.stl",
}


def main():
    big = (SIZE[0] * SUPERSAMPLE, SIZE[1] * SUPERSAMPLE)
    drawer = read_stl(SAMPLE_DRAWER) + np.array(DRAWER_IN_BASE)
    for name, file in BASES.items():
        base = read_stl(PARTS / file)
        # Nothing but the bottom of the engraving lies flat at its depth.
        logo = np.isclose(base[..., 2], LOGO_DEPTH, atol=1e-3).all(axis=1)
        parts = [(base[~logo], GREEN), (base[logo], ENGRAVED), (drawer, YELLOW)]
        img = Image.fromarray(render(parts, elev=-89.9, azim=-90, size=big)).resize(SIZE, Image.LANCZOS)
        img = img.quantize(colors=64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        target = OUT / f"base-{name}.png"
        # The base drawn, so the tests notice a picture of an older one.
        source = PngInfo()
        source.add_text("Source", hashlib.sha256((PARTS / file).read_bytes()).hexdigest())
        img.save(target, optimize=True, pnginfo=source)
        print(f"{target.relative_to(ROOT)}  {target.stat().st_size} bytes")


if __name__ == "__main__":
    main()
