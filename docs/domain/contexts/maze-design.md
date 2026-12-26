# Maze Design

**Purpose:** Turns any seed into a hidden maze, sparse or dense, always the same one of each kind, and picks a seed for a difficulty. This is what makes every gift a fair, solvable puzzle of the difficulty the Maker chose.

## Strategic classification
- Domain: core
- Business model: engagement (the puzzle is the gift)
- Evolution: custom built (our own algorithm, `docs/maze-algorithm.md`)

## Domain roles
Specification (defines the puzzle) and enforcer (the difficulty).

## Inbound communication
| Collaborator | Message | Type |
|---|---|---|
| Maker Session | Request Maze (the kind, and a typed seed, or a difficulty with a random start) | command |

## Outbound communication
| Collaborator | Message | Type |
|---|---|---|
| Maker Session, Drawer Production, Solution Guide | Maze Accepted (seed used, openings, exit, route, stats) | event |
| Maker Session | No Seed Fits | event |

## Ubiquitous language
| Term | Meaning in this context |
|---|---|
| Maze kind | *Sparse*, 5 × 15 positions, or *dense*, 7 × 22. Each has its own range of moves and presets (decision 0009) |
| Seed | Whole number 0–65535 that fully determines one maze of each kind |
| Position | Where the drawer is: column (slid sideways 0–4, dense 0–6) × row (pulled out 0–14, dense 0–21) |
| Start | The closed position: centre column, row 0 |
| Opening / Wall | Whether the drawer can move between two neighbouring positions |
| Route | The unique path from Start to the exit |
| Exit | The last-row position whose groove leads out the back. Never the centre column |
| Move / Push-back / Dead end | One slide in one direction, however far; a move back in; a position with one opening |
| Place to go wrong | A position on the route, before the exit, with an opening off it. Deep when a false path from it goes on for 3 positions or more |
| Difficulty | The moves asked for, and their meaning |
| Meaning | *Close to* (within 2 moves; the default) or *at least* (that many or more) |
| Range | The fewest and most moves a difficulty can give |
| First pull | The route's first move is a pull from Start, and it reveals the seed: with one step, or two in a dense maze. True of every maze |
| Pick by difficulty | Going through the seeds from a random start, wrapping 65535 → 0, to the first whose number of moves fits the difficulty. A seed's number is known before its maze is made |

## Business decisions (rules owned here)
BR-1, BR-2, BR-3, BR-4, BR-5, BR-6, BR-7, BR-8, BR-9 (as changed by decisions 0004, 0005, 0006, 0008 and 0009), BR-19 (see plans/maze-generator-website/01-discovery.md)

## Assumptions
- Every browser does the algorithm's arithmetic the same way, so a seed gives one maze everywhere.

## Verification metrics
- All 65,536 seeds give a solvable maze of each kind that starts with a pull (of two steps or more in a dense one), and together match the recorded fingerprints.
- Every sparse maze has 18 to 48 moves, every dense one 40 to 100, and each is as hard as its moves say (the table in `docs/maze-algorithm.md`). At least 99% of seeds have a way out no other seed of the same kind has. No more than 3 sparse seeds share one.
- A typed seed is used as is (seeds 2 and 42 too). Sparse: close to Normal from 71 lands on 72; close to Hard from 70 lands on 71, and from 65535 on 3. At least 45 moves from 0 lands on 8.
- Every request some maze fits gives one. Every refused request comes with a suggestion that works.

## Open questions
None.

## In the code
`src/domain/maze-design/` (pure, no DOM; public face `index.ts`): `maze.ts` makes the maze and picks seeds,
`grid.ts` holds the two kinds and their grids, `seed-numbers.ts` gives each seed its number of moves, `row-patterns.ts` lists the
ways through a row, `routes.ts` counts and draws sparse routes, `dense-routes.ts` draws dense ones, `difficulty.ts` holds the presets,
what fits, the refusal and how hard a maze must be. It uses no other context. How it works: `docs/maze-algorithm.md`. Events as code types:

| Event | Type |
|---|---|
| Maze Accepted | `MazeAccepted`, carrying an `AcceptedMaze` |
| No Seed Fits | `NoSeedFits`, carrying a suggestion that works |

A seed that isn't a whole number in range gives `InvalidSeed`; fewer than 18 moves (dense 40) gives `InvalidDifficulty`. `requestMaze` takes a `MazeRequest` (`by: 'seed'` or `by: 'difficulty'`) and returns one `MazeOutcome`.
