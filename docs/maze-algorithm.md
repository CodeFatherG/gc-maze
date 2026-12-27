# How a seed becomes a maze

A maze is *sparse* (5 columns by 15 rows) or *dense* (7 by 22). Every seed from 0 to 65535 makes one maze of each kind, and always the
same one. Every maze can be solved and starts with a pull, so no seed is ever refused.

The recipient can't see the maze. So a hard maze isn't one that looks hard: it is one that sends the hand the wrong way and hides
that it did. The site grows random mazes until one is as hard as the seed says, going only by the maze's shape.

```mermaid
flowchart TD
  S[Seed, 0 to 65535] --> D[1. Look up how hard the seed's maze is]
  D --> G[2. Grow a random maze for this try]
  G --> M[3. Measure how hard it is to solve blind]
  M --> X{4. Is it as hard as wanted?}
  X -- yes --> Z[The seed's maze]
  X -- no: next try --> G
```

The code is in `src/domain/maze-design/`:

| File | What it does |
| --- | --- |
| `levels.ts` | Step 1: the levels, and how hard each seed's maze is. The page uses it, so it makes no mazes |
| `random.ts` | The random numbers |
| `grow.ts` | Step 2: grows one maze |
| `measure.ts` | Steps 3 and 4: measures a maze, and the limits it must meet |
| `maze.ts` | Goes through the tries, turns the result into how the drawer moves, and picks a seed for a level |
| `grid.ts` | The two grids |

## The grid

Row 0 is the drawer closed. The last row is the last one before the drawer comes out. The start is the middle column of row 0. The
exit is in the last row, in any column but the middle one, so it is never straight ahead.

**The pin and the drawer go opposite ways.** The pin stands still and the drawer moves, so when the hand slides the drawer left, the
pin's path goes right. The algorithm follows the pin. The rest of the site follows the drawer, so `maze.ts` swaps left and right:
column 0 of the pin's path is the drawer's last column. On this page, everything up to "The seed's maze" follows the pin.

The four directions are always tried in this order:

| Number | Direction of the pin's path | Letter for the drawer |
| --- | --- | --- |
| 0 | out, to the next row | `O`, a pull |
| 1 | right | `L`, slide left |
| 2 | in, to the row before | `I`, a push |
| 3 | left | `R`, slide right |

## Step 1: how hard the maze is

Difficulty is a number, the *dial*, from 40 up in steps of 20. It is roughly how many slides a simulated player needs to get out
blind. A level is equally hard in both kinds of maze:

| | Easy | Normal | Hard | Expert | Each number in between |
| --- | --- | --- | --- | --- | --- |
| Dial | 40 | 100 | 160 | 280 | |
| Sparse seeds | 16,384 | 16,384 | 16,384 | | 4,096 (four numbers) |
| Dense seeds | 12,289 | 12,289 | 12,289 | 12,289 | 1,820 (nine numbers) |

Lay the numbers out in order in a row of 65,536 slots, each with as many slots as it has seeds. A seed takes slot
`(seed × 40503) mod 65536`. 40503 is odd, so every slot goes to exactly one seed, and it is large, so neighbouring seeds land far
apart. A seed with a number in between is called, for example, "Between Easy and Normal".

This step needs no maze, so the page shows a typed seed's difficulty at once. A pick by level is quick too: from a random seed, it
goes up, and from 65535 back to 0, to the first seed of that level. Only that seed's maze is made.

## Random numbers

The random numbers come from *sfc32*, which every browser works out the same way. It has four whole numbers of 32 bits, and all sums
wrap at 32 bits:

```
next():   t = a + b + d
          d = d + 1
          a = b xor (b >>> 9)
          b = c + (c << 3)
          c = rotateLeft(c, 21) + t
          give t

start:    a = seed + (try mod 65536) × 65536
          b = columns × 256 + rows + ⌊try / 65536⌋ × 65536
          c = 4 for the exit, 1 for growing
          d = 1
          then leave out the first 15 numbers

below(n): ((next() >>> 16) × n) >>> 16, a whole number from 0 to n − 1
```

Tries are numbered from 0. Each has its own two streams, so a try never depends on the one before.

## Step 2: grow a maze

1. Pick the exit: `below(columns − 1)`, plus 1 if that is the middle column or beyond.
2. Open the first two pulls. So the drawer can always come out two rows, which a dense drawer needs to show its whole seed number.
   The way out may still turn after one.
3. Put the second position in a queue, and the first behind it.
4. Take the position at the front. If it has no neighbour that is still unreached, drop it and take the next.
5. Otherwise pick one such neighbour, with weight 12 for out and in and 10 for the sides: draw
   `x = below(sum of the weights)`, go through the four directions in order, and subtract each one's weight until `x` is less than the
   next. Open the way to it.
6. If there was more than one to pick from, put the position at the back of the queue, to come back to it.
7. If `below(100)` is under 90, put the new position at the front, otherwise at the back. Go on from 4 until every position is reached.

Going on from the front makes long paths, and coming back later makes them branch. Steps 5 and 7 each use one random number, even with
one neighbour to pick from. Every position is reached once, so there is exactly one route between any two.

## Step 3: measure it

The *way out* is the route from the start to the exit, with the last pull that takes the drawer out. A *trap* is everything behind an
opening that leads off the way out, after the start. For each trap:

- its *size* is how many positions it has
- its *slides* are its straight pieces: 1, and 1 more wherever a way goes on in another direction
- its *reach* is its highest row, less the lowest row that the way out still comes to from there
- it is *straight on* if the way out turns there and the trap doesn't: the hand slides past the turn without noticing
- it is *tempting* if it is straight on, or if the way out goes in or sideways there. All others are *quiet*

These are counted over the whole way out:

| Count | What it adds up |
| --- | --- |
| `moves` | Slides on the way out, however far each goes, the last pull included |
| `pushes` | Slides that push the drawer back in |
| `lure`, `quietLure` | Reach × size of the tempting traps, and of the quiet ones |
| `wrongSlides`, `runPast` | Slides in the traps straight on, and in those of them entered by a pull |
| `falsePulls` | Traps entered by a pull where the way out goes straight on |
| `behind` | At every turn, the slides of all traps so far |
| `hidden` | At every position after the start, the size of all traps so far |
| `ahead` | Slides in the traps that lead further out than the way out does there. Out leads further than the sides, and the sides further than in |
| `left`, `right` | Slides in the traps on each side of the way out |

With `length` the steps on the way out, without the last pull, they make three scores:

```
score  = 6 × lure + 70 × runPast + 460 × pushes + behind
wander = ⌊200 × (2 × hidden + length × length) / (3 × positions × (columns + rows))⌋ + 3 × wrongSlides
trip   = moves + 2 × the smallest of ahead, wrongSlides, left and right
```

`score` is how hard the maze is for people who keep a map in their head, and `wander` for people who don't. `trip` keeps out mazes that
simple habits solve too fast, such as always keeping to one side.

## Step 4: is it as hard as wanted?

The scores wanted for each dial are:

| Dial | 40 | 60 | 80 | 100 | 120 | 140 | 160 | 180 | 200 | 220 | 240 | 260 | 280 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `S`, for `score` | 1175 | 1850 | 2475 | 3100 | 3600 | 4100 | 4600 | 5050 | 5500 | 5950 | 6400 | 6850 | 7300 |
| `W`, for `wander` | 103 | 125 | 145 | 164 | 180 | 195 | 208 | 218 | 228 | 238 | 248 | 257 | 266 |

A few seeds find no fitting maze for a long time, so the limits loosen by one notch after every 30,000 tries: `k = ⌊try / 30000⌋`. The
maze fits when all of these are true:

```
|score − S|  ≤ ⌊S × (6 + 2 × k) / 100⌋
|wander − W| ≤ ⌊W × (8 + 2 × k) / 100⌋
trip         ≥ 21 + 3 × dial / 20 − k
quietLure    ≤ ⌊15 × dial × (5 + k) / 5⌋
falsePulls   ≥ 1, only while k is below 5
```

The first try that fits is the seed's maze:

| | Sparse | Dense |
| --- | --- | --- |
| Tries on average | 3,299 | 1,556 |
| Most tries | 68,959 (seed 64743) | 53,320 (seed 53006) |
| Seeds that needed looser limits | 1,070 | 278 |

That usually takes a few hundredths of a second, and more than a second for the slowest seeds. So only the maze worker makes mazes,
never the page.

## The seed's maze

`maze.ts` turns the pin's path into how the drawer moves. The page and the solution sheet show three numbers about it:

- *Moves*: slides on the way out. The pull that takes the drawer out isn't counted, so this can be 1 less than `moves` above.
- *Push-backs*: `pushes`.
- *Wrong slides past a turn*: `wrongSlides`.

## Example: sparse seed 12345

1. The seed takes slot 12345 × 40503 mod 65536 = 35391, which belongs to dial 100: Normal.
2. Tries 0 to 79 don't fit. Try 80 does, with a `score` of 6 × 212 + 70 × 15 + 460 × 1 + 210 = 2992, a `wander` of
   109 + 3 × 16 = 157 and a `trip` of 11 + 2 × 13 = 37.
3. As the drawer moves, with the start at the top:

```
.---.   S   o---o
|       |   |   |
.---.   o---o   o
    |   |       |
.---.   .---.   o
|       |   |   |
.---.---.   .   o
        |       |
.---.---.---.   o
                |
o---o---o---o---o
|   |           |
o   .---.---.   .
|   |           |
o   .   .---.---.
|   |   |
o   .   .   .---.
|   |       |   |
o   .---.   .   .
|       |       |
o   .   .---.---.
|   |   |   |   |
o---.   .   .   .
|   |       |
o   .---.   .---.
|
o---o---o---o---o
                |
.---.---.---E---o
```

`S` is the start, `E` the exit, `o` the way out and `.` a position only on a false path. Lines are open edges. The way out is
`ORIROOOOOLLLLOOOOOOOORRRROL`: 10 moves, 1 of them a push-back, with 16 wrong slides past a turn.

## How well the levels work

No person has tested the levels yet. Simulated players took longer over a maze than over one a level lower this often, where 50%
means no difference:

| | Sparse: Easy to Normal, Normal to Hard | Dense: the same, then Hard to Expert |
| --- | --- | --- |
| Players without a map in their head | 71%, 62% | 74%, 63%, 60% |
| Players with one | 97%, 87% | 95%, 81%, 88% |

## Changing the algorithm

People note their seed to print the same present again, so a change that gives any seed another maze breaks that promise. This
includes the levels' numbers, because step 1 uses them.

The tests compare one fingerprint of all 65,536 mazes of each kind:

- Sparse: `c3589fad80c858bc47daca21dff76c1a69c1bd8cabc9010c0af56902edcd242b`
- Dense: `97868ecf4100f414093b1be66a1bb543c26aef13bac5e8aca54ef60e9b3c47ee`

Each is the SHA-256 of one line for each seed, in order: `seed,dial,try,exitColumn,right,down` and a newline. `right` and `down` have a
digit for each position, row by row: 1 if it is open to its right, or to the next row out. All of it follows the pin.

Making them all takes minutes, so everyday test runs make every 32nd seed, with a fingerprint of its own. Staging and Release make them
all (`EVERYTHING=1`). The tests also check every maze they make with a checker that shares no code with the algorithm.

If you do mean to change the mazes, change this page, its fingerprints and `test/fixtures/seed-mazes.json` with the code.
