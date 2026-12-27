# Reference solution sheets

The site's solution sheet must say the same things in the same places as the reference generator's sheet.
These files come from the reference generator, which is not part of this repository.

| File | How it was made |
| --- | --- |
| `sheet-seed70.json` | `tools/record_reference_sheet.py` run on the reference generator for seed 70: every text (with its position, size, weight, colour and ink box), line and dot the reference `solution_sheet()` draws |
| `sheet-seed11893.json` | The same for seed 11893. |
| `Solution_sheet_seed70.png` | The reference generator, seed 70, before its loading note told the Maker about the ears. The tests compare only its map |

Colours are `[r, g, b]`. A text's `ink` is PIL's `textbbox` at its position (`null` for blank lines).

The title line in both JSON files is the site's own, "Gift Card Slide & Seek: solution (seed N)": its text was changed
and its ink box measured again with the same Pillow and font, so the sheet carries the product's name. Everything else is
as recorded.

The loading note and the lines below it were recorded again on 2026-12-23, from the reference generator's update that adds
the ears.

Generated 2026-12-22 with Pillow 13.0.0, manifold3d 4.0.0 and trimesh 5.2.5 (Python 3.11), using DejaVu Sans.
