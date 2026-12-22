# Model: Secret Present Box maze generator website

## Contexts touched

| Context | Classification | Purpose | Rules owned |
|---|---|---|---|
| **Maze Design** | Core | Turns a seed into an acceptable hidden maze identical to the reference: layout, exit, stats, difficulty gate, search. | BR-1, BR-2, BR-3, BR-4, BR-5, BR-6, BR-7, BR-8, BR-9, BR-19 |
| **Drawer Production** | Core | Turns an accepted maze into a drawer that is guaranteed to fit the fixed box, with the seed engraved, and releases it only when every fit test passes. | BR-11, BR-12, BR-13 |
| **Solution Guide** | Supporting | Tells the Maker (never the Recipient) how to load, close and open the box: the solution sheet and the map preview. | BR-15, BR-16 |
| **Maker Session** | Supporting | The Maker's request, progress, results and shareable link. It explains rejections in plain language and names the files. | BR-10, BR-17, BR-18, BR-24, BR-25, BR-26 |
| **Print Kit** | Generic | The parts that never change (box, ribbons, ten bows) and how to print and assemble them. | BR-14, BR-23 |
| *(product-wide)* | | Privacy, free hosting, speed | BR-20, BR-21, BR-22 |

Why two core contexts: **Maze Design** is where the puzzle (and its difficulty) lives, a different language
of positions, routes and push-backs. **Drawer Production** is where the physical guarantee lives, a different
language of walls, grooves, pins and fit. They change for different reasons. For example, a new label style changes only the drawer.

## Message flows

### Generate a maze (happy path, search on)

```mermaid
sequenceDiagram
  actor Maker
  participant MS as Maker Session
  participant MD as Maze Design
  participant DP as Drawer Production
  participant SG as Solution Guide
  Maker->>MS: Generate (seed 42, Normal, search on, binary)
  MS->>MD: Request Maze
  MD-->>MD: Maze Laid Out · Exit Chosen · Seed Skipped (42…69)
  MD-->>MS: Maze Accepted (seed 70, stats)
  MD-->>DP: Maze Accepted
  DP-->>MS: Drawer Modelled (progress)
  DP-->>MS: Drawer Released (56 walls block, all tests passed)
  MD-->>SG: Maze Accepted
  SG-->>MS: Solution Sheet Ready
  MS-->>Maker: Results: "Seed 42 didn't pass, so I used seed 70", stats, tests, map, downloads
```

### Unhappy paths

```mermaid
sequenceDiagram
  actor Maker
  participant MS as Maker Session
  participant MD as Maze Design
  participant DP as Drawer Production
  Maker->>MS: Generate (seed 2, Normal, search off)
  MS->>MD: Request Maze
  MD-->>MS: Seed Rejected (first move isn't a pull)
  MS-->>Maker: "Seed 2's first move isn't a pull…"
  Maker->>MS: Generate (seed 65500, Advanced 70 moves, search on)
  MS->>MD: Request Maze
  MD-->>MS: Search Exhausted (no seed up to 65535)
  Note over DP: If a drawer ever fails a fit test
  DP-->>MS: Fit Test Failed (which test)
  MS-->>Maker: Downloads blocked, failed test named
```

### Share and reopen

```mermaid
sequenceDiagram
  actor Maker
  participant MS as Maker Session
  Maker->>MS: Change seed / difficulty / search / label
  MS-->>Maker: Link updated
  Maker->>MS: Open shared link
  MS-->>Maker: Request restored (nothing generated until Generate)
```

## Core model (Phase 4)

### Aggregate: Maze (Maze Design)
**Description:** The hidden puzzle for one seed. Protects the fact that the puzzle is the reference's puzzle, solvable,
and of the chosen difficulty.

```mermaid
stateDiagram-v2
  [*] --> Requested
  Requested --> LaidOut: Maze Laid Out
  LaidOut --> Accepted: gate passes (BR-8, BR-19)
  LaidOut --> Skipped: gate fails, search on (BR-9)
  Skipped --> Requested: next seed
  LaidOut --> Rejected: gate fails, search off (BR-10)
  Skipped --> Exhausted: past 65535 (BR-9)
  Accepted --> [*]
```

**Enforced invariants:** BR-1 (seed range), BR-2 (identical to reference), BR-3 (perfect 5 × 15), BR-4 (start closed, centre),
BR-5 (exit never straight ahead, best score, tie to lowest column), BR-8 (difficulty and first pull), BR-19 (at the chosen level).
**Calculations:** BR-6 stats.
**Handled commands:**
- Request Maze (seed, difficulty, search) → accepted when the seed is 0–65535 and the difficulty is at least Easy (BR-1, BR-7). Otherwise refused.
**Created events:** Maze Laid Out (seed, openings) · Exit Chosen (exit column, stats) · Maze Accepted (seed entered,
seed used, openings, exit, route, stats) · Seed Skipped (seed) · Seed Rejected (seed, reason: too easy / no first pull) · Search Exhausted (start seed).
**Throughput / contention:** one Maker, one run at a time. A maze never changes once accepted.

**Value concepts:**
- *Seed*: 0–65535.
- *Position*: column 0–4 × row 0–14.
- *Move*: Right / Left / Out / In.
- *Difficulty*: (min moves ≥ 30, min push-backs ≥ 0), with presets Easy/Normal/Hard.
- *Maze stats*: moves, push-backs, turns, dead ends.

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
- **Print Kit:** BR-14, 23.
- **Product-wide:** BR-20–22.
