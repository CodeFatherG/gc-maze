# Maze Design

**Purpose:** Turns any seed into a hidden maze, always the same one, and picks a seed for a difficulty. This is what makes every gift a fair, solvable puzzle of the difficulty the Maker chose.

## Strategic classification
- Domain: core
- Business model: engagement (the puzzle is the gift)
- Evolution: custom built (our own algorithm, `docs/maze-algorithm.md`)

## Domain roles
Specification (defines the puzzle) and enforcer (the difficulty).

## Inbound communication
| Collaborator | Message | Type |
|---|---|---|
| Maker Session | Request Maze (a typed seed, or a difficulty with a random start) | command |

## Outbound communication
| Collaborator | Message | Type |
|---|---|---|
| Maker Session, Drawer Production, Solution Guide | Maze Accepted (seed used, openings, exit, route, stats) | event |
| Maker Session | No Seed Fits | event |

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
| Difficulty | The moves and push-backs asked for, and their meaning |
| Meaning | *Close to* (within 2 moves and 1 push-back; the default) or *at least* (those numbers or more) |
| Range | The fewest and most moves and push-backs a difficulty can give |
| Size | A maze's number of moves and push-backs. Each seed has one, known before its maze is made |
| First pull | The route's first move is a one-step pull from Start. True of every maze |
| Pick by difficulty | Going through the seeds from a random start, wrapping 65535 → 0, to the first whose size fits the difficulty |

## Business decisions (rules owned here)
BR-1, BR-2, BR-3, BR-4, BR-5, BR-6, BR-7, BR-8, BR-9 (as changed by decisions 0004, 0005 and 0006), BR-19 (see plans/maze-generator-website/01-discovery.md)

## Assumptions
- Every browser does the algorithm's arithmetic the same way, so a seed gives one maze everywhere.

## Verification metrics
- All 65,536 seeds give a solvable maze that starts with a pull, and together match the recorded fingerprint.
- A typed seed is used as is (seeds 2 and 42 too). Close to Normal from 71 lands on 72; close to Hard from 70 lands on 74, and from 65535 on 1. At least Hard from 70 lands on 76.
- Every request some maze fits gives one. Every refused request comes with a suggestion that works.

## Open questions
None.

## In the code
`src/domain/maze-design/` (pure, no DOM; public face `index.ts`): `maze.ts` makes the maze and picks seeds,
`seed-numbers.ts` gives each seed its size, `routes.ts` counts and draws routes, `sizes.ts` lists the sizes there are,
for the page and the refusal. It uses no other context. How it works: `docs/maze-algorithm.md`. Events as code types:

| Event | Type |
|---|---|
| Maze Accepted | `MazeAccepted`, carrying an `AcceptedMaze` |
| No Seed Fits | `NoSeedFits`, carrying a suggestion that works |

A seed that isn't a whole number in range gives `InvalidSeed`; a difficulty below Easy gives `InvalidDifficulty`. `requestMaze` takes a `MazeRequest` (`by: 'seed'` or `by: 'difficulty'`) and returns one `MazeOutcome`.

