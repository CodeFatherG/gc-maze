# Solution Guide

**Purpose:** Gives the Maker (and only the Maker) what they need to load, close and test the box: a solution sheet, plus a map preview that doesn't spoil the route by accident.

## Strategic classification
- Domain: supporting
- Business model: engagement
- Evolution: custom built

## Domain roles
Analysis (derives instructions from the route).

## Inbound communication
| Collaborator | Message | Type |
|---|---|---|
| Maze Design | Maze Accepted (route, exit, difficulty, stats) | event |
| Maker | Show Solution · Download Sheet · Print Sheet | command |

## Outbound communication
| Collaborator | Message | Type |
|---|---|---|
| Maker Session | Solution Sheet Ready · Solution Revealed | event |

## Ubiquitous language
| Term | Meaning in this context |
|---|---|
| Solution sheet | Printable page with the map, the route, the difficulty, the stats, the loading note, "To open" and "To close", and the licence line at the foot |
| Step | One position of drawer travel: 6 mm, or 4 mm in a dense maze. Right and left as seen from the front |
| Loading note | How to put the card in (front end under the front ears, back end pressed down until it clicks), then how far to slide the drawer sideways before inserting it, from the exit column's distance to the centre |
| To open / To close | Merged move lists. Each is set in two columns when a maze has more than 48 moves, so the sheet still prints on one page. Closing is opening reversed, with each direction inverted |
| Map preview | The on-page map, with the route hidden until revealed |

## Business decisions (rules owned here)
BR-15, BR-16

## Verification metrics
- The sheet made from the reference's seed 70 maze matches the reference's: same steps, same map.

## In the code
`src/domain/solution-guide/` (public face `index.ts`): `solution.ts` (step lists, loading note, map walls) and `sheet.ts`
(the sheet as drawing calls, and its file name). The sheet reads only `MazeForSheet` (seed, kind, exit, route,
difficulty, stats, openings) from Maze Accepted, and the label as engraved as its own `EngravedLabel` (the text, and whether it is dots to
explain) and the licence line, both passed on by Maker Session. `src/application/solution-guide/` makes the sheet (`makeSolutionSheet`);
`src/infrastructure/solution-guide/paint.ts` paints it on a canvas as a PNG.

| Event | Type |
|---|---|
| Solution Sheet Ready | `SolutionSheetReady`: the seed, the painted sheet and its `fileName` |

Solution Revealed has no code type: the page's route toggle reveals the route.
