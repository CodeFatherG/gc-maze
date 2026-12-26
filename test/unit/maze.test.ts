import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  layOutMaze, requestMaze, difficultyOf, DEFAULT_KIND, GRIDS, LEVELS, MAX_SEED, MAZE_KINDS,
  type Cell, type Level, type MazeKind, type MazeOutcome,
} from '../../src/domain/maze-design/maze.ts';

const { cols: COLS, rows: ROWS, start: START } = GRIDS.sparse;

/** The outcome when it is Maze Accepted, else undefined (so a wrong kind fails the assertion that reads it). */
const ifAccepted = (o: MazeOutcome) => (o.kind === 'accepted' ? o : undefined);

const neighbours = ([c, r]: Cell): Cell[] => [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]];
const onGrid = ([c, r]: Cell) => c >= 0 && c < COLS && r >= 0 && r < ROWS;

test('a maze is sparse or dense, each with its own grid, and sparse unless asked', () => {
  assert.deepEqual([...MAZE_KINDS], ['sparse', 'dense']);
  assert.equal(DEFAULT_KIND, 'sparse');
  assert.deepEqual([GRIDS.sparse.cols, GRIDS.sparse.rows, [...GRIDS.sparse.start]], [5, 15, [2, 0]]);
  assert.deepEqual([GRIDS.dense.cols, GRIDS.dense.rows, [...GRIDS.dense.start]], [7, 22, [3, 0]]);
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
    assert.equal(m.moveSequence.length, m.route.length - 1, 'one letter for each position moved');
    const slides = m.moveSequence.match(/O+|I+|L+|R+/g) ?? [];
    assert.equal(m.stats.moves, slides.length, 'a slide in one direction is one move, however far');
    assert.equal(m.stats.pushes, slides.filter((slide) => slide[0] === 'I').length);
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

const pick = (start: number, level: Level, mazeKind: MazeKind = 'sparse') => ({ by: 'level', start, level, mazeKind }) as const;

test('requestMaze: invalid seeds are refused, also as the start of a pick', () => {
  for (const seed of [-1, 65536, 1.5, NaN, Infinity, '70', null]) {
    // @ts-expect-error the guard must also turn away text and a missing seed, which the types already refuse
    for (const request of [{ by: 'seed', seed }, pick(seed, 'easy')]) {
      // @ts-expect-error as above
      const o = requestMaze(request);
      assert.equal(o.kind, 'invalid-seed', String(seed));
      assert.equal(o.kind === 'invalid-seed' && o.seedEntered, seed);
    }
  }
});

test('requestMaze: a level the kind of maze does not have is never answered with another maze', () => {
  assert.throws(() => requestMaze(pick(70, 'expert')), /expert/);
  assert.throws(() => requestMaze({ by: 'level', start: 70, level: 'expert' }), /expert/, 'sparse unless asked');
});

test('requestMaze: every maze picked by level has that level', () => {
  for (const mazeKind of MAZE_KINDS) {
    for (const level of LEVELS[mazeKind]) {
      for (let start = 0; start < 65536; start += 8191) {
        const maze = ifAccepted(requestMaze(pick(start, level, mazeKind)))?.maze;
        assert.deepEqual(maze?.difficulty.levels, [level], `${mazeKind} ${level} from ${start}`);
      }
    }
  }
});

test('requestMaze: a typed seed is used as is, whatever its difficulty', () => {
  for (const [seed, dial, moves, pushes] of [[0, 40, 13, 1], [2, 40, 12, 0], [42, 160, 30, 4], [70, 60, 12, 1], [11893, 40, 14, 0], [65535, 100, 14, 1]]) {
    const o = requestMaze({ by: 'seed', seed });
    assert.equal(ifAccepted(o)?.seedUsed, seed);
    const maze = ifAccepted(o)?.maze;
    assert.deepEqual([maze?.difficulty.dial, maze?.stats.moves, maze?.stats.pushes], [dial, moves, pushes], `seed ${seed}`);
  }
});

test('requestMaze: a level takes its first seed from the start, wrapping past 65535 to 0', () => {
  const picked = (...args: Parameters<typeof pick>) => ifAccepted(requestMaze(pick(...args)))?.seedUsed;
  assert.equal(picked(0, 'easy'), 0, 'a start of that level is used');
  assert.equal(picked(70, 'easy'), 73);
  assert.equal(picked(71, 'normal'), 72);
  assert.equal(picked(70, 'hard'), 71, 'seed 70 lies between Easy and Normal');
  assert.equal(picked(65500, 'hard'), 65500);
  assert.equal(picked(65535, 'hard'), 3, 'the pick wraps to 0 and on to 3');
  assert.equal(picked(70, 'normal', 'dense'), 70);
  assert.equal(picked(70, 'expert', 'dense'), 71);
  assert.equal(picked(70, 'hard', 'dense'), 72);
  assert.equal(picked(65535, 'expert', 'dense'), 3);
});

test('a seed makes one sparse maze, the same whether or not sparse is asked for, and a dense maze of its own', () => {
  const [plain, sparse, dense] = [layOutMaze(70), layOutMaze(70, 'sparse'), layOutMaze(70, 'dense')];
  assert.deepEqual([plain.mazeKind, sparse.mazeKind, dense.mazeKind], ['sparse', 'sparse', 'dense']);
  assert.equal(sparse.moveSequence, plain.moveSequence);
  assert.notEqual(dense.moveSequence, sparse.moveSequence);
  const o = requestMaze({ by: 'seed', seed: 70, mazeKind: 'dense' });
  assert.equal(ifAccepted(o)?.maze.mazeKind, 'dense');
  assert.equal(ifAccepted(o)?.maze.moveSequence, dense.moveSequence);
});

test('a maze has the difficulty its seed was said to have', () => {
  for (const mazeKind of MAZE_KINDS) {
    for (const seed of [0, 70, 71, 72, 65535]) assert.deepEqual(layOutMaze(seed, mazeKind).difficulty, difficultyOf(seed, mazeKind));
  }
});
