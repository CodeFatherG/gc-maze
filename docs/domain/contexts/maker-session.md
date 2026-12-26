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
| Maker | Compose Request (by difficulty or by seed; each clears the other) · Choose Label Style · Generate · Open Link · Download Everything · Download | command |
| Maze Design | Maze Accepted · No Seed Fits | event |
| Drawer Production | Drawer Modelled · Drawer Released · Fit Test Failed | event |
| Solution Guide | Solution Sheet Ready | event |
| Print Kit | Fixed parts, bases, bows, print notes, licence | query |

## Outbound communication
| Collaborator | Message | Type |
|---|---|---|
| Maze Design | Request Maze | command |

## Ubiquitous language
| Term | Meaning in this context |
|---|---|
| Maze request | The kind of maze, sparse at first; a typed seed, or a difficulty (preset or Custom, close to or at least); and a label style. With neither, Generate asks for one |
| Range | The moves the maze will have, shown before Generate. When no maze fits, what to ask for instead |
| Seed used | The typed seed, or the seed a pick by difficulty settled on. The Maker notes it to make the maze again |
| Shared link | The page address of the last maze made: its seed used, label style and, for a dense maze, its kind. Opening it restores them without generating. A good seed is always accepted (an unknown style becomes binary dots, and no kind or an unknown one means sparse); a bad one gets a notice and the defaults. While a maze is shown, the Maker can send its link in one action: the share menu on a phone or tablet that has one, copied otherwise |
| Full download | One zip with everything for the present: the released drawer, the solution sheet, the box parts with the chosen base, the chosen bow, the print notes for them and the licence |
| Re-engrave | Choosing another label style while a maze is shown remakes that maze's drawer. The seed, maze and map stay on screen, and the downloads are withdrawn until the new drawer passes every fit test. If that breaks, the maze stays, to try again |
| 3D view | The released drawer to turn around on the page. It shows by itself, except on a phone, where the Maker opens it and it stays open for the drawers that follow until closed. While a run goes on, the old drawer is withdrawn from it like the downloads |
| Present view | The whole present put together, to turn around in step 4: the released drawer in its box, with the base and bow picked. It loads when step 4 comes on screen, or on a phone when the Maker opens it. A slider takes it apart: the drawer slides out, then the bow, ribbon, twist pin and box top come off in turn; moving it back builds the present in the assembly order. The drawer comes straight out, through the base's pin, where a real one has to follow its maze. Another bow or base changes it and keeps the angle and how far apart it is; Reset, or a new drawer, shows it put together |
| Run | One press of Generate, or one re-engraving, through to release or failure. Only one run at a time |

## Business decisions (rules owned here)
BR-10, BR-17, BR-18, BR-24, BR-25, BR-26

## Verification metrics
- A link reopens the seed used, label style and kind of the maze it was made from, so it gives the same maze and drawer.
- Every rejection and failure message says what happened and what to do next.
- On a phone, pressing Generate brings Check your maze on screen at once, so the Maker sees the progress, then the result or the message.

## In the code
- `src/domain/maker-session/` (public face `index.ts`): `session.ts` (reading the seed, messages, the zip and print
  notes names), `link.ts` (the shared link), `run-state.ts` (what a run shows), `gift-box.ts` (what the full download
  holds), `present.ts` (the parts of the finished present, where the drawer goes among them, how it comes out, and how far apart the present is in words) and `views.ts` (its view of each event). As the gateway, its index also passes on what the page shows of the
  other contexts (label styles, presets, step lists).
- `src/application/maker-session/`: `run.ts` owns the run: Maze Design, then Drawer Production, then Solution Guide, one
  `RunOutcome` back (not exported from the index, so the page never loads the kernel). `choose-run.ts` turns a request
  into a run or a refusal; `gift-box.ts` puts the full download together.
- `src/infrastructure/maker-session/`: the maze worker (`worker/maze-worker.ts`), which only relays runs off the main
  thread, and the typed messages between it and the page (`worker/protocol.ts`: a `RunRequest` in, `WorkerMessage`s out,
  ending with a `RunOutcome`); the zip, saving and fetching files.
- The page, `src/presentation/` (`components/ShareLink.tsx` sends the link), reaches the core only through this context.

Maker Session's view of each event:

| Event | Type |
|---|---|
| Maze Accepted | `MazeAcceptedView` (plain data, with the map and the drawer's outcome) |
| No Seed Fits | `NoSeedFits` (from Maze Design; the page finds it itself, without a run) |
| Drawer Released · Fit Test Failed | `DrawerReleasedView` (with the drawer file) · `FitTestFailedView` |
| Drawer Modelled | the `phase` message |
| Solution Sheet Ready | `SolutionSheetReadyView`, the accepted maze's `sheet` (only with a released drawer) |

A failed run is `RunFailed`; a seed that isn't valid is `InvalidSeed`; fewer than 18 moves (dense 40) is `InvalidDifficulty`.
