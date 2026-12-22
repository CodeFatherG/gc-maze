# Context map

Product: **Secret Present Box maze generator**, a free site where a Maker turns a seed into a maze drawer that has been checked and is ready to print.

```mermaid
flowchart LR
  REF[[Reference generator<br/>external · source of truth]]
  MS[Maker Session<br/>supporting]
  MD[Maze Design<br/>core]
  DP[Drawer Production<br/>core]
  SG[Solution Guide<br/>supporting]
  PK[Print Kit<br/>generic]
  ACC[[Acceptance suite<br/>external]]

  REF -- "Conformist · Published Language<br/>golden mazes, constants" --> MD
  REF -- "Conformist<br/>drawer + box shape, fit tests" --> DP
  MS -- "Customer/Supplier<br/>Maze Requested → Maze Accepted / No Seed Fits" --> MD
  MD -- "Customer/Supplier<br/>Maze Accepted (maze, route, exit, stats)" --> DP
  MD -- "Customer/Supplier<br/>Maze Accepted" --> SG
  DP -- "Drawer Released / Fit Test Failed" --> MS
  SG -- "Solution Sheet Ready" --> MS
  PK -- "Open Host: fixed parts, bows, print notes" --> MS
  DP -- "Published Language: drawer file named by seed" --> ACC
```

U = upstream, D = downstream. Arrows point downstream.

## Relationships

| Upstream | Downstream | Pattern | What flows (business terms) |
|---|---|---|---|
| Reference generator | Maze Design | Conformist + Published Language | The maze rules, the golden mazes and stats per seed. We adopt them exactly (BR-2). |
| Reference generator | Drawer Production | Conformist | The drawer and box shapes, the label styles and the fit tests (BR-11, BR-12). |
| Maze Design | Drawer Production | Customer/Supplier | Maze Accepted: the maze, its exit and the seed used. |
| Maze Design | Solution Guide | Customer/Supplier | Maze Accepted: the route, its stats and the exit. |
| Maker Session | Maze Design | Customer/Supplier | Maze Requested: a typed seed, or a difficulty with a random start and whether a first pull is required. |
| Drawer Production | Acceptance suite | Published Language | The drawer file, named with its seed (BR-18). The suite decodes it from its geometry alone. |
| Print Kit | Maker Session | Open Host | The fixed parts, the bow options and the print notes. These never change between mazes (BR-14). |

## Cross-context constraints (product-wide)

BR-20 (nothing leaves the device, no other sites), BR-21 (free to host, all work on the device),
BR-22 (speed and responsiveness) apply to every context.
