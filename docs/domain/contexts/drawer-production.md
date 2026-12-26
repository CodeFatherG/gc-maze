# Drawer Production

Turns a maze into a printable drawer, with the seed engraved where the Recipient finds it after the first pull. It never
releases a drawer that might not fit or work.

The rules are under [Drawers](../business-rules.md#drawers).

## Sizes

Every drawer is 97.0 × 99.5 × 5.0 mm. The grooves under it follow the maze, and a pin on the floor of the base sits in them.

| | Sparse | Dense |
| --- | --- | --- |
| Groove, width × depth | 4.0 × 2.2 mm | 2.45 × 1.6 mm |
| Distance between positions | 6 mm | 4 mm |
| Pin | Round, 3.4 mm across, 1.9 mm high | Square, 1.85 mm, 1.2 mm high |

The same on every drawer:

| | Size |
| --- | --- |
| Stamp | 19 mm across, 0.4 mm deep, in the pocket's floor. The card covers it |
| Ears | A triangle over each corner of the card pocket: 5.5 mm along both walls, 0.6 mm thick, level with the drawer's top |
| Finger notches | Half-round, 9 mm radius, in the middle of each long wall, down to the pocket's floor |

A standard card is at most 0.84 mm thick, and lies flat under the ears.

## Good to know

- A drawer is tested only in a box with the pin for its own kind.
- The box used for the fit tests is a simple model, without the joints and ribbon grooves, which no drawer reaches
  ([decision 0007](../decisions/0007-the-box-snaps-together.md)). `test/downloaded-box.test.ts` checks that it matches the
  downloadable parts.
- The ears are the same on every drawer, so the tests check that they hold a card, and no fit test does.
- Without the stamp, the ears and the second finger notch, a drawer has the same shape as the reference generator's for the
  same maze. The stamp takes 56.0 mm³ away, and the second notch, less the ears, takes 46.6 mm³ (for seed 70, from 17106.2
  to 17003.6 mm³).

## In the code

| File | What it does |
| --- | --- |
| `src/domain/drawer-production/drawer.ts` | Models the drawer and the box |
| `…/stamp.ts` | Cuts the stamp |
| `…/label.ts` | How the seed reads in each label style |
| `…/fit-tests.ts` | The fit tests, in the reference generator's order |
| `…/collision.ts` | Finds where the drawer and the box touch |
| `…/stl.ts` | Writes the drawer file |
| `…/make-drawer.ts` | Makes a drawer, tests it, and gives `DrawerReleased` or `FitTestFailed` |
| `src/application/drawer-production/` | Keeps the kernel and a box for each kind ready between drawers |
| `src/infrastructure/drawer-production/engine.ts` | Loads the geometry kernel, manifold-3d, which the reference generator uses too |
