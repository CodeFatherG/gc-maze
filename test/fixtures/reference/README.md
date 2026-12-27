# Reference parts

Fixed shapes the drawer tests compare against. They were made by the reference generator, which is not part of this
repository. The drawers are plain: they have no maker's stamp and no ears to hold the
card, and only one finger notch.

| File | How it was made |
| --- | --- |
| `3_Card_drawer_seed70.stl` | The reference generator, seed 70 |
| `3_Card_drawer_seed11893.stl` | The reference generator, seed 11893; byte-identical to the drawer released with the box |
| `3_Card_drawer_seed70_hex.stl`, `3_Card_drawer_seed11893_hex.stl` | The same two seeds with hex labels |
| `3_Card_drawer_seed70_decimal.stl`, `3_Card_drawer_seed11893_decimal.stl` | The same two seeds with decimal labels |
| `mazes.json` | The mazes for those two seeds, in the format of `../golden-mazes.json`. Recorded from the site at commit 66bc7fe, when it still made the reference generator's mazes; drawers and sheets made from them match the reference files here and in `../solution/` |

Generated 2026-12-21 (the hex and decimal drawers 2026-12-22) with manifold3d 4.0.0 and trimesh 5.2.5 (Python 3.11). Each file was moved to the
origin by the generator's export, so tests put them back in the box's frame before comparing.
