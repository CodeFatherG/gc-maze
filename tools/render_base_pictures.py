#!/usr/bin/env python3
"""Render the base picker's pictures from the base STLs the site serves.

    python3 tools/render_base_pictures.py

Reads site/fixed_parts/2_Box_base*.stl and writes site/fixed_parts/thumbs/base-hidden.png, base-window.png and
base-open.png (240 x 184 px): each base seen straight from below, with a sample drawer closed in it, so the picture
shows how much of the maze the solver sees. Needs numpy and Pillow (both in sandbox/requirements.txt).
Rerun it whenever a base STL changes, then commit the PNGs: CI has no Python.
"""
import numpy as np
from PIL import Image

from render_bow_thumbnails import OUT, PARTS, ROOT, SIZE, SUPERSAMPLE, read_stl, render

GREEN = (0.12, 0.42, 0.27)
YELLOW = (0.95, 0.78, 0.35)  # a contrasting drawer, as the print notes advise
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
        parts = [(read_stl(PARTS / file), GREEN), (drawer, YELLOW)]
        img = Image.fromarray(render(parts, elev=-89.9, azim=-90, size=big)).resize(SIZE, Image.LANCZOS)
        img = img.quantize(colors=64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        target = OUT / f"base-{name}.png"
        img.save(target, optimize=True)
        print(f"{target.relative_to(ROOT)}  {target.stat().st_size} bytes")


if __name__ == "__main__":
    main()
