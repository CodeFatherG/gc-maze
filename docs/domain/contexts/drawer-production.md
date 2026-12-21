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
| Acceptance suite | Drawer file named by its seed | published language |

## Ubiquitous language
| Term | Meaning in this context |
|---|---|
| Drawer | The only part that changes between mazes. It carries the card and the maze grooves |
| Box shell | The fixed box top and base the drawer moves in, with the pin that follows the grooves |
| Groove | Channel cut under the drawer for each position and opening, plus the exit channel |
| Seed label | The seed engraved behind the front panel: binary dots (default), hex or decimal |
| Fit test | One of the checks that the drawer works in the box: route clear, exit clear, walls block, no sideways escape, no second exit, no over-push, first pull clear, no lift, closed mesh |
| Released | All fit tests passed, so the drawer may be downloaded |

## Business decisions (rules owned here)
BR-11, BR-12, BR-13

## Assumptions
- The box shell used for the fit tests is the same shape as the downloadable fixed parts.

## Verification metrics
- Drawer volume is within ±0.5% of the reference (seed 70 → 17106.2 mm³; seed 11893 → 17094.1 mm³).
- Size 97.0 × 99.5 × 5.0 mm.
- Downloaded drawers pass the acceptance suite at the chosen difficulty.

## In the code
`site/drawer/` (no DOM): `drawer.js` models the drawer and box shell as the reference generator does, `stl.js` writes the
drawer file, `fit-tests.js` runs the fit tests in the reference's order, and `make-drawer.js` releases a drawer only when all
pass. The geometry kernel is manifold-3d 4.0.0 (Apache-2.0), the reference's own kernel, served from `site/vendor/manifold/`
with its licence. Downloads and the zip belong to Maker Session (BR-25, BR-26).

## Open questions
None.
