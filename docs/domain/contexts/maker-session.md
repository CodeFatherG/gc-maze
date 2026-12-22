# Maker Session

**Purpose:** Lets the Maker ask for a maze, see progress, understand any rejection in plain words, share or reopen a request through a link, and leave with correctly named files.

## Strategic classification
- Domain: supporting
- Business model: engagement
- Evolution: product (standard interaction patterns)

## Domain roles
Gateway (between the Maker and the core).

## Inbound communication
| Collaborator | Message | Type |
|---|---|---|
| Maker | Compose Request (by difficulty or by seed; each clears the other) · Generate · Open Link · Download | command |
| Maze Design | Maze Accepted · Seed Skipped · No Seed Fits | event |
| Drawer Production | Drawer Modelled · Drawer Released · Fit Test Failed | event |
| Solution Guide | Solution Sheet Ready | event |
| Print Kit | Fixed parts, bows, print notes | query |

## Outbound communication
| Collaborator | Message | Type |
|---|---|---|
| Maze Design | Request Maze | command |

## Ubiquitous language
| Term | Meaning in this context |
|---|---|
| Maze request | A typed seed, or a difficulty (preset or Custom) with or without a first pull; and a label style. With neither, Generate asks for one |
| Seed used | The typed seed, or the seed a pick by difficulty settled on. The Maker notes it to make the maze again |
| Shared link | A link that restores a maze request without generating |
| Run | One press of Generate through to release or failure. Only one run at a time |

## Business decisions (rules owned here)
BR-10, BR-17, BR-18, BR-24, BR-25, BR-26

## Verification metrics
- A link reopens the same request. The same request gives the same maze.
- Every rejection and failure message says what happened and what to do next.

## In the code
`src/session/session.ts` (reading the seed, messages, file names), `src/download/zip.ts`, the page in `src/` and the maze
worker (`src/worker/`). The page and the worker exchange only the typed messages in `src/worker/protocol.ts`: a `RunRequest`
in, `WorkerMessage`s out, ending with a `RunOutcome`. Maker Session's view of each event:

| Event | Type |
|---|---|
| Maze Accepted | `MazeAcceptedView` (plain data, with the map and the drawer's outcome) |
| No Seed Fits | `NoSeedFits` (from Maze Design) |
| Drawer Released · Fit Test Failed | `DrawerReleasedView` · `FitTestFailedView` |
| Seed Skipped · Drawer Modelled | the `progress` and `phase` messages |
| Solution Sheet Ready | no type of its own yet (follow-up #22) |

A failed run is `RunFailed`; a seed that isn't valid is `InvalidSeed`; a difficulty below Easy is `InvalidDifficulty`.
