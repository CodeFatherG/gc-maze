// The moves a Maker asks for have a floor (18, the fewest any sparse maze has) but no ceiling: a whole number of any size is a
// request, never a typing error. One beyond the longest sparse maze (48 moves) is refused at once, with the number that works.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkMoves } from '../../src/domain/maker-session/session.ts';
import { requestMaze, type Difficulty } from '../../src/domain/maze-design/maze.ts';

test('a whole number of any size is accepted, and no seed fits it', () => {
  for (const text of ['51', '9007199254740992', '9007199254740993', '123456789012345678901234567890', '9'.repeat(400)]) {
    const { moves, error } = checkMoves(text);
    assert.equal(error, null, text);
    assert.ok(moves, `${text} is a request`);
    for (const meaning of ['close', 'at-least'] as const) {
      const difficulty: Difficulty = { moves, meaning };
      assert.deepEqual(requestMaze({ by: 'difficulty', start: 0, difficulty }), { kind: 'no-seed-fits', difficulty, suggestion: 48, mazeKind: 'sparse' });
    }
  }
});
