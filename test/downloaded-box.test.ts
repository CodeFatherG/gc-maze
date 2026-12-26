// Drawers fit the box the Maker prints: the top and base are read from the files the site serves, not from the model of
// the box the site tests drawers in.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { buildShell, drawerSizes } from '../src/domain/drawer-production/drawer.ts';
import { tileShell } from '../src/domain/drawer-production/collision.ts';
import { makeDrawer, type PreparedBox } from '../src/domain/drawer-production/make-drawer.ts';
import { GRIDS, layOutMaze, MAZE_KINDS, type MazeKind } from '../src/domain/maze-design/maze.ts';
import { referenceMaze } from './support/reference-maze.ts';
import {
  labelVisibility, manifold, shapeDifference, stlToManifold, BODY_W, DRAWER_MIN, FLOOR, LOWER_MIN, SLOT_TOP, UPPER_MIN, W,
} from './support/stl-check.ts';

const served = (name: string) => fs.readFileSync(new URL(`../site/fixed_parts/${name}`, import.meta.url));

/** The base the site serves for each kind of maze. */
const BASE: Record<MazeKind, string> = { sparse: '2_Box_base.stl', dense: '2_Box_base_dense.stl' };
const WALLS: Record<MazeKind, number> = { sparse: 56, dense: 126 };

let M: ManifoldToplevel;
let top: Manifold;
const bases = {} as Record<MazeKind, Manifold>; // both filled before any test
const boxes = {} as Record<MazeKind, PreparedBox>;

before(async () => {
  M = await manifold();
  top = await stlToManifold(served('1_Box_top.stl'), UPPER_MIN);
  for (const mazeKind of MAZE_KINDS) {
    bases[mazeKind] = await stlToManifold(served(BASE[mazeKind]), LOWER_MIN);
    const shell = top.add(bases[mazeKind]);
    const tiles = tileShell(M, shell);
    boxes[mazeKind] = { mazeKind, shell, tiles, dispose: () => tiles.dispose() };
  }
});
after(() => Object.values(boxes).forEach((box) => box.dispose()));

/** The mazes with the fewest and the most moves of each kind, and some others. */
const SEEDS = { sparse: [39581, 33338, 0, 4105, 30000, 65535], dense: [35793, 25523, 0, 4105, 30000, 65535] };
const mazes = {
  sparse: () => [referenceMaze(70), referenceMaze(11893), ...SEEDS.sparse.map((seed) => layOutMaze(seed))],
  dense: () => [70, 11893, ...SEEDS.dense].map((seed) => layOutMaze(seed, 'dense')),
};

for (const mazeKind of MAZE_KINDS) {
  test(`${mazeKind} drawers pass every fit test in the box the Maker prints, in every label style`, () => {
    for (const maze of mazes[mazeKind]()) {
      for (const labelStyle of ['binary', 'hex', 'decimal'] as const) {
        const result = makeDrawer(M, maze, { labelStyle, box: boxes[mazeKind] });
        const name = `seed ${maze.seed} in ${labelStyle}`;
        if (!result.released) assert.fail(`${name} fails ${result.failedTest}`);
        assert.equal(result.wallsBlocked, WALLS[mazeKind], name);
      }
    }
  });

  test(`the box ${mazeKind} drawers are tested in is the printed box wherever a drawer can reach, so every seed fits`, () => {
    const tested = buildShell(M, { mazeKind }).shell;
    // The drawer body at either edge column.
    const sideways = BODY_W / 2 + ((GRIDS[mazeKind].cols - 1) / 2) * drawerSizes(mazeKind).PITCH;
    for (const [where, x, y0, y1] of [
      ['the slot, up to its back wall', sideways, 0, 96],
      ['the front, where the wider panel moves', W / 2, -1, 3.3],
    ] as const) {
      const reach = M.Manifold.cube([2 * x, y1 - y0, SLOT_TOP - FLOOR]).translate([-x, y0, FLOOR]);
      const difference = shapeDifference(boxes[mazeKind].shell.intersect(reach), tested.intersect(reach));
      assert.ok(difference < 1e-3, `${where}: ${difference} mm³`);
    }
  });
}

test('a dense drawer does not go into a sparse base, so the two must never be mixed', async () => {
  const made = makeDrawer(M, layOutMaze(70, 'dense'), { box: boxes.dense });
  assert.ok(made.released);
  const closed = (await stlToManifold(made.stl, DRAWER_MIN)).translate([0, 0, FLOOR]);
  assert.ok(closed.intersect(bases.dense).volume() < 1e-3, 'it closes in a dense base');
  assert.ok(closed.intersect(bases.sparse).volume() > 1, 'the sparse pin is in its way');
});

test("a dense maze's first pull, two steps, brings the whole seed label out of the box in every style", async () => {
  for (const labelStyle of ['binary', 'hex', 'decimal'] as const) {
    const made = makeDrawer(M, layOutMaze(11893, 'dense'), { box: boxes.dense, labelStyle });
    assert.ok(made.released);
    const drawer = await stlToManifold(made.stl, DRAWER_MIN);
    const seen = await labelVisibility(drawer, top, 2 * drawerSizes('dense').PITCH);
    assert.ok(seen.labelArea > 1, `${labelStyle}: there is a label`);
    assert.ok(seen.visibleWhenClosed < 1e-6, `${labelStyle}: ${seen.visibleWhenClosed} mm² shows when closed`);
    assert.ok(seen.coveredAfterFirstPull < 1e-6, `${labelStyle}: ${seen.coveredAfterFirstPull} mm² still covered`);
  }
});
