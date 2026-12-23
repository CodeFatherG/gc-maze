import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  layOutMaze, requestMaze, rangeOf, isAllowedDifficulty, COLS, ROWS, START, EASY, NORMAL, HARD, PRESETS, MAX_SEED,
  MOST_MOVES, MOST_PUSH_BACKS, type Cell, type Difficulty, type MazeOutcome, type Size,
} from '../../src/domain/maze-design/maze.ts';
import { numbersFor } from '../../src/domain/maze-design/seed-numbers.ts';

/** The outcome when it is Maze Accepted, else undefined (so a wrong kind fails the assertion that reads it). */
const ifAccepted = (o: MazeOutcome) => (o.kind === 'accepted' ? o : undefined);

const neighbours = ([c, r]: Cell): Cell[] => [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]];
const onGrid = ([c, r]: Cell) => c >= 0 && c < COLS && r >= 0 && r < ROWS;

test('the presets are Easy 30/0, Normal 45/5 and Hard 50/7', () => {
  assert.equal(COLS, 5);
  assert.equal(ROWS, 15);
  assert.deepEqual([...START], [2, 0]);
  assert.deepEqual({ ...EASY }, { moves: 30, pushes: 0 });
  assert.deepEqual({ ...NORMAL }, { moves: 45, pushes: 5 });
  assert.deepEqual({ ...HARD }, { moves: 50, pushes: 7 });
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
  for (const size of [{ moves: 29, pushes: 0 }, { moves: 30, pushes: -1 }, { moves: 30.5, pushes: 0 }, { moves: 45, pushes: NaN }]) {
    for (const meaning of ['close', 'at-least'] as const) {
      assert.equal(requestMaze(pick(70, { ...size, meaning })).kind, 'invalid-difficulty', JSON.stringify(size));
    }
    assert.equal(isAllowedDifficulty(size), false, JSON.stringify(size));
  }
  assert.equal(isAllowedDifficulty(EASY), true);
  assert.equal(isAllowedDifficulty({ moves: 1000, pushes: 1000 }), true, 'there is no upper limit');
});

test('requestMaze: every maze a preset picks is close to its numbers', () => {
  for (const [name, { moves, pushes }] of Object.entries(PRESETS)) {
    for (let start = 0; start < 65536; start += 1638) {
      const maze = ifAccepted(requestMaze(pick(start, { moves, pushes, meaning: 'close' })))?.maze;
      assert.ok(maze, `${name} from ${start}`);
      const { stats } = maze;
      assert.ok(Math.abs(stats.moves - moves) <= 2 && Math.abs(stats.pushes - pushes) <= 1 && stats.moves >= 30,
        `${name} gave seed ${maze.seed}: ${stats.moves}/${stats.pushes}`);
    }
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
  const picked = (start: number, size: Size, meaning: Difficulty['meaning']) =>
    ifAccepted(requestMaze(pick(start, { ...size, meaning })))?.seedUsed;
  assert.equal(picked(70, HARD, 'close'), 74);
  assert.equal(picked(70, NORMAL, 'close'), 70, 'a start that fits is used: 44 moves is close to 45');
  assert.equal(picked(71, NORMAL, 'close'), 72, 'seed 71 has 57 moves, too many to be close to 45');
  assert.equal(picked(65500, HARD, 'close'), 65500);
  assert.equal(picked(65535, HARD, 'close'), 1, 'seed 65535 has 46 moves, so the pick wraps to 0 and on to 1');
  assert.equal(picked(0, EASY, 'close'), 0);
  assert.equal(picked(70, EASY, 'close'), 73);
  assert.equal(picked(70, HARD, 'at-least'), 76);
  assert.equal(picked(70, NORMAL, 'at-least'), 71, 'seed 70 has 44 moves, one too few');
  assert.equal(picked(65535, HARD, 'at-least'), 3);
});

test('a request finds a maze whenever any seed has one, and is refused with numbers that work when none does', () => {
  assert.deepEqual([MOST_MOVES, MOST_PUSH_BACKS], [74, 27]);
  const sizes = new Map<string, Size>();
  for (let seed = 0; seed < 65536; seed++) {
    const { moves, pushes } = numbersFor(seed);
    sizes.set(`${moves}/${pushes}`, { moves, pushes });
  }
  const fitting = ({ moves, pushes, meaning }: Difficulty) => [...sizes.values()].filter((size) => meaning === 'close'
    ? Math.abs(size.moves - moves) <= 2 && Math.abs(size.pushes - pushes) <= 1
    : size.moves >= moves && size.pushes >= pushes);
  const suggested = (difficulty: Difficulty): Size | null => {
    const outcome = requestMaze(pick(0, difficulty));
    if (outcome.kind !== 'no-seed-fits') return null;
    assert.deepEqual(outcome.difficulty, difficulty);
    return outcome.suggestion;
  };

  for (const meaning of ['close', 'at-least'] as const) {
    for (let moves = 30; moves <= 80; moves++) {
      for (let pushes = 0; pushes <= 30; pushes++) {
        const asked: Difficulty = { moves, pushes, meaning };
        const name = `${meaning} ${moves}/${pushes}`;
        const fit = fitting(asked);
        if (fit.length) {
          const stats = ifAccepted(requestMaze(pick(0, asked)))?.maze.stats;
          assert.ok(stats && fit.some((size) => size.moves === stats.moves && size.pushes === stats.pushes), name);
          const each = (key: keyof Size) => fit.map((size) => size[key]);
          assert.deepEqual(rangeOf(asked), {
            fewest: { moves: Math.min(...each('moves')), pushes: Math.min(...each('pushes')) },
            most: { moves: Math.max(...each('moves')), pushes: Math.max(...each('pushes')) },
          }, name);
          continue;
        }
        assert.equal(rangeOf(asked), null, name);
        const suggestion = suggested(asked);
        assert.ok(suggestion, name);
        assert.equal(requestMaze(pick(0, { ...suggestion, meaning })).kind, 'accepted', `${name}: the suggestion works`);
        // The moves are kept, and no push-backs nearer to those asked for would do.
        assert.equal(suggestion.moves, Math.min(moves, 74), name);
        const wouldDo = Array.from({ length: 28 }, (_, count) => count).filter((count) => meaning === 'close'
          ? sizes.has(`${suggestion.moves}/${count}`)
          : fitting({ moves: suggestion.moves, pushes: count, meaning }).length > 0);
        const nearest = Math.min(...wouldDo.map((count) => Math.abs(count - pushes)));
        assert.equal(Math.abs(suggestion.pushes - pushes), nearest, name);
      }
    }
  }

  assert.deepEqual(suggested({ moves: 30, pushes: 12, meaning: 'close' }), { moves: 30, pushes: 7 });
  assert.deepEqual(suggested({ moves: 74, pushes: 0, meaning: 'close' }), { moves: 74, pushes: 3 });
  assert.deepEqual(suggested({ moves: 77, pushes: 4, meaning: 'close' }), { moves: 74, pushes: 3 }, 'the fewer of two equally near');
  assert.deepEqual(suggested({ moves: 75, pushes: 5, meaning: 'at-least' }), { moves: 74, pushes: 5 });
  assert.deepEqual(suggested({ moves: 30, pushes: 28, meaning: 'at-least' }), { moves: 30, pushes: 27 });
  for (const meaning of ['close', 'at-least'] as const) {
    assert.deepEqual(suggested({ moves: 1000, pushes: 1000, meaning }), { moves: 74, pushes: 27 });
  }
});
