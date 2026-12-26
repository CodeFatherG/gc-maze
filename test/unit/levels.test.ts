// Which difficulty a seed has, and what it is called. The page says so before any maze is made.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAZE_KINDS } from '../../src/domain/maze-design/grid.ts';
import { difficultyName, difficultyOf, LEVELS } from '../../src/domain/maze-design/levels.ts';

/** How many seeds the published algorithm gives each dial. */
const SEEDS_PER_DIAL = {
  sparse: { 40: 16384, 60: 4096, 80: 4096, 100: 16384, 120: 4096, 140: 4096, 160: 16384 },
  dense: {
    40: 12289, 60: 1820, 80: 1820, 100: 12289, 120: 1820, 140: 1820, 160: 12289, 180: 1820, 200: 1820, 220: 1820, 240: 1820,
    260: 1820, 280: 12289,
  },
};

test('a sparse maze can be Easy, Normal or Hard, and a dense one also Expert', () => {
  assert.deepEqual({ ...LEVELS }, { sparse: ['easy', 'normal', 'hard'], dense: ['easy', 'normal', 'hard', 'expert'] });
});

for (const mazeKind of MAZE_KINDS) {
  test(`${mazeKind}: each difficulty has the seeds it is due, and no seed is left over`, () => {
    const given: Record<number, number> = {};
    for (let seed = 0; seed < 65536; seed++) {
      const { dial } = difficultyOf(seed, mazeKind);
      given[dial] = (given[dial] ?? 0) + 1;
    }
    assert.deepEqual(given, SEEDS_PER_DIAL[mazeKind]);
  });

  test(`${mazeKind}: neighbouring seeds differ in difficulty`, () => {
    // A Maker who tries the next seed should get something new.
    for (let seed = 0; seed < 65535; seed++) {
      assert.notEqual(difficultyOf(seed, mazeKind).dial, difficultyOf(seed + 1, mazeKind).dial, `seeds ${seed} and ${seed + 1}`);
    }
  });
}

test('a difficulty is named after its level, or the two levels it lies between', () => {
  const names = (mazeKind: 'sparse' | 'dense') => {
    const byDial: Record<number, string> = {};
    for (let seed = 0; seed < 65536; seed++) {
      const difficulty = difficultyOf(seed, mazeKind);
      byDial[difficulty.dial] = difficultyName(difficulty);
    }
    return byDial;
  };
  const sparse = {
    40: 'Easy', 60: 'Between Easy and Normal', 80: 'Between Easy and Normal', 100: 'Normal',
    120: 'Between Normal and Hard', 140: 'Between Normal and Hard', 160: 'Hard',
  };
  assert.deepEqual(names('sparse'), sparse);
  const aboveHard = 'Between Hard and Expert';
  assert.deepEqual(names('dense'), { ...sparse, 180: aboveHard, 200: aboveHard, 220: aboveHard, 240: aboveHard, 260: aboveHard, 280: 'Expert' });
});

test('a seed can have another difficulty as a dense maze, and is sparse unless asked', () => {
  assert.equal(difficultyName(difficultyOf(70)), 'Between Easy and Normal');
  assert.equal(difficultyName(difficultyOf(70, 'sparse')), 'Between Easy and Normal');
  assert.equal(difficultyName(difficultyOf(70, 'dense')), 'Normal');
});
