# Context map

The product has five parts, called contexts. Each has its own rules and words, and its own folder in the code.

| Context | What it does |
| --- | --- |
| [Maze Design](contexts/maze-design.md) | Turns a seed into a maze, and picks a seed for a level |
| [Drawer Production](contexts/drawer-production.md) | Turns a maze into a drawer, and releases it only if it fits and works |
| [Solution Guide](contexts/solution-guide.md) | Makes the solution sheet and the map |
| [Print Kit](contexts/print-kit.md) | Holds the parts that never change, and how to print and build them |
| [Maker Session](contexts/maker-session.md) | Takes the Maker's request, runs it, shows the result and hands over the files |

Maze Design and Drawer Production are the heart of the product. They are separate because the puzzle and the physical fit
change for different reasons ([decision 0003](decisions/0003-maze-and-drawer-are-separate-core-contexts.md)).

## Who uses whom

```mermaid
flowchart LR
  MS[Maker Session] --> MD[Maze Design]
  MS --> DP[Drawer Production]
  MS --> SG[Solution Guide]
  MS --> PK[Print Kit]
  DP --> MD
  SG --> MD
```

An arrow means "uses". `npm run check:layers` fails if the code uses a context any other way. The page itself uses only
Maker Session and the Print Kit.

## What happens when the Maker presses Generate

```mermaid
sequenceDiagram
  actor Maker
  participant MS as Maker Session
  participant MD as Maze Design
  participant DP as Drawer Production
  participant SG as Solution Guide
  Maker->>MS: Generate (Normal, binary dots)
  MS->>MD: a Normal maze, from random seed 71
  MD-->>MS: the maze of seed 72, the first Normal one
  MS->>DP: make its drawer
  DP-->>MS: drawer released, all 56 walls block
  MS->>SG: make its solution sheets, for a card and for cash
  SG-->>MS: the two sheets
  MS-->>Maker: seed 72, stats, map and downloads
```

If the drawer fails a fit test, the Maker sees which one, and nothing can be downloaded. A typed seed that isn't valid is
refused before anything runs.

## Outside the product

- The **reference generator** is the Python program the site grew out of. It decides the shape of the drawer and box, the
  label styles, the fit tests and the solution sheet. The mazes are the site's own
  ([decision 0005](decisions/0005-the-site-has-its-own-maze-algorithm.md)).
- The **acceptance suite** checks downloaded drawers from their geometry alone.

Neither is in this repo.
