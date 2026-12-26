# Maze Design

**Purpose:** Turns any seed into a hidden maze, sparse or dense, always the same one of each kind, and picks a seed for a level. This is what makes every gift a fair, solvable puzzle of the difficulty the Maker chose.

## Strategic classification
- Domain: core
- Business model: engagement (the puzzle is the gift)
- Evolution: custom built (our own algorithm, `docs/maze-algorithm.md`)

## Domain roles
Specification (defines the puzzle) and enforcer (the difficulty).

## Inbound communication
| Collaborator | Message | Type |
|---|---|---|
| Maker Session | Request Maze (the kind, and a typed seed, or a level with a random start) | command |

## Outbound communication
| Collaborator | Message | Type |
|---|---|---|
| Maker Session, Drawer Production, Solution Guide | Maze Accepted (seed used, difficulty, openings, exit, route, stats) | event |

## Ubiquitous language
| Term | Meaning in this context |
|---|---|
| Maze kind | *Sparse*, 5 × 15 positions, or *dense*, 7 × 22. Only dense has Expert (decisions 0009 and 0010) |
| Seed | Whole number 0–65535 that fully determines one maze of each kind |
| Position | Where the drawer is: column (slid sideways 0–4, dense 0–6) × row (pulled out 0–14, dense 0–21) |
| Start | The closed position: centre column, row 0 |
| Opening / Wall | Whether the drawer can move between two neighbouring positions |
| Route | The unique path from Start to the exit |
| Exit | The last-row position whose groove leads out the back. Never the centre column |
| Move / Push-back | One slide in one direction, however far, without the pull that takes the drawer out; a move back in |
| Wrong slide past a turn | A slide in a false path that goes straight on where the route turns, so the hand passes the turn without noticing |
| Difficulty | How hard a maze is to solve blind: a level, or between two levels. The seed alone decides it, so it is known before the maze is made |
| Level | Easy, Normal or Hard, and Expert for a dense maze. Equally hard in both kinds |
| First pull | The route's first move is a pull from Start, and the drawer can always come out two steps from closed, so it can reveal the whole seed label. True of every maze |
| Pick by level | Going through the seeds from a random start, wrapping 65535 → 0, to the first of the level chosen |

## Business decisions (rules owned here)
BR-1, BR-2, BR-3, BR-4, BR-5, BR-6, BR-7, BR-8, BR-9 (as changed by decisions 0004, 0005, 0008, 0009 and 0010), BR-19 (see plans/maze-generator-website/01-discovery.md)

## Assumptions
- Every browser does the algorithm's arithmetic the same way, so a seed gives one maze everywhere.

## Verification metrics
- All 65,536 seeds give a solvable maze of each kind that starts with a pull and can be pulled out two steps from closed, and together match the published fingerprints. Everyday test runs check every 32nd seed, Staging and Release all of them.
- Every maze is as hard as its seed says (the limits in `docs/maze-algorithm.md`), and no two seeds of a kind share a maze.
- A typed seed is used as is. A pick from any start gives a seed of the level asked for.

## Open questions
None.

## In the code
`src/domain/maze-design/` (pure, no DOM; public face `index.ts`): `maze.ts` makes the maze and picks seeds, `grid.ts` holds the two
kinds and their grids, `levels.ts` the levels and each seed's difficulty, `random.ts` the random numbers, `grow.ts` grows a maze and
`measure.ts` says how hard it is. The page uses the levels but never loads the code that grows and measures. It uses no other
context. How it works: `docs/maze-algorithm.md`. Events as code types:

| Event | Type |
|---|---|
| Maze Accepted | `MazeAccepted`, carrying an `AcceptedMaze` |

A seed that isn't a whole number in range gives `InvalidSeed`. `requestMaze` takes a `MazeRequest` (`by: 'seed'` or `by: 'level'`) and returns one `MazeOutcome`.
