# How a seed becomes a maze

Every seed from 0 to 65535 makes one maze, and always the same one. Every maze can be solved, starts with a pull and has at
least 30 moves, so no seed is ever refused.

The trick is the order of work. The site first decides how long and how winding the way out is, then draws a way out with
exactly those numbers, and only then adds the false paths. It never makes a maze and throws it away for being too easy.

```mermaid
flowchart TD
  S[Seed, 0 to 65535] --> N[1. Look up the seed's moves and push-backs]
  N --> R[2. Draw a way out with exactly those numbers]
  R --> F[3. Add false paths until every position is reached]
  F --> X{4. Is the way out's exit<br/>the best of the four?}
  X -- yes --> M[The seed's maze]
  X -- no --> R
```

The code is in `src/maze/`:

| File | What it does |
| --- | --- |
| `seed-numbers.ts` | Step 1: shares the seeds between the sizes of maze |
| `routes.ts` | Step 2: counts every possible way out, and draws one |
| `maze.ts` | Steps 3 and 4, and the pick by difficulty |
| `grid.ts`, `difficulty.ts` | The grid, the presets, the limits, and what fits a difficulty |
| `sizes.ts` | The sizes of maze there are, as a short list the page can use without counting routes |

## The grid

A maze is 5 columns by 15 rows: 75 positions. Row 0 is the drawer closed, row 14 is the last row before it comes out. The start
is the middle column of row 0. The exit is in row 14, in column 0, 1, 3 or 4, never straight ahead.

A move goes one position: out (`O`, a pull), in (`I`, a push-back), right (`R`) or left (`L`). The first move is always a pull,
because that is what shows the seed number behind the front panel.

A maze's *size* here means its number of moves and push-backs, written 44/5 for 44 moves and 5 push-backs.

## Random numbers

All the choices below come from one stream of random numbers, `mulberry32(seed)`. It uses only whole-number steps that every
browser does the same way. The stream starts at the seed and runs on to the end, also when a maze is drawn again.

## Step 1: the seed's moves and push-backs

Some sizes are impossible: no way out has 30 moves and 27 push-backs, for example. From 30 moves up, 763 sizes are possible. The
longest ways out have 74 moves, which visits all 75 positions, and the most push-backs is 27. One size, 74/27, has both.

The 65,536 seeds are shared between those 763 sizes:

```mermaid
flowchart TD
  A[List the 763 possible sizes,<br/>by moves, then push-backs] --> B[Give each size 20 seeds]
  B --> C[Share the other 50,276 seeds between<br/>the 36 sizes close to a preset]
  C --> D[Lay the sizes out in a row of 65,536 slots,<br/>one slot for each seed a size has]
  D --> E["A seed takes slot<br/>(seed × 40503) mod 65536"]
```

- *Close to a preset* means within 2 moves and 1 push-back of Easy (30/0), Normal (45/5) or Hard (50/7). Those sizes get 1,416
  seeds each, and the first 20 of them one more.
- 40503 is odd, so every slot goes to exactly one seed. It is also large, so neighbouring seeds land far apart and make mazes of
  different sizes.

Because this step needs no maze, a pick by difficulty is quick. It looks up seed after seed, from a random start, until one has
a size that fits, and makes only that maze. A size fits when it is within 2 moves and 1 push-back of the numbers asked for, or, if
the Maker asked for at least those numbers, when it has them or more. The page knows the 763 sizes, so it refuses a request that none
fits before looking for a seed.

## Step 2: the way out

Many sizes have billions of ways out, too many to list, so the site counts them instead, one row at a time.

Cut a maze between two rows. The way out crosses that cut in a few columns. To finish it, all you need to know is:

- which columns it crosses
- whether each crossing goes out or in
- which crossings belong to the same piece of the way out, so that it never closes into a ring

That is a *crossing pattern*. There are few of them, so the site can keep a table: for each exit, row and pattern, how many ways
there are to finish with exactly so many moves and push-backs left. It fills the table from the last row back to the first. Every
count is a whole number that a browser holds exactly.

With the table, drawing a way out is a walk from row 0 to row 14:

1. Pick the exit. An exit with twice as many ways out is twice as likely.
2. For each row, pick how the way out passes through it, again weighted by the number of ways to finish from there.

So every way out of the seed's size is equally likely, and the walk can't get stuck.

Two details keep the result the same everywhere. The choices in a row are always tried in the same order: first by which
columns are joined (bit 0 is columns 0 and 1), then by the crossings to the next row, read as a base 3 number from column 0
(0 none, 1 out, 2 in). And every pick uses one random number, even when there is only one choice.

The table takes about 32 MB and a fraction of a second to build. That is why only the maze worker builds it, never the page.

## Step 3: the false paths

1. Open the way out, and put its positions in a list in random order.
2. Take a position from the list: three times in four the newest, otherwise any.
3. If it has a neighbour that isn't in the maze yet, open the edge to one of them at random and add that neighbour to the list.
   If not, drop the position from the list.
4. Repeat from 2 until the list is empty.

Now every position is reached, with exactly one route between any two. The neighbours are looked at in the order right, left, out,
in.

## Step 4: the exit

The exit must be the one with the highest score, where score = moves + 3 × push-backs + turns, and a tie goes to the lowest
column. Sometimes a false path leads to another possible exit with a higher score. Then the maze is drawn again from step 2,
with the same moves and push-backs. A seed needs 1.7 tries on average, and never more than 37.

## Example: seed 70

1. Seed 70 takes slot (70 × 40503) mod 65536 = 17162. That slot belongs to size 44/5, so its way out has 44 moves and 5
   push-backs.
2. 99,642,886,510 ways out have that size: half end in column 0 and half in column 4.
3. The first maze has a better exit than the one drawn, so it is drawn again. The second is right, with its exit in column 0:

```
.---.---S   .---.
|       |       |
.   o---o   .---.
|   |       |
.   o---o---o---o
|               |
.---.   o---o   o
        |   |   |
o---o---o   o   o
|           |   |
o---o---.   o---o
    |   |   |
.   o   .   .   .
|   |       |   |
o---o   .   .   .
|       |   |   |
o---o   .---.---.
|   |   |
.   o   .   o---o
|   |       |   |
.   o---o---o   o
                |
o---o---o   .---o
|   |   |       |
o   .   o---o   o
|           |   |
o---o   .   o---o
    |   |       |
E---o   .---.---.
```

`S` is the start, `E` the exit, `o` the way out and `.` a position only on a false path. Lines are open edges. The way out is
`OLORRROOOLIILOLLOROOLOROORRIROOOOLILILLOOROL`: 44 moves, 5 push-backs, 29 turns. The maze has 11 dead ends.

## Changing the algorithm

People note their seed to print the same present again, so a change that gives any seed another maze breaks that promise. This
includes changing a preset's numbers, because step 1 uses them.

The tests make all 65,536 mazes, in Node and in a browser, and compare one fingerprint of the lot:

`b54257ad48a60e047890f5269cef5e960c5977e89982296e9ce26acc3bcc7e04`

It is the SHA-256 of one line for each seed, in order: `seed,moves,pushes,exitCol,right,down` and a newline. `right` and `down`
have a digit for each position, row by row: 1 if it is open to its right, or to the next row out. The tests also check every maze
on its own, with a checker that shares no code with the algorithm.

If you do mean to change the mazes, change this page, its fingerprint and `test/fixtures/seed-mazes.json` with the code.
