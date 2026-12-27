# 0010. Difficulty is how hard a maze is to solve blind
Date: 2026-12-26 · Status: accepted (supersedes 0006; changes BR-2, BR-5 to BR-9 and BR-19, and decisions 0008 and 0009)
## Context
Mazes were picked by their number of moves. Simulated players with no map in their head hardly found Hard harder than Normal: what costs them time is sliding past a turn and following a false path, not the number of corners. Dense Easy was much harder than sparse Hard, with nothing in between.
## Decision
Both kinds of maze use a new algorithm (`docs/maze-algorithm.md`). It grows random mazes for a seed until one is as hard to solve blind as the seed says, by rules about its shape alone.
The Maker picks Easy, Normal or Hard, and Expert for a dense maze. Each is equally hard in both kinds. The number of moves, "close to" and "at least" are gone. A typed seed may lie between two levels, and the page says so as soon as it is typed.
The page and the sheet show the difficulty, moves, push-backs and wrong slides past a turn. Places to go wrong and dead ends are gone, because they fall as sparse mazes get harder.
## Consequences
Every seed makes another maze than before, of both kinds. The public site has served the old sparse mazes since 24 December 2026, so a seed noted or a link shared before this goes live opens a different maze, and no longer gives the solution of a drawer already printed. The Maker accepted this.
Some seeds take more than a second, so mazes are made only in the maze worker. Making every seed's maze takes minutes, so everyday test runs make every 32nd, and Staging and Release make all.
How hard the levels are rests on simulated players, not on people.
## Alternatives considered
Keep the old mazes for old links (two algorithms to keep for good). Keep the number of moves as a setting (it says little about how hard a maze is). Check every seed on every run (minutes each time).
