import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  layOutMaze, requestMaze, rangeOf, isAllowedDifficulty, noSeedFits, DEFAULT_KIND, DIFFICULTIES, GRIDS, MAX_SEED, MAZE_KINDS,
  type Cell, type Difficulty, type MazeOutcome,
} from '../../src/domain/maze-design/maze.ts';
import { movesFor } from '../../src/domain/maze-design/seed-numbers.ts';

const { cols: COLS, rows: ROWS, start: START } = GRIDS.sparse;
const { presets: PRESETS } = DIFFICULTIES.sparse;

/** The outcome when it is Maze Accepted, else undefined (so a wrong kind fails the assertion that reads it). */
const ifAccepted = (o: MazeOutcome) => (o.kind === 'accepted' ? o : undefined);

const neighbours = ([c, r]: Cell): Cell[] => [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]];
const onGrid = ([c, r]: Cell) => c >= 0 && c < COLS && r >= 0 && r < ROWS;

test('a maze is sparse or dense, each with its own grid, range of moves and presets, and sparse unless asked', () => {
  assert.deepEqual([...MAZE_KINDS], ['sparse', 'dense']);
  assert.equal(DEFAULT_KIND, 'sparse');
  assert.deepEqual([GRIDS.sparse.cols, GRIDS.sparse.rows, [...GRIDS.sparse.start]], [5, 15, [2, 0]]);
  assert.deepEqual([GRIDS.dense.cols, GRIDS.dense.rows, [...GRIDS.dense.start]], [7, 22, [3, 0]]);
  assert.deepEqual({ ...DIFFICULTIES.sparse.presets }, { easy: 20, normal: 30, hard: 40 });
  assert.deepEqual({ ...DIFFICULTIES.dense.presets }, { easy: 50, normal: 70, hard: 90 });
  assert.deepEqual([DIFFICULTIES.sparse.fewest, DIFFICULTIES.sparse.most], [18, 48]);
  assert.deepEqual([DIFFICULTIES.dense.fewest, DIFFICULTIES.dense.most], [40, 100]);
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

const pick = (start: number, difficulty: Difficulty) => ({ by: 'difficulty', start, difficulty }) as const;

test('requestMaze: invalid seeds and difficulties are refused', () => {
  for (const seed of [-1, 65536, 1.5, NaN, Infinity, '70', null]) {
    // @ts-expect-error the guard must also turn away text and a missing seed, which the types already refuse
    const o = requestMaze({ by: 'seed', seed });
    assert.equal(o.kind, 'invalid-seed', String(seed));
    assert.equal(o.kind === 'invalid-seed' && o.seedEntered, seed);
  }
  // Fewer moves than any maze has, or not a whole number.
  for (const moves of [17, -20, 20.5, NaN]) {
    for (const meaning of ['close', 'at-least'] as const) {
      assert.equal(requestMaze(pick(70, { moves, meaning })).kind, 'invalid-difficulty', String(moves));
      assert.equal(isAllowedDifficulty({ moves, meaning }), false, String(moves));
    }
  }
  assert.equal(isAllowedDifficulty({ moves: 18, meaning: 'close' }), true);
  assert.equal(isAllowedDifficulty({ moves: 1000, meaning: 'close' }), true, 'there is no upper limit');
});

test('requestMaze: every maze a preset picks is close to its moves', () => {
  for (const [name, moves] of Object.entries(PRESETS)) {
    for (let start = 0; start < 65536; start += 1638) {
      const maze = ifAccepted(requestMaze(pick(start, { moves, meaning: 'close' })))?.maze;
      assert.ok(maze, `${name} from ${start}`);
      assert.ok(Math.abs(maze.stats.moves - moves) <= 2, `${name} gave seed ${maze.seed}: ${maze.stats.moves} moves`);
    }
  }
});

test('requestMaze: a typed seed is used as is', () => {
  for (const [seed, moves, pushes] of [[0, 18, 0], [2, 22, 0], [42, 46, 7], [11893, 21, 0], [65535, 29, 1]] as const) {
    const o = requestMaze({ by: 'seed', seed });
    assert.equal(o.kind, 'accepted', String(seed));
    assert.equal(ifAccepted(o)?.seedUsed, seed);
    assert.deepEqual([ifAccepted(o)?.maze.stats.moves, ifAccepted(o)?.maze.stats.pushes], [moves, pushes], `seed ${seed}`);
  }
});

test('requestMaze: picking by difficulty takes the first fitting seed from the start, wrapping past 65535 to 0', () => {
  const picked = (start: number, moves: number, meaning: Difficulty['meaning']) =>
    ifAccepted(requestMaze(pick(start, { moves, meaning })))?.seedUsed;
  assert.equal(picked(0, PRESETS.easy, 'close'), 0, 'a start that fits is used: 18 moves is close to 20');
  assert.equal(picked(70, PRESETS.easy, 'close'), 73);
  assert.equal(picked(70, PRESETS.normal, 'close'), 72);
  assert.equal(picked(71, PRESETS.normal, 'close'), 72, 'seed 71 has 42 moves, too many to be close to 30');
  assert.equal(picked(70, PRESETS.hard, 'close'), 71, 'seed 70 has 23 moves, too few to be close to 40');
  assert.equal(picked(65500, PRESETS.hard, 'close'), 65500);
  assert.equal(picked(65535, PRESETS.hard, 'close'), 3, 'seed 65535 has 29 moves, so the pick wraps to 0 and on to 3');
  assert.equal(picked(70, PRESETS.normal, 'at-least'), 71);
  assert.equal(picked(70, PRESETS.hard, 'at-least'), 71);
  assert.equal(picked(65535, PRESETS.hard, 'at-least'), 3);
});

test('a request finds a maze whenever any seed has one, and is refused with a number that works when none does', () => {
  const counts = [...new Set(Array.from({ length: 65536 }, (_, seed) => movesFor(seed)))];
  for (const meaning of ['close', 'at-least'] as const) {
    for (let moves = 18; moves <= 60; moves++) {
      const asked: Difficulty = { moves, meaning };
      const name = `${meaning} ${moves}`;
      const fit = counts.filter((count) => (meaning === 'close' ? Math.abs(count - moves) <= 2 : count >= moves));
      const outcome = requestMaze(pick(0, asked));
      if (fit.length) {
        const made = ifAccepted(outcome)?.maze.stats.moves;
        assert.ok(made && fit.includes(made), name);
        assert.deepEqual(rangeOf(asked), { fewest: Math.min(...fit), most: Math.max(...fit) }, name);
        continue;
      }
      assert.equal(rangeOf(asked), null, name);
      assert.deepEqual(outcome, { kind: 'no-seed-fits', difficulty: asked, suggestion: 48, mazeKind: 'sparse' }, name);
      assert.equal(requestMaze(pick(0, { moves: 48, meaning })).kind, 'accepted', `${name}: the suggestion works`);
    }
  }
  assert.ok(rangeOf({ moves: 50, meaning: 'close' }), '48 is close to 50');
  assert.equal(rangeOf({ moves: 51, meaning: 'close' }), null);
  assert.ok(rangeOf({ moves: 48, meaning: 'at-least' }));
  assert.equal(rangeOf({ moves: 49, meaning: 'at-least' }), null);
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

test('a dense pick takes the first fitting dense seed from the start, wrapping past 65535 to 0', () => {
  for (const moves of Object.values(DIFFICULTIES.dense.presets)) {
    for (const start of [0, 70, 65535]) {
      let seed = start;
      while (Math.abs(movesFor(seed, 'dense') - moves) > 2) seed = (seed + 1) % 65536;
      const made = ifAccepted(requestMaze({ ...pick(start, { moves, meaning: 'close' }), mazeKind: 'dense' }));
      assert.equal(made?.seedUsed, seed, `${moves} moves from ${start}`);
      assert.equal(made?.maze.stats.moves, movesFor(seed, 'dense'), `${moves} moves from ${start}`);
    }
  }
});

test('dense mazes have 40 to 100 moves, and a request outside that is refused with a number that works', () => {
  assert.equal(isAllowedDifficulty({ moves: 39, meaning: 'close' }, 'dense'), false);
  assert.equal(isAllowedDifficulty({ moves: 40, meaning: 'close' }, 'dense'), true);
  const tooFew: Difficulty = { moves: 39, meaning: 'close' };
  assert.deepEqual(requestMaze({ ...pick(0, tooFew), mazeKind: 'dense' }), { kind: 'invalid-difficulty', difficulty: tooFew, mazeKind: 'dense' });
  assert.deepEqual(rangeOf({ moves: 40, meaning: 'close' }, 'dense'), { fewest: 40, most: 42 });
  assert.deepEqual(rangeOf({ moves: 102, meaning: 'close' }, 'dense'), { fewest: 100, most: 100 });
  assert.deepEqual(rangeOf({ moves: 90, meaning: 'at-least' }, 'dense'), { fewest: 90, most: 100 });
  for (const difficulty of [{ moves: 103, meaning: 'close' }, { moves: 101, meaning: 'at-least' }] as const) {
    const refused = { kind: 'no-seed-fits', difficulty, suggestion: 100, mazeKind: 'dense' };
    assert.equal(rangeOf(difficulty, 'dense'), null);
    assert.deepEqual(noSeedFits(difficulty, 'dense'), refused);
    assert.deepEqual(requestMaze({ ...pick(0, difficulty), mazeKind: 'dense' }), refused);
  }
});
