# Context map

Product: **Gift Card Slide & Seek**, a free site where a Maker turns a seed into a maze drawer that has been checked and is ready to print.

```mermaid
flowchart LR
  REF[[Reference generator<br/>external · drawer, box and sheet]]
  MS[Maker Session<br/>supporting]
  MD[Maze Design<br/>core]
  DP[Drawer Production<br/>core]
  SG[Solution Guide<br/>supporting]
  PK[Print Kit<br/>generic]
  ACC[[Acceptance suite<br/>external]]

  REF -- "Conformist<br/>drawer + box shape, fit tests" --> DP
  MS -- "Customer/Supplier<br/>Maze Requested → Maze Accepted / No Seed Fits" --> MD
  MD -- "Customer/Supplier<br/>Maze Accepted (maze, route, exit, stats)" --> DP
  MD -- "Customer/Supplier<br/>Maze Accepted" --> SG
  DP -- "Drawer Released / Fit Test Failed" --> MS
  SG -- "Solution Sheet Ready" --> MS
  PK -- "Open Host: fixed parts, bases, bows, print notes, licence" --> MS
  DP -- "Published Language: drawer file named by kind and seed" --> ACC
```

U = upstream, D = downstream. Arrows point downstream.

## Relationships

| Upstream | Downstream | Pattern | What flows (business terms) |
|---|---|---|---|
| Reference generator | Drawer Production | Conformist | The drawer and box shapes, the label styles and the fit tests (BR-11, BR-12). Its mazes are its own: the site has its own algorithm (decision 0005). |
| Maze Design | Drawer Production | Customer/Supplier | Maze Accepted: the maze, its exit and the seed used. |
| Maze Design | Solution Guide | Customer/Supplier | Maze Accepted: the route, its stats and the exit. |
| Maker Session | Maze Design | Customer/Supplier | Maze Requested: the kind of maze, and a typed seed, or a difficulty with a random start. |
| Drawer Production | Acceptance suite | Published Language | The drawer file, named with its kind of maze and seed (BR-18). The suite decodes it from its geometry alone. |
| Print Kit | Maker Session | Open Host | The fixed parts, the base options, the bow options, the print notes and the licence. These never change between mazes of a kind (BR-14). The Print Kit has its own name for the kind (`BoxKind`), as it has no upstream. |

## Cross-context constraints (product-wide)

BR-20 (nothing leaves the device, no other sites), BR-21 (free to host, all work on the device),
BR-22 (speed and responsiveness) apply to every context.
