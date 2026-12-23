# How a seed becomes a maze

Every seed from 0 to 65535 makes one maze, and always the same one. Every maze can be solved, starts with a pull and has 18 to
48 moves, so no seed is ever refused.

A *move* is one slide in one direction, however far. A long straight slide is no harder than a short one, because the player has
nothing to decide on the way. So a maze with more moves is one with more corners.

The site first decides how many moves the way out has, then draws a way out with exactly that many, and only then adds the false
paths. If the maze turns out too easy for its number of moves, the site draws it again.

```mermaid
flowchart TD
  S[Seed, 0 to 65535] --> N[1. Look up the seed's number of moves]
  N --> R[2. Draw a way out with exactly that many]
  R --> F[3. Add false paths until every position is reached]
  F --> X{4. Is the way out's exit the best of the four,<br/>and is the maze hard enough?}
  X -- yes --> M[The seed's maze]
  X -- no --> R
```

The code is in `src/domain/maze-design/`:

| File | What it does |
| --- | --- |
| `seed-numbers.ts` | Step 1: shares the seeds between the numbers of moves |
| `routes.ts` | Step 2: counts every possible way out, and draws one |
| `maze.ts` | Steps 3 and 4, and the pick by difficulty |
| `difficulty.ts` | The presets, the limits, what fits a difficulty, and how hard a maze must be for its moves |
| `grid.ts` | The grid |

## The grid

A maze is 5 columns by 15 rows: 75 positions. Row 0 is the drawer closed, row 14 is the last row before it comes out. The start
is the middle column of row 0. The exit is in row 14, in column 0, 1, 3 or 4, never straight ahead.

A *step* goes one position: out (`O`, a pull), in (`I`, a push), right (`R`) or left (`L`). Steps in the same direction, one after
another, make one move. So a way out with 20 moves has 19 corners. A move back in is a *push-back*. The first move is always a pull,
because that is what shows the seed number behind the front panel.

## Random numbers

All the choices below come from one stream of random numbers, `mulberry32(seed)`. It uses only whole-number steps that every
browser does the same way. The stream starts at the seed and runs on to the end, also when a maze is drawn again.

## Step 1: the seed's number of moves

The 65,536 seeds are shared between the 31 numbers from 18 to 48:

```mermaid
flowchart TD
  A[List the numbers 18 to 48] --> B[Give each number 1,000 seeds]
  B --> C[Share the other 34,536 seeds between<br/>the 15 numbers close to a preset]
  C --> D[Lay the numbers out in a row of 65,536 slots,<br/>one slot for each seed a number has]
  D --> E["A seed takes slot<br/>(seed × 40503) mod 65536"]
```

- *Close to a preset* means within 2 moves of Easy (20), Normal (30) or Hard (40). Those numbers get 3,302 seeds each, and the
  first 6 of them one more. Three seeds in four make such a maze.
- 40503 is odd, so every slot goes to exactly one seed. It is also large, so neighbouring seeds land far apart and make mazes with
  different numbers of moves.

Because this step needs no maze, a pick by difficulty is quick. It looks up seed after seed, from a random start, until one has a
number of moves that fits, and makes only that maze. A number fits when it is within 2 of the one asked for, or, if the Maker asked
for at least that many, when it is that many or more. Every number from 18 to 48 has seeds, so only asking for too many can fail, and
the page refuses that before looking for a seed.

## Step 2: the way out

The way out has one corner fewer than it has moves. First its length in steps is picked at random from three: the shortest length
that at least 100,000 ways out have, and one or two steps more. For 40 moves that is 43, 44 or 45 steps. Shorter ways out exist, but
so few that many seeds would share one: only 272 have 40 moves in 40 steps. Longer ones would only have longer slides.

Then one of the ways out with those steps and corners is drawn. There are too many to list, so the site counts them instead, one row
at a time.

Cut a maze between two rows. The way out crosses that cut in a few columns. To finish it, all you need to know is:

- which columns it crosses
- whether each crossing goes out or in
- which crossings belong to the same piece of the way out, so that it never closes into a ring

That is a *crossing pattern*. There are few of them, so the site can keep a table: for each exit, row and pattern, how many ways
there are to finish with exactly so many steps and corners left. It fills the table from the last row back to the first. Every
count is a whole number that a browser holds exactly.

With the table, drawing a way out is a walk from row 0 to row 14:

1. Pick the exit. An exit with twice as many ways out is twice as likely.
2. For each row, pick how the way out passes through it, again weighted by the number of ways to finish from there.

So every way out with those steps and corners is equally likely, and the walk can't get stuck.

Two details keep the result the same everywhere. The choices in a row are always tried in the same order: first by which
columns are joined (bit 0 is columns 0 and 1), then by the crossings to the next row, read as a base 3 number from column 0
(0 none, 1 out, 2 in). And every pick uses one random number, even when there is only one choice.

The table takes about 50 MB and a fraction of a second to build. That is why only the maze worker builds it, never the page.

## Step 3: the false paths

A false path is only a trap if it goes on for a while, so each is dug as deep as it can go.

1. Open the way out, and put its positions, without the start and the exit, in a random order.
2. Go through them, opening one step off the way out at each where a neighbour isn't in the maze yet, until 2 are open, or 4 in a
   maze of 25 moves or more.
3. Dig on from the newest end, one step at a time, to a random neighbour that isn't in the maze yet. When an end is stuck, go back to
   the one before it. Repeat until every end is stuck.
4. Go through the positions of the way out again in the same order, then the exit, then the start. At each, while a neighbour isn't
   in the maze yet, open a step to one and dig on as in 3.

Now every position is reached, with exactly one route between any two. The neighbours are looked at in the order right, left, out,
in, and picking one uses one random number.

## Step 4: is it good enough?

The exit must be the one with the most moves and push-backs together, and a tie goes to the lowest column. Sometimes a false path
leads to another possible exit with more. Then the way out drawn isn't the one that counts.

The maze must also be as hard as its number of moves says:

| Moves | Longest slide | Places to go wrong | Of those, deep |
| --- | --- | --- | --- |
| 18 to 24 | 6 positions at most | at least 4 | at least 1 |
| 25 to 35 | 5 at most | at least 6 | at least 2 |
| 36 to 48 | 4 at most | at least 8 | at least 3 |

A *place to go wrong* is a position on the way out, before the exit, with an opening that leads off it. It is *deep* when a false path
from it goes on for 3 positions or more.

If either check fails, the maze is drawn again from step 2, with the same steps and corners. A seed needs 5 tries on average, and
never more than 194.

## Example: seed 70

1. Seed 70 takes slot (70 × 40503) mod 65536 = 17162. That slot belongs to 23 moves, so its way out has 22 corners.
2. Its length can be 27, 28 or 29 steps, and 28 is picked. There are 4,666,692 such ways out: half end in column 0 and half in
   column 4.
3. The first maze isn't good enough, so it is drawn again. The second is, with its exit in column 4:

```
.---.   S   .---.
|       |   |
.---.   o   .---.
|   |   |       |
.   .   o---o   .
|   |       |   |
.   .   .---o   .
|   |   |   |   |
.   .---.   o   .
|           |   |
.   .   o---o   .
|   |   |       |
.---.   o   .---.
        |       |
o---o---o   .---.
|           |   |
o---o   .---.   .
    |       |
.---o---o   .---.
|       |   |   |
.   o---o   .   .
    |           |
o---o---.---.---.
|               |
o---o   .---.---.
    |
.---o---o   o---o
|       |   |   |
.---.   o---o   E
```

`S` is the start, `E` the exit, `o` the way out and `.` a position only on a false path. Lines are open edges. The way out is
`OOROOOLOOLLOROROLOLORORORIRO`: 28 steps in 23 moves, 1 of them a push-back. The maze has 4 places to go wrong and 10 dead ends.

## Changing the algorithm

People note their seed to print the same present again, so a change that gives any seed another maze breaks that promise. This
includes changing a preset's numbers, because step 1 uses them.

The browser tests make all 65,536 mazes and compare one fingerprint of the lot:

`4ece287e5b0a2508d41c9512f8d979f40d64826d18dff4e347d6e5bd4aed87b1`

It is the SHA-256 of one line for each seed, in order: `seed,moves,pushes,exitCol,right,down` and a newline. `right` and `down`
have a digit for each position, row by row: 1 if it is open to its right, or to the next row out. The tests also check every maze
on its own, with a checker that shares no code with the algorithm.

If you do mean to change the mazes, change this page, its fingerprint and `test/fixtures/seed-mazes.json` with the code.
