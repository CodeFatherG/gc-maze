import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  layOutMaze, requestMaze, isAllowedDifficulty, COLS, ROWS, START, EASY, NORMAL, HARD, PRESETS, MAX_SEED,
  MOST_MOVES, MOST_PUSH_BACKS, type Cell, type Difficulty, type MazeOutcome,
} from '../../src/maze/maze.ts';

/** The outcome when it is Maze Accepted, else undefined (so a wrong kind fails the assertion that reads it). */
const ifAccepted = (o: MazeOutcome) => (o.kind === 'accepted' ? o : undefined);

const neighbours = ([c, r]: Cell): Cell[] => [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]];
const onGrid = ([c, r]: Cell) => c >= 0 && c < COLS && r >= 0 && r < ROWS;

test('the presets are Easy 30/0, Normal 45/5 and Hard 50/7', () => {
  assert.equal(COLS, 5);
  assert.equal(ROWS, 15);
  assert.deepEqual([...START], [2, 0]);
  assert.deepEqual({ ...EASY }, { minMoves: 30, minPushes: 0 });
  assert.deepEqual({ ...NORMAL }, { minMoves: 45, minPushes: 5 });
  assert.deepEqual({ ...HARD }, { minMoves: 50, minPushes: 7 });
  assert.deepEqual(Object.keys(PRESETS), ['easy', 'normal', 'hard']);
  assert.equal(PRESETS.easy, EASY);
  assert.equal(PRESETS.normal, NORMAL);
  assert.equal(PRESETS.hard, HARD);
  assert.equal(MAX_SEED, 65535);
});

test('mazes for seeds 0-199 are perfect, with a valid route', () => {
  for (let seed = 0; seed < 200; seed++) {
    const m = layOutMaze(seed);
    assert.equal(m.seed, seed);
    let openings = 0;
    for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
      if (m.isOpen([c, r], [c + 1, r])) openings++;
      if (m.isOpen([c, r], [c, r + 1])) openings++;
    }
    assert.equal(openings, 74, `seed ${seed} openings`);
    // every position reachable from START
    const seen = new Set([START.join()]);
    const q: Cell[] = [[START[0], START[1]]];
    while (q.length) {
      const x = q.shift()!; // the loop runs only while the queue has items
      for (const n of neighbours(x)) {
        if (m.isOpen(x, n) && !seen.has(n.join())) { seen.add(n.join()); q.push(n); }
      }
    }
    assert.equal(seen.size, 75, `seed ${seed} reachability`);
    // route
    assert.deepEqual(m.route[0], [2, 0]);
    assert.deepEqual(m.route.at(-1), [m.exitCol, 14]);
    assert.ok([0, 1, 3, 4].includes(m.exitCol));
    for (let i = 1; i < m.route.length; i++) assert.ok(m.isOpen(m.route[i - 1], m.route[i]));
    assert.equal(m.moveSequence.length, m.stats.moves);
    assert.equal(m.route.length - 1, m.stats.moves);
  }
});

test('isOpen is symmetric, false for non-neighbours and off-grid positions', () => {
  const m = layOutMaze(70);
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
    for (const n of neighbours([c, r])) {
      if (onGrid(n)) assert.equal(m.isOpen([c, r], n), m.isOpen(n, [c, r]));
      else assert.equal(m.isOpen([c, r], n), false, `[${c},${r}]-[${n}]`);
    }
  }
  assert.equal(m.isOpen([0, 0], [0, 0]), false);
  assert.equal(m.isOpen([0, 0], [1, 1]), false);
  assert.equal(m.isOpen([0, 0], [0, 2]), false);
  assert.equal(m.isOpen([-1, 0], [0, 0]), false);
  for (let r = 0; r < ROWS; r++) assert.equal(m.isOpen([4, r], [5, r]), false);
});

const pick = (start: number, difficulty: Difficulty) => ({ by: 'difficulty', start, difficulty }) as const;

test('requestMaze: invalid seeds and difficulties are refused', () => {
  for (const seed of [-1, 65536, 1.5, NaN, Infinity, '70', null]) {
    // @ts-expect-error the guard must also turn away text and a missing seed, which the types already refuse
    const o = requestMaze({ by: 'seed', seed });
    assert.equal(o.kind, 'invalid-seed', String(seed));
    assert.equal(o.kind === 'invalid-seed' && o.seedEntered, seed);
  }
  // Below Easy, or not whole numbers.
  for (const difficulty of [{ minMoves: 29, minPushes: 0 }, { minMoves: 30, minPushes: -1 }, { minMoves: 30.5, minPushes: 0 },
    { minMoves: 45, minPushes: NaN }]) {
    const o = requestMaze(pick(70, difficulty));
    assert.equal(o.kind, 'invalid-difficulty', JSON.stringify(difficulty));
    assert.equal(isAllowedDifficulty(difficulty), false, JSON.stringify(difficulty));
  }
  assert.equal(isAllowedDifficulty(EASY), true);
  assert.equal(isAllowedDifficulty({ minMoves: 1000, minPushes: 1000 }), true, 'there is no upper limit');
});

test('requestMaze: every maze Hard picks has at least 50 moves and 7 push-backs', () => {
  for (let start = 0; start < 65536; start += 1638) {
    const o = requestMaze(pick(start, HARD));
    const maze = ifAccepted(o)?.maze;
    assert.ok(maze, `Hard from ${start}`);
    assert.ok(maze.stats.moves >= 50 && maze.stats.pushes >= 7, `seed ${maze.seed}`);
  }
});

test('requestMaze: a typed seed is used as is', () => {
  for (const [seed, moves, pushes] of [[0, 30, 0], [2, 43, 6], [42, 68, 19], [11893, 43, 4], [65535, 46, 4]] as const) {
    const o = requestMaze({ by: 'seed', seed });
    assert.equal(o.kind, 'accepted', String(seed));
    assert.equal(ifAccepted(o)?.seedUsed, seed);
    assert.deepEqual([ifAccepted(o)?.maze.stats.moves, ifAccepted(o)?.maze.stats.pushes], [moves, pushes], `seed ${seed}`);
  }
});

test('requestMaze: picking by difficulty takes the first fitting seed from the start, wrapping past 65535 to 0', () => {
  const picked = (start: number, difficulty: Difficulty) => ifAccepted(requestMaze(pick(start, difficulty)))?.seedUsed;
  assert.equal(picked(70, HARD), 76);
  assert.equal(picked(70, NORMAL), 71, 'seed 70 has 44 moves, one too few for Normal');
  assert.equal(picked(65500, HARD), 65500, 'a start that fits is used');
  assert.equal(picked(65535, HARD), 3, 'seed 65535 has 4 push-backs, so the pick wraps to 0 and on to 3');
  assert.equal(picked(0, EASY), 0, 'Easy takes 30 moves and no push-backs');
});

test('requestMaze: every demand up to the hardest maze is met, and one beyond it is refused', () => {
  assert.deepEqual([MOST_MOVES, MOST_PUSH_BACKS], [74, 27]);
  for (let minMoves = 30; minMoves <= 74; minMoves++) {
    for (let minPushes = 0; minPushes <= 27; minPushes++) {
      const stats = ifAccepted(requestMaze(pick(0, { minMoves, minPushes })))?.maze.stats;
      assert.ok(stats && stats.moves >= minMoves && stats.pushes >= minPushes, `at least ${minMoves}/${minPushes}`);
    }
  }
  assert.equal(ifAccepted(requestMaze(pick(0, { minMoves: 65, minPushes: 5 })))?.seedUsed, 21);
  assert.equal(ifAccepted(requestMaze(pick(0, { minMoves: 74, minPushes: 27 })))?.seedUsed, 4105);
  for (const difficulty of [{ minMoves: 75, minPushes: 0 }, { minMoves: 30, minPushes: 28 }]) {
    assert.deepEqual(requestMaze(pick(0, difficulty)), { kind: 'no-seed-fits', difficulty });
  }
});
