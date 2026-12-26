# Maze Design

Turns any seed into a hidden maze, sparse or dense, and picks a seed for a level. The same seed and kind always give the
same maze.

[How a seed becomes a maze](../../maze-algorithm.md) explains the algorithm. The rules are under
[Mazes](../business-rules.md#mazes).

## Good to know

- The seed alone decides the difficulty, so the page can show it before the maze is made.
- Making a maze can take more than a second, so only the maze worker does it. The page uses `levels.ts` and never loads
  the code that grows and measures mazes.
- The algorithm uses whole numbers only, so every browser makes the same maze.
- No two seeds of a kind share a maze.
- Tests compare the mazes with published fingerprints: every 32nd seed in everyday runs, every seed at Staging and
  Release.

## In the code

`src/domain/maze-design/` uses no other context.

| File | What it does |
| --- | --- |
| `maze.ts` | Makes the maze for a request (`requestMaze`), and picks a seed for a level |
| `levels.ts` | The levels, and each seed's difficulty |
| `grid.ts` | The two kinds and their grids |
| `random.ts` | The random numbers |
| `grow.ts` | Grows one maze |
| `measure.ts` | Says how hard a maze is |

`requestMaze` gives `MazeAccepted`, or `InvalidSeed` for a seed that isn't a whole number from 0 to 65535.
