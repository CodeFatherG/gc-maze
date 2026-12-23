// The route counts decide which mazes exist and how likely each is, so they are checked against walking every route.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countRoutes, drawRoute, routeTables } from '../../src/domain/maze-design/routes.ts';

const COLS = 5;
const ROWS = 15;
const EXITS = [0, 1, 3, 4];

test('short routes are counted exactly as walking them all does', () => {
  const LONGEST = 20; // the shortest route has 15 steps: 14 rows out and one sideways
  const walked = new Map<string, number>();
  const seen = new Uint8Array(COLS * ROWS);
  const walk = (c: number, r: number, steps: number, corners: number, last: string) => {
    if (r === ROWS - 1 && EXITS.includes(c)) {
      const key = `${steps}/${corners}/${c}`;
      walked.set(key, (walked.get(key) ?? 0) + 1);
    }
    if (steps + (ROWS - 1 - r) >= LONGEST + 1 || steps === LONGEST) return;
    seen[r * COLS + c] = 1;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [nc, nr] = [c + dc, r + dr];
      if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS || seen[nr * COLS + nc]) continue;
      const step = `${dc},${dr}`;
      walk(nc, nr, steps + 1, corners + (step === last ? 0 : 1), step);
    }
    seen[r * COLS + c] = 0;
  };
  seen[2] = 1;
  walk(2, 1, 1, 0, '0,1'); // the first step is always a pull
  assert.ok(walked.size > 10, 'some routes were walked');
  for (let steps = 0; steps <= LONGEST; steps++) {
    for (let corners = 0; corners <= LONGEST; corners++) {
      assert.deepEqual(countRoutes(steps, corners), EXITS.map((c) => walked.get(`${steps}/${corners}/${c}`) ?? 0), `${steps}/${corners}`);
    }
  }
});

test('the presets and the longest mazes have many routes, shared evenly between the left and right exits', () => {
  // Corners are one fewer than moves.
  assert.deepEqual(countRoutes(24, 19), [57915, 0, 0, 57915]);
  assert.deepEqual(countRoutes(33, 29), [0, 1014363, 1014363, 0]);
  assert.deepEqual(countRoutes(44, 39), [2028021, 0, 0, 2028021]);
  assert.deepEqual(countRoutes(54, 47), [2728279, 0, 0, 2728279]);
});

test('steps and corners no route can have are counted as none', () => {
  for (const [steps, corners] of [[14, 1], [15, 0], [20, 20], [75, 10], [-1, 0], [30, -1]]) {
    assert.deepEqual(countRoutes(steps, corners), [0, 0, 0, 0], `${steps}/${corners}`);
  }
  assert.throws(() => drawRoute(Math.random, 14, 1), /no route/);
});

test('a drawn route has the steps and corners asked for', () => {
  let n = 0;
  const rnd = () => (n = (n * 0.618 + 0.137) % 1); // any numbers will do
  for (const [steps, corners] of [[24, 19], [33, 29], [44, 39], [54, 47]]) {
    const route = drawRoute(rnd, steps, corners);
    assert.equal(route.length - 1, steps);
    const directions = route.slice(1).map((cell, i) => cell - route[i]);
    assert.equal(directions.filter((d, i) => i > 0 && d !== directions[i - 1]).length, corners);
    assert.equal(new Set(route).size, route.length, 'no position twice');
  }
});

test('the tables are built once', () => {
  assert.equal(routeTables(), routeTables());
});
