// Drawers fit the box the Maker prints: the top and base are read from the files the site serves, not from the model of
// the box the site tests drawers in.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { buildShell } from '../src/domain/drawer-production/drawer.ts';
import { tileShell } from '../src/domain/drawer-production/collision.ts';
import { makeDrawer, type PreparedBox } from '../src/domain/drawer-production/make-drawer.ts';
import { layOutMaze } from '../src/domain/maze-design/maze.ts';
import { referenceMaze } from './support/reference-maze.ts';
import { manifold, shapeDifference, stlToManifold, BODY_W, FLOOR, LOWER_MIN, PITCH, SLOT_TOP, UPPER_MIN, W } from './support/stl-check.ts';

const served = (name: string) => fs.readFileSync(new URL(`../site/fixed_parts/${name}`, import.meta.url));

let M: ManifoldToplevel;
let printed: Manifold;
let box: PreparedBox;

before(async () => {
  M = await manifold();
  const top = await stlToManifold(served('1_Box_top.stl'), UPPER_MIN);
  const base = await stlToManifold(served('2_Box_base.stl'), LOWER_MIN);
  printed = top.add(base);
  const tiles = tileShell(M, printed);
  box = { shell: printed, tiles, dispose: () => tiles.dispose() };
});
after(() => box?.dispose());

test('drawers pass every fit test in the box the Maker prints, in every label style', () => {
  const mazes = [referenceMaze(70), referenceMaze(11893), ...[0, 377, 4105, 30000, 54784, 65535].map((seed) => layOutMaze(seed))];
  for (const maze of mazes) {
    for (const labelStyle of ['binary', 'hex', 'decimal'] as const) {
      const result = makeDrawer(M, maze, { labelStyle, box });
      const name = `seed ${maze.seed} in ${labelStyle}`;
      if (!result.released) assert.fail(`${name} fails ${result.failedTest}`);
      assert.equal(result.wallsBlocked, 56, name);
    }
  }
});

test('the box drawers are tested in is the printed box wherever a drawer can reach, so every seed fits', () => {
  const tested = buildShell(M).shell;
  const sideways = BODY_W / 2 + 2 * PITCH; // the drawer body at either edge column
  for (const [where, x, y0, y1] of [
    ['the slot, up to its back wall', sideways, 0, 96],
    ['the front, where the wider panel moves', W / 2, -1, 3.3],
  ] as const) {
    const reach = M.Manifold.cube([2 * x, y1 - y0, SLOT_TOP - FLOOR]).translate([-x, y0, FLOOR]);
    const difference = shapeDifference(printed.intersect(reach), tested.intersect(reach));
    assert.ok(difference < 1e-3, `${where}: ${difference} mm³`);
  }
});
