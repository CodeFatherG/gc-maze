// The numbers a Maker asks for have a floor (Easy) but no ceiling: a whole number of any size is a request, never a typing
// error. One far beyond the hardest maze (74 moves, 27 push-backs) is refused at once, with the nearest numbers that work.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkNumbers } from '../../src/domain/maker-session/session.ts';
import { requestMaze, type Difficulty } from '../../src/domain/maze-design/maze.ts';

test('a whole number of any size is accepted, and no seed fits it', () => {
  const long = '123456789012345678901234567890';
  for (const [moves, pushes, close, atLeast] of [
    ['9007199254740992', '5', { moves: 74, pushes: 5 }, { moves: 74, pushes: 5 }],
    ['45', '9007199254740993', { moves: 45, pushes: 13 }, { moves: 45, pushes: 27 }],
    [long, '0', { moves: 74, pushes: 3 }, { moves: 74, pushes: 0 }],
    ['45', long, { moves: 45, pushes: 13 }, { moves: 45, pushes: 27 }],
    ['9'.repeat(400), '9'.repeat(400), { moves: 74, pushes: 27 }, { moves: 74, pushes: 27 }],
  ] as const) {
    const check = checkNumbers(moves, pushes);
    assert.equal(check.moves, null, moves);
    assert.equal(check.pushes, null, pushes);
    assert.ok(check.size, `${moves}/${pushes} is a request`);
    for (const [meaning, suggestion] of [['close', close], ['at-least', atLeast]] as const) {
      const difficulty: Difficulty = { ...check.size, meaning };
      assert.deepEqual(requestMaze({ by: 'difficulty', start: 0, difficulty }), { kind: 'no-seed-fits', difficulty, suggestion });
    }
  }
});
