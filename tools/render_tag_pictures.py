#!/usr/bin/env python3
"""Render the gift tag picker's pictures from the part STLs the site serves.

    python3 tools/render_tag_pictures.py

Writes site/fixed_parts/thumbs/tag-none.png and tag-under-bow.png (240 x 184 px): the top of the closed box with its ribbon
and the rosette bow, without a tag and with one. The page gives the pictures their colours
(src/presentation/components/PictureColours.tsx), so they hold only how light each spot is: the red channel is the box, the
green one the ribbon and bow, and the blue one the gift tag and the white ground. Needs numpy and Pillow (both in
sandbox/requirements.txt).
Rerun it whenever one of these STLs changes, then commit the PNGs: CI has no Python.
"""
import hashlib

import numpy as np
from PIL import Image
from PIL.PngImagePlugin import PngInfo

from render_bow_thumbnails import OUT, PARTS, ROOT, SIZE, SUPERSAMPLE, WHITE_GROUND, read_stl, render

BOX = (1, 0, 0)
RIBBON = (0, 1, 0)
TAG = (0, 0, 1)
# file, colour, whether it is turned upside down, and where it goes in the box: as in src/domain/print-kit/print-kit.ts
LID = [
    ("1_Box_top.stl", BOX, False, (-49.5, -1, 7.8)),
    ("4_Ribbon_print_upside_down.stl", RIBBON, True, (0, 50, 37)),
]
BOW = [("6_Bow_rosette.stl", RIBBON, False, (0, 50, 38.2))]
PICTURES = {
    "none": [*LID, ("5_Disc_print_flat.stl", RIBBON, False, (-8, 42, 37)), *BOW],
    "under-bow": [*LID, ("5_Gift_tag_print_face_down.stl", TAG, True, (-8, 58, 38.2)), *BOW],
}


def placed(file, upside_down, at):
    tris = read_stl(PARTS / file)
    return (tris * [1, -1, -1] if upside_down else tris) + np.array(at)


def main():
    big = (SIZE[0] * SUPERSAMPLE, SIZE[1] * SUPERSAMPLE)
    for name, files in PICTURES.items():
        parts = [(placed(file, upside_down, at), colour) for file, colour, upside_down, at in files]
        img = Image.fromarray(render(parts, elev=50, azim=-70, size=big, bg=WHITE_GROUND)).resize(SIZE, Image.LANCZOS)
        img = img.quantize(colors=64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        target = OUT / f"tag-{name}.png"
        # The files drawn, so the tests notice a picture of an older part.
        source = PngInfo()
        source.add_text("Source", " ".join(hashlib.sha256((PARTS / file).read_bytes()).hexdigest() for file, *_ in files))
        img.save(target, optimize=True, pnginfo=source)
        print(f"{target.relative_to(ROOT)}  {target.stat().st_size} bytes")


if __name__ == "__main__":
    main()
