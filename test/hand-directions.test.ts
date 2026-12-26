// The sheet tells the Maker which way to slide the drawer. The pin stands still and the drawer moves, so its path in the
// grooves goes the other way: a maze made as its mirror image would look right on every page and fail in the hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../src/infrastructure/drawer-production/index.ts';
import { makeDrawer } from '../src/domain/drawer-production/index.ts';
import { layOutMaze } from '../src/domain/maze-design/index.ts';
import { stepLists } from '../src/domain/solution-guide/index.ts';
import { colX, readMaze, routeIn, rowY, stlToManifold, DRAWER_MIN } from './support/stl-check.ts';

/** How the hand opens seed 12345's sparse box, as the algorithm was published. */
const PUBLISHED = [
  'Pull out 1 step', 'Slide right 1 step', 'Push in 1 step', 'Slide right 1 step', 'Pull out 5 steps', 'Slide left 4 steps',
  'Pull out 8 steps', 'Slide right 4 steps', 'Pull out 1 step', 'Slide left 1 step',
];

test('the sheet lists the published hand moves', () => {
  assert.deepEqual(stepLists(layOutMaze(12345).route).opening, [...PUBLISHED, 'Pull the drawer all the way out']);
});

test('the grooves in the drawer file need the same hand moves', async () => {
  const made = makeDrawer(await loadEngine(), layOutMaze(12345));
  assert.ok(made.released);
  const { open, exits } = await readMaze(await stlToManifold(made.stl, DRAWER_MIN));
  assert.equal(exits.length, 1);
  // Where the pin sits in the drawer, seen from above with the front at the bottom. The drawer moves the opposite way.
  const pin = routeIn(open, exits[0]).map(([c, r]) => [colX(c), rowY(r)]);
  const hand: Array<{ move: string; steps: number }> = [];
  for (let i = 1; i < pin.length; i++) {
    const [dx, dy] = [pin[i][0] - pin[i - 1][0], pin[i][1] - pin[i - 1][1]];
    const move = dy > 0 ? 'Pull out' : dy < 0 ? 'Push in' : dx < 0 ? 'Slide right' : 'Slide left';
    const last = hand.at(-1);
    if (last?.move === move) last.steps++;
    else hand.push({ move, steps: 1 });
  }
  assert.deepEqual(hand.map(({ move, steps }) => `${move} ${steps} step${steps === 1 ? '' : 's'}`), PUBLISHED);
});
