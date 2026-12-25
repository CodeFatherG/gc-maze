// How a dense maze's way out is drawn: it must have exactly the moves its seed promises, whatever the draw.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawDenseRoute } from '../../src/domain/maze-design/dense-routes.ts';

const COLS = 7;
const ROWS = 22;

/** Any numbers from 0 up to 1 will do. */
function numbers(): () => number {
  let n = 0.5;
  return () => (n = (n * 997.13 + 0.137) % 1);
}

test('a drawn dense route has the moves asked for, starts with a pull of two steps and visits no position twice', () => {
  const rnd = numbers();
  for (let moves = 40; moves <= 100; moves++) {
    const route = drawDenseRoute(rnd, moves);
    const steps = route.slice(1).map((cell, i) => cell - route[i]);
    assert.equal(steps.filter((step, i) => step !== steps[i - 1]).length, moves, `${moves} moves`);
    assert.deepEqual([route[0], ...steps.slice(0, 2)], [3, COLS, COLS], `${moves} moves: first pull`);
    assert.equal(new Set(route).size, route.length, `${moves} moves: no position twice`);
    const spare = steps.length - moves - (moves < 50 ? 6 : 4);
    assert.ok(Math.abs(spare) <= 1, `${moves} moves in ${steps.length} steps`);
    // Each step goes to the next position, in the same row or the same column.
    for (const [i, step] of steps.entries()) {
      const sideways = Math.abs(step) === 1 && Math.floor(route[i] / COLS) === Math.floor(route[i + 1] / COLS);
      assert.ok(sideways || Math.abs(step) === COLS, `${moves} moves: step ${i}`);
    }
    const end = route[route.length - 1];
    assert.equal(Math.floor(end / COLS), ROWS - 1);
    assert.notEqual(end % COLS, 3, 'never straight ahead of the start');
  }
});

test('dense routes end at the left exits as often as at the right ones', () => {
  const rnd = numbers();
  const draws = 2000;
  let left = 0;
  for (let i = 0; i < draws; i++) if (drawDenseRoute(rnd, 70).at(-1)! % COLS < 3) left++; // a route is never empty
  assert.ok(left > 0.45 * draws && left < 0.55 * draws, `${left} of ${draws}`);
});
