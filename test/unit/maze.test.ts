import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  layOutMaze, judge, requestMaze, COLS, ROWS, START, NORMAL, MAX_SEED,
  type Cell, type LaidOutMaze, type MazeOutcome,
} from '../../src/maze/maze.ts';
import { MEASUREMENTS, assertMedianUnder } from '../support/timing.ts';

/** The outcome when it is Maze Accepted, else undefined (so a wrong kind fails the assertion that reads it). */
const ifAccepted = (o: MazeOutcome) => (o.kind === 'accepted' ? o : undefined);

const neighbours = ([c, r]: Cell): Cell[] => [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]];
const onGrid = ([c, r]: Cell) => c >= 0 && c < COLS && r >= 0 && r < ROWS;

test('constants', () => {
  assert.equal(COLS, 5);
  assert.equal(ROWS, 15);
  assert.deepEqual([...START], [2, 0]);
  assert.deepEqual({ ...NORMAL }, { minMoves: 45, minPushes: 5 });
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

test('requestMaze: invalid seeds', () => {
  for (const seed of [-1, 65536, 1.5, NaN, Infinity, '70', null]) {
    for (const search of [true, false]) {
      // @ts-expect-error the guard must also turn away text and a missing seed, which the types already refuse
      const o = requestMaze({ seed, search });
      assert.equal(o.kind, 'invalid-seed', String(seed));
      assert.equal(o.seedEntered, seed);
    }
  }
});

test('requestMaze: search off accepts or rejects the seed itself', () => {
  const tried: number[] = [];
  let o = requestMaze({ seed: 2, search: false }, { onTry: (s) => tried.push(s) });
  assert.deepEqual(o, { kind: 'rejected', seedEntered: 2, reason: 'no-first-pull' });
  assert.deepEqual(tried, [2]);
  o = requestMaze({ seed: 42, search: false });
  assert.deepEqual(o, { kind: 'rejected', seedEntered: 42, reason: 'too-easy' });
  o = requestMaze({ seed: 11893, search: false });
  assert.equal(o.kind, 'accepted');
  assert.equal(ifAccepted(o)?.seedUsed, 11893);
  assert.equal(ifAccepted(o)?.maze.stats.moves, 58);
});

test('requestMaze: search walks upward and does not wrap', () => {
  const tried: number[] = [];
  let o = requestMaze({ seed: 2, search: true }, { onTry: (s) => tried.push(s) });
  assert.equal(o.kind, 'accepted');
  assert.equal(o.seedEntered, 2);
  assert.equal(ifAccepted(o)?.seedUsed, 70);
  assert.deepEqual(tried, Array.from({ length: 69 }, (_, i) => i + 2));

  tried.length = 0;
  o = requestMaze({ seed: 65482, search: true }, { onTry: (s) => tried.push(s) });
  assert.deepEqual(o, { kind: 'exhausted', seedEntered: 65482 });
  assert.equal(tried.at(-1), 65535);
  assert.equal(tried.length, 65535 - 65482 + 1);

  o = requestMaze({ seed: 65481, search: true });
  assert.equal(ifAccepted(o)?.seedUsed, 65481);
  o = requestMaze({ seed: 65535, search: true });
  assert.equal(o.kind, 'exhausted');
});

test('requestMaze: the worst Normal gap is searched fast', () => {
  // 45581 is accepted; the next acceptable seed is 46042, so starting at 45582 walks the whole 460-seed gap.
  const took: number[] = [];
  for (let i = 0; i < MEASUREMENTS; i++) {
    const t = performance.now();
    const o = requestMaze({ seed: 45582, search: true });
    took.push(performance.now() - t);
    assert.equal(ifAccepted(o)?.seedUsed, 46042);
  }
  assertMedianUnder('search of the worst gap', 1000, took);
});
