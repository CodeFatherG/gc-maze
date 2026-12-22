// The map keeps the route hidden until the Maker asks, and every new run starts hidden again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialRun, runReducer } from '../../src/run/run-state.ts';

const MAP = { walls: [[0, 0, 1, 0]], route: [[2, 0], [2, 1]], exitCol: 4 };
const accepted = { kind: 'accepted', seedEntered: 70, seedUsed: 70, stats: { moves: 1 }, map: MAP };
const after = (...actions) => actions.reduce(runReducer, initialRun);

test('an accepted maze carries its map, route hidden', () => {
  const s = after({ type: 'start' }, { type: 'finish', outcome: accepted });
  assert.deepEqual(s.result.map, MAP);
  assert.equal(s.result.routeShown, false);
});

test('toggle-route shows, then hides, the route', () => {
  const shown = after({ type: 'start' }, { type: 'finish', outcome: accepted }, { type: 'toggle-route' });
  assert.equal(shown.result.routeShown, true);
  assert.equal(runReducer(shown, { type: 'toggle-route' }).result.routeShown, false);
});

test('a new run starts with the route hidden', () => {
  const s = after(
    { type: 'start' }, { type: 'finish', outcome: accepted }, { type: 'toggle-route' },
    { type: 'start' }, { type: 'finish', outcome: accepted },
  );
  assert.equal(s.result.routeShown, false);
});

test('toggle-route with no result changes nothing', () => {
  assert.equal(runReducer(initialRun, { type: 'toggle-route' }), initialRun);
});
