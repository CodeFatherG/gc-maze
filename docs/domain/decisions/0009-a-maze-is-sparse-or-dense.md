# 0009. A maze is sparse or dense
Date: 2026-12-25 · Status: accepted (adds to BR-2, BR-14 and BR-18, and to 0005 and 0008); the moves and levels changed by 0010
## Context
The hardest maze had 48 moves on 75 positions. A finer grid in the same box holds about twice as many, but needs a smaller pin and narrower grooves, so its drawer no longer fits the box bases people may already have printed.
## Decision
The Maker chooses the kind of maze first. Sparse is the maze the site always made, and is chosen at first. Dense has 7 × 22 positions, 40 to 100 moves, and Easy, Normal and Hard at 50, 70 and 90. Its first pull is at least two steps, because one 4 mm step doesn't show the whole seed number.
A seed makes one maze of each kind. No sparse maze changed. File names, the solution sheet and the page say which kind they are for, and the page and print notes say that drawers and bases of different kinds can't be mixed. A link without a kind means sparse, so older links still work.
Dense ways out are drawn by weight, not from a table of counts (`docs/maze-algorithm.md`).
## Consequences
There are three more bases to serve, and a Maker with a printed sparse box needs another base for a dense maze. Dense Easy is much harder than sparse Hard, with nothing in between. How hard the presets are rests on simulated players, not on people.
## Alternatives considered
Replace sparse mazes (printed boxes and noted seeds would stop working). Use the same table of counts for dense mazes (about 5 GB). Presets at 35, 55 and 75 moves (simulated players found the first two equally hard).
