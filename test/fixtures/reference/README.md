# Reference parts

Fixed shapes the drawer tests compare against. They come from the Secret Present Box seed material
(`Secret_Present_Box/05_Website_scope/`), which is not part of this repository.

| File | How it was made |
| --- | --- |
| `3_Card_drawer_seed70.stl` | `python3 maze_drawer.py --seed 70` (reference generator) |
| `3_Card_drawer_seed11893.stl` | `python3 maze_drawer.py --seed 11893`; byte-identical to the released `02_STL_parts/box/3_Card_drawer_seed11893.stl` |
| `3_Card_drawer_seed70_hex.stl`, `3_Card_drawer_seed11893_hex.stl` | The same two seeds with `--label hex` |
| `3_Card_drawer_seed70_decimal.stl`, `3_Card_drawer_seed11893_decimal.stl` | The same two seeds with `--label decimal` |
| `1_Box_top_glue_on.stl` | Copied from `fixed_parts/1_Box_top_glue_on.stl` |
| `mazes.json` | The mazes for those two seeds, in the format of `../golden-mazes.json`. Recorded from the site at commit 66bc7fe, when it still made the reference generator's mazes; drawers and sheets made from them match the reference files here and in `../solution/` |

Generated 2026-12-21 (the hex and decimal drawers 2026-12-22) with manifold3d 4.0.0 and trimesh 5.2.5 (Python 3.11). Each file was moved to the
origin by the generator's export, so tests put them back in the box's frame before comparing.
