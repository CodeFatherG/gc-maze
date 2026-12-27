# 0008. A move is one slide, and harder mazes have more corners
Date: 2026-12-23 · Status: accepted (changes BR-2, BR-5 to BR-9 and BR-19; amends 0005 and 0006); the levels, the exit rule, the limits and the stats changed by 0010
## Context
Every step of one position counted as a move, so a maze with a few long straights was rated hard. Seed 19080 had 67 moves, but the player slid the drawer only 24 times.
## Decision
A move is one slide in one direction, however far, and so is a push-back. Mazes have 18 to 48 moves. Easy is 20, Normal 30 and Hard 40, and close to means within 2.
Moves is the only number a Maker sets. Push-backs, places to go wrong and dead ends are shown with the result.
A seed's maze has exactly the number of moves the seed is due. It also has a longest slide, places to go wrong and deep false paths to match, or it is drawn again (`docs/maze-algorithm.md`). Hardly any two seeds share a way out.
## Consequences
Every seed makes another maze than before, which was fine while the site wasn't public. The page needs no list of possible mazes, because every number from 18 to 48 has seeds. How hard a maze is rests on a simulated player, not on people.
## Alternatives considered
Five algorithms, compared on every seed: reshaping mazes until they were hard enough repeated mazes, and the others were less certain or barely got harder. Keep push-backs as a setting (it hardly predicts how hard a maze is). Use the shortest ways out (a third of the mazes with 36 moves or more shared theirs with another seed).
