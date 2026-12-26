# 0005. The site has its own maze algorithm
Date: 2026-12-22 · Status: accepted (changes BR-2, BR-8 and BR-9; replaces the reference as the source of maze rules); the moves, the exit rule and the limits changed by 0008; the algorithm replaced by 0010
## Context
The site made the reference generator's mazes, seed for seed. Many of those were too easy or didn't start with a pull, so a pick by difficulty had to make and discard mazes, sometimes for a long time, and a typed seed could give a drawer that never showed its seed number. The hardest had only 64 moves.
## Decision
The site makes its own mazes. A seed first gets its number of moves and push-backs, then a route with exactly those numbers is drawn, then the false paths are added (`docs/maze-algorithm.md`). Every seed makes a maze of at least 30 moves that starts with a pull. The perfect maze, the start and the exit rules (BR-3 to BR-6) stay as they were. The reference generator is still the source of truth for the drawer, the box, the fit tests and the solution sheet.
## Consequences
Every seed now makes another maze than it did, and than the reference generator does. Easy, Normal and Hard sizes have the most seeds. A pick by difficulty makes one maze only, and demands up to 74 moves and 27 push-backs are met. The first-pull option is gone, since every maze starts with a pull. Changing the algorithm, or a preset's numbers, changes what noted seeds make, so a recorded fingerprint of every maze guards it.
## Alternatives considered
Keep the reference's mazes and skip the unfit seeds (some seeds stay unusable). Try random mazes for each seed until one fits (slow, with no limit on how long). Let the seed only number the fitting mazes (needs a list of them all).
## Amendment (2026-12-22, decision 0006)
Demands up to 74 moves and 27 push-backs are always met when they mean at least. When they mean close to, some combinations have no maze.
