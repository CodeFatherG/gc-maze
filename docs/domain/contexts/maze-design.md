# Maze Design

**Purpose:** Turns a seed into an acceptable hidden maze that is exactly the one the reference generator would make. This is what makes every gift a fair, solvable puzzle of the difficulty the Maker chose.

## Strategic classification
- Domain: core
- Business model: engagement (the puzzle is the gift)
- Evolution: custom built (fully specified by the reference)

## Domain roles
Specification (defines the puzzle) and enforcer (the difficulty gate).

## Inbound communication
| Collaborator | Message | Type |
|---|---|---|
| Maker Session | Request Maze (seed, difficulty, search) | command |
| Reference generator | Golden mazes, maze rules | published language |

## Outbound communication
| Collaborator | Message | Type |
|---|---|---|
| Maker Session, Drawer Production, Solution Guide | Maze Accepted (seed used, openings, exit, route, stats) | event |
| Maker Session | Seed Rejected (reason) · Search Exhausted · Seed Skipped (progress) | event |

## Ubiquitous language
| Term | Meaning in this context |
|---|---|
| Seed | Whole number 0–65535 that fully determines a maze |
| Position | Where the drawer is: column (slid sideways 0–4) × row (pulled out 0–14) |
| Start | The closed position: centre column, row 0 |
| Opening / Wall | Whether the drawer can move between two neighbouring positions |
| Route | The unique path from Start to the exit |
| Exit | The last-row position whose groove leads out the back. Never the centre column |
| Move / Push-back / Turn / Dead end | Route steps; steps back in; changes of direction; positions with one opening |
| Difficulty | Minimum moves and minimum push-backs a maze must reach |
| First pull | The route's first move is a one-step pull from Start |
| Search | Trying the next seeds until one is acceptable |

## Business decisions (rules owned here)
BR-1, BR-2, BR-3, BR-4, BR-5, BR-6, BR-7, BR-8, BR-9, BR-19 (see plans/maze-generator-website/01-discovery.md)

## Assumptions
- The golden vectors cover enough seeds to prove that the result is identical to the reference.

## Verification metrics
- Every golden seed matches its exit, stats, moves and openings.
- Seeds 2 and 22 are rejected; 70 and 11893 are accepted; search from 2 lands on 70.

## Open questions
None.

## In the code
`src/maze/maze.ts` (pure, no DOM). Events as code types:

| Event | Type |
|---|---|
| Maze Accepted | `MazeAccepted`, carrying an `AcceptedMaze` |
| Seed Rejected | `SeedRejected` (`reason`: `RejectReason`) |
| Search Exhausted | `SearchExhausted` |
| Seed Skipped | no type of its own yet: the `onTry(seed)` progress callback |

A seed that isn't a whole number in range gives `InvalidSeed`. `requestMaze` returns one `MazeOutcome`.
