# Model: Gift Card Slide & Seek website

## Contexts touched

| Context | Classification | Purpose | Rules owned |
|---|---|---|---|
| **Maze Design** | Core | Turns any seed into a hidden maze with the site's own algorithm: layout, exit, stats, pick by difficulty. | BR-1, BR-2, BR-3, BR-4, BR-5, BR-6, BR-7, BR-8, BR-9, BR-19 |
| **Drawer Production** | Core | Turns an accepted maze into a drawer that is guaranteed to fit the fixed box, with the seed engraved, and releases it only when every fit test passes. | BR-11, BR-12, BR-13 |
| **Solution Guide** | Supporting | Tells the Maker (never the Recipient) how to load, close and open the box: the solution sheet and the map preview. | BR-15, BR-16 |
| **Maker Session** | Supporting | The Maker's request, progress, results and shareable link. It explains refusals in plain language and names the files. | BR-10, BR-17, BR-18, BR-24, BR-25, BR-26 |
| **Print Kit** | Generic | The parts that never change (box, three bases, ribbon, twist pin, ten bows) and how to print and assemble them. | BR-14, BR-23, BR-27 |
| *(product-wide)* | | Privacy, free hosting, speed | BR-20, BR-21, BR-22 |

Why two core contexts: **Maze Design** is where the puzzle (and its difficulty) lives, a different language
of positions, routes and push-backs. **Drawer Production** is where the physical guarantee lives, a different
language of walls, grooves, pins and fit. They change for different reasons. For example, a new label style changes only the drawer.

## Message flows

### Generate a maze (happy path, pick by difficulty)

```mermaid
sequenceDiagram
  actor Maker
  participant MS as Maker Session
  participant MD as Maze Design
  participant DP as Drawer Production
  participant SG as Solution Guide
  Maker->>MS: Generate (Normal, binary)
  MS->>MD: Request Maze (close to 45/5, random start 71)
  MD-->>MD: Maze Laid Out · Exit Chosen (seed 72, the first that fits)
  MD-->>MS: Maze Accepted (seed 72, stats)
  MD-->>DP: Maze Accepted
  DP-->>MS: Drawer Modelled (progress)
  DP-->>MS: Drawer Released (56 walls block, all tests passed)
  MD-->>SG: Maze Accepted
  SG-->>MS: Solution Sheet Ready
  MS-->>Maker: Results: seed used 72 (save the link or note the seed to make the maze again), stats, tests, map, downloads
```

### Unhappy paths

```mermaid
sequenceDiagram
  actor Maker
  participant MS as Maker Session
  participant MD as Maze Design
  participant DP as Drawer Production
  Maker->>MS: Generate (at least 49 moves)
  MS->>MD: Does any maze fit? (on the page, no run)
  MD-->>MS: No Seed Fits (try 48 moves)
  MS-->>Maker: "No maze has at least 49 moves. Try 48 moves."
  Note over DP: If a drawer ever fails a fit test
  DP-->>MS: Fit Test Failed (which test)
  MS-->>Maker: Downloads blocked, failed test named
```

### Share and reopen

```mermaid
sequenceDiagram
  actor Maker
  participant MS as Maker Session
  Maker->>MS: Generate (seed used, label)
  MS-->>Maker: Link updated (?seed=72&label=binary)
  Maker->>MS: Open shared link
  MS-->>Maker: Seed and label style restored (nothing generated until Generate)
```

## Core model (Phase 4)

### Aggregate: Maze (Maze Design)
**Description:** The hidden puzzle for one seed. Protects the fact that the seed always gives the same puzzle,
solvable and of the chosen difficulty.

```mermaid
stateDiagram-v2
  [*] --> Requested
  Requested --> LaidOut: Maze Laid Out
  Requested --> NoSeedFits: no maze fits (BR-9)
  LaidOut --> Accepted: always (BR-8, BR-19)
  Accepted --> [*]
```

**Enforced invariants:** BR-1 (seed range), BR-2 (one maze per seed), BR-3 (perfect 5 × 15), BR-4 (start closed, centre),
BR-5 (exit never straight ahead, best score, tie to lowest column), BR-8 (difficulty, first pull), BR-19 (at the chosen level).
**Calculations:** BR-6 stats.
**Handled commands:**
- Request Maze (a typed seed; or a difficulty and random start) → accepted when the seed is 0–65535 and the difficulty is at least 18 moves (BR-1, BR-7). Otherwise refused.
**Created events:** Maze Laid Out (seed, openings) · Exit Chosen (exit column, stats) · Maze Accepted (seed entered,
seed used, openings, exit, route, stats) · No Seed Fits (difficulty, a suggestion that works).
**Throughput / contention:** one Maker, one run at a time. A maze never changes once accepted.

**Value concepts:**
- *Seed*: 0–65535.
- *Position*: column 0–4 × row 0–14.
- *Move*: a slide Right / Left / Out / In, however far.
- *Difficulty*: (moves ≥ 18, meaning: close to or at least), with presets Easy/Normal/Hard for the moves.
- *Maze stats*: moves, push-backs, places to go wrong, dead ends.

### Aggregate: Drawer (Drawer Production)
**Description:** The printable drawer for one accepted maze and one label style. Protects the guarantee that a released
drawer works in the box and shows its seed after the first pull.

```mermaid
stateDiagram-v2
  [*] --> Modelled: Drawer Modelled
  Modelled --> Testing: Fit Testing Started
  Testing --> Released: every fit test passed (BR-12)
  Testing --> Failed: any fit test failed (BR-12)
  Released --> [*]
  Failed --> [*]
```

**Enforced invariants:** BR-11 (the label reads back as the seed used, hidden when closed, visible after the first pull), BR-12 (released only
when every fit test passes), BR-13 (walls blocked reported, 56).
**Corrective policies:** none. A failed drawer is never released, and the Maker is told which test failed.
**Handled commands:** Make Drawer (accepted maze, label style). Policy-driven from Maze Accepted.
**Created events:** Drawer Modelled · Fit Testing Started · Drawer Released (seed used, label as engraved, test summary,
walls blocked) · Fit Test Failed (test name).
**Value concepts:**
- *Label style*: binary (default), hex or decimal.
- *Seed label*: e.g. `0010 1110 0111 0101`, `2E75h`, `11893`.
- *Fit test result*: test name, passed/failed.

### Cross-context policies
- Whenever **Maze Accepted** → Drawer Production makes the drawer, and Solution Guide prepares the sheet.
- Whenever **Fit Test Failed** → Maker Session blocks every download and names the test (BR-12).
- Whenever **Maze Accepted** with seed used ≠ seed entered → Maker Session says so (BR-24).

### Rule ownership check

Every rule has exactly one owner:
- **Maze Design:** BR-1–9, 19.
- **Drawer Production:** BR-11–13.
- **Solution Guide:** BR-15, 16.
- **Maker Session:** BR-10, 17, 18, 24, 25, 26.
- **Print Kit:** BR-14, 23, 27.
- **Product-wide:** BR-20–22.
