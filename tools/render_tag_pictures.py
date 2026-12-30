#!/usr/bin/env python3
"""Render the gift tag picker's pictures from the part STLs the site serves.

    python3 tools/render_tag_pictures.py

Writes site/fixed_parts/thumbs/tag-none.png, tag-under-bow.png and tag-hanging.png (240 x 184 px): the closed box with its
ribbon and the rosette bow, without a tag and with each. The hanging tag is seen from the right, the side it is on. The page gives the pictures their colours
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
# How a part is turned from the way it prints, as the box's x, y and z in terms of the file's.
AS_PRINTED = ((1, 0, 0), (0, 1, 0), (0, 0, 1))
UPSIDE_DOWN = ((1, 0, 0), (0, -1, 0), (0, 0, -1))
FACING_RIGHT = ((0, 0, -1), (1, 0, 0), (0, -1, 0))  # its top edge up, and its printed face away from the box
# file, colour, how it is turned, and where it goes in the box: as in src/domain/print-kit/print-kit.ts
LID = [
    ("1_Box_top.stl", BOX, AS_PRINTED, (-49.5, -1, 7.8)),
    ("4_Ribbon_print_upside_down.stl", RIBBON, UPSIDE_DOWN, (0, 50, 37)),
]
BOW = [("6_Bow_rosette.stl", RIBBON, AS_PRINTED, (0, 50, 38.2))]
PICTURES = {
    "none": [*LID, ("5_Disc_print_flat.stl", RIBBON, AS_PRINTED, (-8, 42, 37)), *BOW],
    "under-bow": [*LID, ("5_Gift_tag_print_face_down.stl", TAG, UPSIDE_DOWN, (-8, 58, 38.2)), *BOW],
    "hanging": [*LID, ("5_Tag_strap_print_lugs_up.stl", RIBBON, UPSIDE_DOWN, (0, 50, 38.2)),
                ("5_Hanging_tag_print_face_down.stl", TAG, FACING_RIGHT, (51.4, 50, 38.2)), *BOW],
}

# Where each picture is seen from, in degrees: up from level, and round from the right of the box.
FROM_ABOVE = (50, -70)
VIEWS = {"hanging": (30, -30)}


def placed(file, turned, at):
    return read_stl(PARTS / file) @ np.array(turned).T + np.array(at)


def main():
    big = (SIZE[0] * SUPERSAMPLE, SIZE[1] * SUPERSAMPLE)
    for name, files in PICTURES.items():
        parts = [(placed(file, turned, at), colour) for file, colour, turned, at in files]
        elev, azim = VIEWS.get(name, FROM_ABOVE)
        img = Image.fromarray(render(parts, elev=elev, azim=azim, size=big, bg=WHITE_GROUND)).resize(SIZE, Image.LANCZOS)
        img = img.quantize(colors=64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        target = OUT / f"tag-{name}.png"
        # The files drawn, so the tests notice a picture of an older part.
        source = PngInfo()
        source.add_text("Source", " ".join(hashlib.sha256((PARTS / file).read_bytes()).hexdigest() for file, *_ in files))
        img.save(target, optimize=True, pnginfo=source)
        print(f"{target.relative_to(ROOT)}  {target.stat().st_size} bytes")


if __name__ == "__main__":
    main()
