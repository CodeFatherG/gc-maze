// The page's own list of maze sizes must be the sizes the seeds have, or it would promise mazes that don't exist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fits } from '../../src/domain/maze-design/difficulty.ts';
import { seedShares } from '../../src/domain/maze-design/seed-numbers.ts';
import { possibleSizes } from '../../src/domain/maze-design/sizes.ts';

test('the sizes the page knows are exactly the sizes that have seeds', () => {
  assert.deepEqual(possibleSizes(), seedShares().map(({ moves, pushes }) => ({ moves, pushes })));
});

test('close to means within 2 moves and 1 push-back', () => {
  const asked = { moves: 45, pushes: 5, meaning: 'close' } as const;
  for (const [moves, pushes] of [[45, 5], [43, 4], [47, 6]]) assert.equal(fits({ moves, pushes }, asked), true, `${moves}/${pushes}`);
  for (const [moves, pushes] of [[42, 5], [48, 5], [45, 3], [45, 7]]) assert.equal(fits({ moves, pushes }, asked), false, `${moves}/${pushes}`);
});

test('at least means both numbers or more', () => {
  const asked = { moves: 45, pushes: 5, meaning: 'at-least' } as const;
  for (const [moves, pushes] of [[45, 5], [74, 27]]) assert.equal(fits({ moves, pushes }, asked), true, `${moves}/${pushes}`);
  for (const [moves, pushes] of [[44, 27], [74, 4]]) assert.equal(fits({ moves, pushes }, asked), false, `${moves}/${pushes}`);
});
