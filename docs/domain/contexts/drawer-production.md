# Drawer Production

**Purpose:** Turns an accepted maze into a printable drawer that is guaranteed to fit and work in the fixed box, with the seed engraved where the Recipient finds it after the first pull. It never releases a drawer that might fail in the hand.

## Strategic classification
- Domain: core
- Business model: engagement (trust that the gift works)
- Evolution: custom built

## Domain roles
Execution (makes the drawer) and enforcer (the fit-test gate).

## Inbound communication
| Collaborator | Message | Type |
|---|---|---|
| Maze Design | Maze Accepted | event |
| Maker Session | Label style chosen | information |
| Reference generator | Drawer and box shape, label styles, fit tests | conformist |

## Outbound communication
| Collaborator | Message | Type |
|---|---|---|
| Maker Session | Drawer Modelled · Fit Testing Started (progress) | event |
| Maker Session | Drawer Released (test summary, walls blocked) · Fit Test Failed (which test) | event |
| Acceptance suite | Drawer file named by its kind of maze and seed | published language |

## Ubiquitous language
| Term | Meaning in this context |
|---|---|
| Drawer | The only part that changes between mazes. It carries the card and the maze grooves |
| Box shell | The fixed box top and base the drawer moves in, with the pin that follows the grooves |
| Groove | Channel cut under the drawer for each position and opening, plus the exit channel: 4.0 × 2.2 mm, 6 mm apart, or 2.45 × 1.6 mm, 4 mm apart, in a dense drawer |
| Pin | What follows the grooves, on the floor of the base: round, 3.4 mm across and 1.9 mm high, or 1.85 mm square and 1.2 mm high for dense drawers |
| Seed label | The seed engraved behind the front panel: binary dots (default), hex or decimal |
| Stamp | The PapaG logo, engraved upright in the middle of the card pocket's floor: 19 mm across, 0.4 mm deep. The card covers it. The same on every drawer |
| Ear | A small right-angled triangle over each corner of the card pocket: 5.5 mm along both walls, 0.6 mm thick, level with the drawer's top. The four hold the card in when the box is turned over. The same on every drawer |
| Finger notch | A half-round opening, 9 mm radius, in the middle of each long wall, down to the pocket's floor, to lift the card out by |
| Fit test | One of the checks that the drawer works in the box: route clear, exit clear, walls block, no sideways escape, no second exit, no over-push, first pull clear, no lift, closed mesh |
| Released | All fit tests passed, so the drawer may be downloaded |

## Business decisions (rules owned here)
BR-11, BR-12, BR-13, BR-28, BR-30

## Assumptions
- The box shell used for the fit tests is the same shape as the downloadable box top and base wherever a drawer can reach. The model leaves out the box's joints and ribbon grooves, which are out of the drawer's reach (decision 0007). `test/downloaded-box.test.ts` checks this and fits drawers in the downloadable parts.

## Verification metrics
- Apart from the stamp, the ears and the second finger notch, a drawer made from the reference's own maze has the shape of the recorded reference drawers. The stamp takes 56.0 mm³, and the second notch less the ears 46.6 mm³ (seed 70: 17106.2 → 17003.6 mm³).
- A standard card is held by two opposite ears, at least 0.8 mm² each, wherever it slides or turns. The thickest standard card (0.84 mm) lies flat under them. The ears are the same on every drawer, so the tests check this and no fit test does.
- A drawer is tested only in a box with the pin for its own kind. All 56 walls of a sparse maze block, and all 126 of a dense one.
- At least 0.6 mm of floor is left where a groove runs under the stamp.
- Size 97.0 × 99.5 × 5.0 mm, for either kind.
- Downloaded drawers pass the acceptance suite at the chosen difficulty (a typed seed's drawer: at its own stats).

## In the code
`src/domain/drawer-production/` (no DOM; public face `index.ts`): `drawer.ts` models the drawer and box shell as the
reference generator does, `stamp.ts` cuts the maker's stamp, `label.ts` says how the seed reads in each label style,
`stl.ts` writes the drawer file, `fit-tests.ts` runs the fit tests in the reference's order, and `make-drawer.ts`
releases a drawer only when all pass and names its file (`drawerFileName`, BR-18). `src/application/drawer-production/` keeps the kernel and a box for each kind ready between
drawers (`warmUpDrawers`, `releaseDrawer`). `src/infrastructure/drawer-production/engine.ts` loads the geometry kernel,
manifold-3d 4.0.0 (Apache-2.0), the reference's own kernel, served from `site/vendor/manifold/` with its licence. Only
this context uses the kernel. Downloads and the zip belong to Maker Session (BR-25, BR-26).

The drawer reads only `MazeForDrawer` (seed, kind, exit, route, openings) from Maze Accepted. Events as code types:

| Event | Type |
|---|---|
| Drawer Released | `DrawerReleased`, with the drawer file and its `fileName` (`src/domain/drawer-production/make-drawer.ts`) |
| Fit Test Failed | `FitTestFailed`, naming a `FitTestName` |
| Drawer Modelled · Fit Testing Started | the `onPhase` calls, sent on to the page as the worker's `phase` message (`RunPhase`: `'modelling'`, `'testing'`) |

## Open questions
None.
