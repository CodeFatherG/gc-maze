// The steps that make a maze, against the algorithm's published worked example (sparse seed 12345, try 80), so a fault shows
// in the step that has it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GRIDS } from '../../src/domain/maze-design/grid.ts';
import { makeGrower } from '../../src/domain/maze-design/grow.ts';
import { makeMeasure, suits } from '../../src/domain/maze-design/measure.ts';
import { EXIT, GROWING, makeRandomStream } from '../../src/domain/maze-design/random.ts';

const NORMAL = 100;

test('each use of a try has its published random numbers', () => {
  const random = makeRandomStream(GRIDS.sparse);
  for (const [use, numbers] of [
    [EXIT, [1771261949, 3842376231, 3364636486, 1804884794, 3315522684, 1664135397]],
    [GROWING, [503982867, 1645488043, 2567780193, 3954554341, 4086161486, 681781634]],
  ] as const) {
    random.restart(12345, 80, use);
    assert.deepEqual(numbers.map(() => random.below(65536)), numbers.map((n) => n >>> 16), 'the top 16 bits are used');
  }
});

test('the try grows its published maze', () => {
  const { open, exit } = makeGrower(GRIDS.sparse)(12345, 80);
  assert.equal(exit, 71);
  assert.equal([...open].map((bits) => bits.toString(16)).join(''),
    '3912956d3c53d69547ac52ea87aab952ad56a95539455543c57bd154547d2c2c53aaac6aaa8');
});

test('the maze has its published counts and scores, and suits Normal', () => {
  const shape = makeMeasure(GRIDS.sparse)(makeGrower(GRIDS.sparse)(12345, 80));
  const { moves, pushes, lure, quietLure, wrongSlides, runPast, falsePulls, behind, score, wander, trip } = shape;
  assert.deepEqual(
    { moves, pushes, lure, quietLure, wrongSlides, runPast, falsePulls, behind, score, wander, trip },
    { moves: 11, pushes: 1, lure: 212, quietLure: 4, wrongSlides: 16, runPast: 15, falsePulls: 1, behind: 210, score: 2992, wander: 157, trip: 37 },
  );
  assert.equal(suits(shape, NORMAL, 80), true);
});

test('the limits loosen after every 30,000 tries', () => {
  const normal = makeMeasure(GRIDS.sparse)(makeGrower(GRIDS.sparse)(12345, 80));
  // Normal wants a score of 3100, give or take 6%, then 8%.
  const slightlyLow = { ...normal, score: 2880 };
  assert.equal(suits(slightlyLow, NORMAL, 29_999), false);
  assert.equal(suits(slightlyLow, NORMAL, 30_000), true);
});
