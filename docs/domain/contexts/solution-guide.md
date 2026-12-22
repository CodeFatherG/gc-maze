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
| Maze Design | Maze Accepted (route, exit, stats) | event |
| Maker | Show Solution · Download Sheet · Print Sheet | command |

## Outbound communication
| Collaborator | Message | Type |
|---|---|---|
| Maker Session | Solution Sheet Ready · Solution Revealed | event |

## Ubiquitous language
| Term | Meaning in this context |
|---|---|
| Solution sheet | Printable page with the map, the route, the stats, the loading note, "To open" and "To close" |
| Step | 6 mm of drawer travel. Right and left as seen from the front |
| Loading note | How far to slide the drawer sideways before inserting it, from the exit column's distance to the centre |
| To open / To close | Merged move lists. Closing is opening reversed, with each direction inverted |
| Map preview | The on-page map, with the route hidden until revealed |

## Business decisions (rules owned here)
BR-15, BR-16

## Verification metrics
- The sheet made from the reference's seed 70 maze matches the reference's: same steps, same map.

## In the code
`src/solution/`: `solution.ts` (step lists, loading note, map walls), `sheet.ts` (the sheet as drawing calls) and `paint.ts`
(the PNG). The sheet reads only `MazeForSheet` (seed, exit, route, stats, openings) from Maze Accepted.

Solution Sheet Ready and Solution Revealed have no code type yet: the sheet travels as one of a released drawer's files, and
the page's route toggle reveals it (follow-up #22).
