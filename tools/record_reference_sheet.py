#!/usr/bin/env python3
"""Record every drawing call the reference generator's solution_sheet() makes, as JSON.

The site's solution sheet must say the same things in the same places as the reference sheet. Fonts
differ between browsers and PIL, so the tests compare drawing calls (text, position, size, colour,
lines, dot) rather than pixels, plus each text's ink box in the reference image.

    python3 tools/record_reference_sheet.py <reference generator script> <seed> <out.json> [<out.png>]
"""
import importlib.util
import json
import sys
import tempfile

from PIL import ImageColor, ImageDraw


def rgb(fill):
    return list(ImageColor.getrgb(fill)) if isinstance(fill, str) else list(fill)


def main(argv):
    gen_path, seed, out_json = argv[0], int(argv[1]), argv[2]
    tmp = tempfile.TemporaryDirectory()
    out_png = argv[3] if len(argv) > 3 else f"{tmp.name}/sheet.png"
    spec = importlib.util.spec_from_file_location("reference_generator", gen_path)
    md = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(md)

    ops = []
    Base = ImageDraw.ImageDraw

    class Recorder(Base):
        def text(self, xy, text, font=None, fill=None, **kw):
            ink = self.textbbox(xy, text, font=font) if text.strip() else None
            ops.append({"op": "text", "x": xy[0], "y": xy[1], "text": text, "size": font.size,
                        "bold": "Bold" in (getattr(font, "path", "") or ""), "fill": rgb(fill),
                        "ink": list(ink) if ink else None})
            return super().text(xy, text, font=font, fill=fill, **kw)

        def line(self, xy, fill=None, width=0, joint=None):
            ops.append({"op": "line", "points": [[float(p[0]), float(p[1])] for p in xy], "fill": rgb(fill),
                        "width": width, "joint": joint})
            return super().line(xy, fill=fill, width=width, joint=joint)

        def ellipse(self, xy, fill=None, **kw):
            ops.append({"op": "ellipse", "box": [float(v) for v in xy], "fill": rgb(fill)})
            return super().ellipse(xy, fill=fill, **kw)

    ImageDraw.ImageDraw = Recorder
    ImageDraw.Draw = lambda im, mode=None: Recorder(im, mode)

    maze = md.make_maze(seed)
    maze["label"] = "binary"
    md.solution_sheet(maze, out_png)

    from PIL import Image
    width, height = Image.open(out_png).size
    with open(out_json, "w") as f:
        json.dump({"seed": seed, "width": width, "height": height, "ops": ops}, f, indent=1)
        f.write("\n")


if __name__ == "__main__":
    main(sys.argv[1:])
