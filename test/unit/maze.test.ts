import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  layOutMaze, judge, requestMaze, isAllowedDifficulty, COLS, ROWS, START, EASY, NORMAL, HARD, PRESETS, MAX_SEED,
  MOST_MOVES, MOST_PUSH_BACKS, type Cell, type Difficulty, type LaidOutMaze, type MazeOutcome,
} from '../../src/maze/maze.ts';
import { MEASUREMENTS, assertMedianUnder } from '../support/timing.ts';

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
    assert.equal(m.firstPull, m.isOpen([2, 0], [2, 1]));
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

// judge with hand-built stubs: judge reads only the stats and the first pull, so the rest is any real maze.
const ANY_MAZE = layOutMaze(70);
const stub = (moves: number, pushes: number, firstPull: boolean): LaidOutMaze =>
  ({ ...ANY_MAZE, stats: { moves, pushes, turns: 0, deadEnds: 0 }, firstPull });

test('judge: accepts at Normal boundaries, explains rejections', () => {
  assert.deepEqual(judge(stub(45, 5, true)), { accepted: true, reason: null });
  assert.deepEqual(judge(stub(44, 5, true)), { accepted: false, reason: 'too-easy' });
  assert.deepEqual(judge(stub(45, 4, true)), { accepted: false, reason: 'too-easy' });
  assert.deepEqual(judge(stub(60, 9, false)), { accepted: false, reason: 'no-first-pull' });
  assert.deepEqual(judge(stub(10, 0, false)), { accepted: false, reason: 'too-easy' }, 'difficulty is checked first');
  assert.deepEqual(judge(stub(30, 0, true), { minMoves: 30, minPushes: 0 }), { accepted: true, reason: null });
});

test('judge on real mazes', () => {
  assert.equal(judge(layOutMaze(70)).accepted, true);
  assert.equal(judge(layOutMaze(11893)).accepted, true);
  assert.equal(judge(layOutMaze(2)).reason, 'no-first-pull');
  assert.equal(judge(layOutMaze(22)).reason, 'no-first-pull');
  assert.equal(judge(layOutMaze(42)).reason, 'too-easy');
});

const pick = (start: number, difficulty: Difficulty, firstPull = true) =>
  ({ by: 'difficulty', start, difficulty, firstPull }) as const;

test('requestMaze: invalid seeds and difficulties are refused', () => {
  for (const seed of [-1, 65536, 1.5, NaN, Infinity, '70', null]) {
    // @ts-expect-error the guard must also turn away text and a missing seed, which the types already refuse
    const o = requestMaze({ by: 'seed', seed });
    assert.equal(o.kind, 'invalid-seed', String(seed));
    assert.equal(o.kind === 'invalid-seed' && o.seedEntered, seed);
  }
  // Below Easy, or not whole numbers: refused before any seed is tried.
  for (const difficulty of [{ minMoves: 29, minPushes: 0 }, { minMoves: 30, minPushes: -1 }, { minMoves: 30.5, minPushes: 0 },
    { minMoves: 45, minPushes: NaN }]) {
    const tried: number[] = [];
    const o = requestMaze(pick(70, difficulty), { onTry: (s) => tried.push(s) });
    assert.equal(o.kind, 'invalid-difficulty', JSON.stringify(difficulty));
    assert.equal(isAllowedDifficulty(difficulty), false, JSON.stringify(difficulty));
    assert.deepEqual(tried, []);
  }
  assert.equal(isAllowedDifficulty(EASY), true);
  assert.equal(isAllowedDifficulty({ minMoves: 1000, minPushes: 1000 }), true, 'there is no upper limit');
});

test('requestMaze: a typed seed is used as is, with no difficulty or first-pull check', () => {
  for (const [seed, moves, pushes, firstPull] of [[2, 48, 8, false], [42, 27, 0, true], [0, null, null, false],
    [65535, null, null, false], [11893, 58, 11, true]] as const) {
    const o = requestMaze({ by: 'seed', seed });
    assert.equal(o.kind, 'accepted', String(seed));
    assert.equal(ifAccepted(o)?.seedUsed, seed);
    assert.equal(ifAccepted(o)?.firstPullRequired, false, 'a typed seed never requires a first pull');
    assert.equal(ifAccepted(o)?.maze.firstPull, firstPull, `seed ${seed} first pull`);
    if (moves !== null) assert.deepEqual([ifAccepted(o)?.maze.stats.moves, ifAccepted(o)?.maze.stats.pushes], [moves, pushes]);
  }
});

test('requestMaze: picking by difficulty starts at the given seed and wraps past 65535 to 0', () => {
  const tried: number[] = [];
  let o = requestMaze(pick(70, HARD), { onTry: (s) => tried.push(s) });
  assert.equal(ifAccepted(o)?.seedUsed, 1131);
  assert.equal(ifAccepted(o)?.firstPullRequired, true);
  assert.deepEqual(tried, Array.from({ length: 1131 - 70 + 1 }, (_, i) => i + 70));

  tried.length = 0;
  o = requestMaze(pick(65500, HARD), { onTry: (s) => tried.push(s) });
  assert.equal(ifAccepted(o)?.seedUsed, 1131, 'Hard has no seed above 65481, so the pick wraps to 0');
  assert.deepEqual(tried.slice(0, 3), [65500, 65501, 65502]);
  assert.deepEqual(tried.slice(35, 38), [65535, 0, 1]);
  assert.equal(tried.at(-1), 1131);

  o = requestMaze(pick(65481, NORMAL));
  assert.equal(ifAccepted(o)?.seedUsed, 65481, 'a start that fits is used');
  o = requestMaze(pick(10, EASY));
  assert.equal(ifAccepted(o)?.seedUsed, 10, 'Easy takes 32 moves and no push-backs');
  assert.deepEqual([ifAccepted(o)?.maze.stats.moves, ifAccepted(o)?.maze.stats.pushes], [32, 0]);
  o = requestMaze(pick(10, NORMAL));
  assert.equal(ifAccepted(o)?.seedUsed, 70, 'seed 10 is too easy for Normal');
});

test('requestMaze: every maze Hard picks has at least 50 moves, 7 push-backs and a first pull', () => {
  for (let start = 0; start < 65536; start += 1638) {
    const o = requestMaze(pick(start, HARD));
    const maze = ifAccepted(o)?.maze;
    assert.ok(maze, `Hard from ${start}`);
    assert.ok(maze.stats.moves >= 50 && maze.stats.pushes >= 7 && maze.firstPull, `seed ${maze.seed}`);
  }
});

test('requestMaze: with the first pull not required, a maze without one can be picked', () => {
  let o = requestMaze(pick(2, NORMAL, false));
  assert.equal(ifAccepted(o)?.seedUsed, 2);
  assert.equal(ifAccepted(o)?.maze.firstPull, false);
  assert.equal(ifAccepted(o)?.firstPullRequired, false);
  o = requestMaze(pick(2, NORMAL, true));
  assert.equal(ifAccepted(o)?.seedUsed, 70, 'seed 2 has no first pull, so a pick that requires one moves on');
});

test('requestMaze: every seed is tried once before no seed fits', () => {
  // No seed has both 64 moves and 13 push-backs, though each alone is reached.
  const seen = new Uint8Array(65536);
  let tries = 0;
  const o = requestMaze(pick(40000, { minMoves: MOST_MOVES, minPushes: MOST_PUSH_BACKS }, false), {
    onTry: (s) => { tries++; seen[s]++; },
  });
  assert.deepEqual(o, { kind: 'no-seed-fits', difficulty: { minMoves: 64, minPushes: 13 }, firstPull: false });
  assert.equal(tries, 65536);
  assert.ok(seen.every((n) => n === 1), 'each seed exactly once');
});

test('requestMaze: no seed reaches more than 64 moves or 13 push-backs, so a higher demand is answered at once', () => {
  let moves = 0;
  let pushes = 0;
  for (let s = 0; s <= MAX_SEED; s++) {
    const { stats } = layOutMaze(s);
    moves = Math.max(moves, stats.moves);
    pushes = Math.max(pushes, stats.pushes);
  }
  assert.deepEqual([MOST_MOVES, MOST_PUSH_BACKS], [moves, pushes]);
  for (const difficulty of [{ minMoves: 65, minPushes: 5 }, { minMoves: 45, minPushes: 14 }]) {
    const tried: number[] = [];
    const o = requestMaze(pick(0, difficulty), { onTry: (s) => tried.push(s) });
    assert.deepEqual(o, { kind: 'no-seed-fits', difficulty, firstPull: true });
    assert.deepEqual(tried, []);
  }
});

test('requestMaze: the worst Normal gap is searched fast', () => {
  // 45581 is accepted; the next acceptable seed is 46042, so starting at 45582 walks the whole 460-seed gap.
  const took: number[] = [];
  for (let i = 0; i < MEASUREMENTS; i++) {
    const t = performance.now();
    const o = requestMaze(pick(45582, NORMAL));
    took.push(performance.now() - t);
    assert.equal(ifAccepted(o)?.seedUsed, 46042);
  }
  assertMedianUnder('search of the worst gap', 1000, took);
});
