// The route counts decide which mazes exist and how likely each is, so they are checked against walking every route.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countRoutes, drawRoute, routeTables } from '../../src/domain/maze-design/routes.ts';

const COLS = 5;
const ROWS = 15;
const EXITS = [0, 1, 3, 4];

test('short routes are counted exactly as walking them all does', () => {
  const LONGEST = 20; // the shortest route has 15 moves: 14 rows out and one step sideways
  const walked = new Map<string, number>();
  const seen = new Uint8Array(COLS * ROWS);
  const walk = (c: number, r: number, moves: number, pushes: number) => {
    if (r === ROWS - 1 && EXITS.includes(c)) {
      const key = `${moves}/${pushes}/${c}`;
      walked.set(key, (walked.get(key) ?? 0) + 1);
    }
    if (moves + (ROWS - 1 - r) >= LONGEST + 1 || moves === LONGEST) return;
    seen[r * COLS + c] = 1;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [nc, nr] = [c + dc, r + dr];
      if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS || seen[nr * COLS + nc]) continue;
      walk(nc, nr, moves + 1, pushes + (dr < 0 ? 1 : 0));
    }
    seen[r * COLS + c] = 0;
  };
  seen[2] = 1;
  walk(2, 1, 1, 0); // the first move is always a pull
  assert.ok(walked.size > 10, 'some routes were walked');
  for (let moves = 0; moves <= LONGEST; moves++) {
    for (let pushes = 0; pushes <= 4; pushes++) {
      assert.deepEqual(countRoutes(moves, pushes), EXITS.map((c) => walked.get(`${moves}/${pushes}/${c}`) ?? 0), `${moves}/${pushes}`);
    }
  }
});

test('the presets have millions of routes, shared evenly between the left and right exits', () => {
  assert.deepEqual(countRoutes(30, 0), [88820795, 0, 0, 88820795]);
  assert.deepEqual(countRoutes(45, 5), [0, 59333032702, 59333032702, 0]);
  assert.deepEqual(countRoutes(50, 7), [170723441595, 0, 0, 170723441595]);
});

test('sizes no route can have are counted as none', () => {
  for (const [moves, pushes] of [[14, 0], [75, 0], [74, 28], [30, 27], [-1, 0], [30, -1]]) {
    assert.deepEqual(countRoutes(moves, pushes), [0, 0, 0, 0], `${moves}/${pushes}`);
  }
  assert.throws(() => drawRoute(Math.random, 75, 0), /no route/);
});

test('a drawn route has the moves and push-backs asked for', () => {
  let n = 0;
  const rnd = () => (n = (n * 0.618 + 0.137) % 1); // any numbers will do
  for (const [moves, pushes] of [[15, 0], [30, 0], [50, 7], [74, 27]]) {
    const route = drawRoute(rnd, moves, pushes);
    assert.equal(route.length - 1, moves);
    assert.equal(route.filter((cell, i) => i > 0 && cell - route[i - 1] === -COLS).length, pushes);
    assert.equal(new Set(route).size, route.length, 'no position twice');
  }
});

test('the tables are built once', () => {
  assert.equal(routeTables(), routeTables());
});
