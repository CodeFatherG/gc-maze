# Reference solution sheets

The site's solution sheet must say the same things in the same places as the reference generator's sheet.
These files come from the Secret Present Box seed material (`Secret_Present_Box/05_Website_scope/maze_drawer.py`),
which is not part of this repository.

| File | How it was made |
| --- | --- |
| `sheet-seed70.json` | `python3 tools/record_reference_sheet.py maze_drawer.py 70 sheet-seed70.json`: every text (with its position, size, weight, colour and ink box), line and dot the reference `solution_sheet()` draws |
| `sheet-seed11893.json` | The same for seed 11893. The recorded drawing is pixel-identical to the released `Solution_sheet_seed11893.png` |
| `Solution_sheet_seed70.png` | `python3 maze_drawer.py --seed 70`. The recorded drawing for seed 70 is pixel-identical to it |

Colours are `[r, g, b]`. A text's `ink` is PIL's `textbbox` at its position (`null` for blank lines).

Generated 2026-12-22 with Pillow 13.0.0, manifold3d 4.0.0 and trimesh 5.2.5 (Python 3.11), using DejaVu Sans.
