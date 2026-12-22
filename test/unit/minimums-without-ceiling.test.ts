// Custom minimums have a floor (Easy) but no ceiling: a whole number of any size is a demand, never a typing error.
// One beyond the hardest maze (74 moves, 27 push-backs) is refused at once: no seed fits.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkMinimums } from '../../src/session/session.ts';
import { requestMaze } from '../../src/maze/maze.ts';

test('a whole-number minimum of any size is accepted, and no seed fits it', () => {
  for (const [moves, pushes] of [['9007199254740992', '5'], ['45', '9007199254740993'], ['123456789012345678901234567890', '0']]) {
    const check = checkMinimums(moves, pushes);
    assert.equal(check.moves, null, moves);
    assert.equal(check.pushes, null, pushes);
    assert.ok(check.difficulty, `${moves}/${pushes} is a demand`);
    const o = requestMaze({ by: 'difficulty', start: 0, difficulty: check.difficulty });
    assert.deepEqual(o, { kind: 'no-seed-fits', difficulty: check.difficulty });
  }
});
