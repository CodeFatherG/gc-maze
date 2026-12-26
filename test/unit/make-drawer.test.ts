import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../src/infrastructure/drawer-production/index.ts';
import { makeDrawer, prepareBox, type DrawerReleased, type FitTestFailed } from '../../src/domain/drawer-production/index.ts';
import { layOutMaze } from '../../src/domain/maze-design/index.ts';
import { DENSE, DRAWER_MIN, colX, extents, manifold, readMaze, routeStats, stlToManifold } from '../support/stl-check.ts';

let M: ManifoldToplevel;

/** The drawer when released (or failed), else undefined, so a wrong outcome fails the assertion that reads it. */
const released = (r: DrawerReleased | FitTestFailed) => (r.released ? r : undefined);
const failed = (r: DrawerReleased | FitTestFailed) => (r.released ? undefined : r);
before(async () => {
  M = await loadEngine();
});

// Drawer Production names the file it publishes, after the seed used, so the Maker and the acceptance suite can tell
// which maze a drawer holds.
test('a released drawer reports its phases, label, walls and its file, named after its kind of maze and the seed', () => {
  const phases: string[] = [];
  const result = makeDrawer(M, layOutMaze(70), { onPhase: (p) => phases.push(p) });
  assert.deepEqual(phases, ['modelling', 'testing']);
  assert.equal(result.released, true);
  assert.equal(result.label, '0000 0000 0100 0110');
  assert.equal(released(result)?.wallsBlocked, 56);
  assert.ok(released(result)?.stl instanceof Uint8Array);
  assert.match(new TextDecoder().decode(released(result)?.stl.subarray(0, 80)), /^Gift Card Slide & Seek drawer seed 70 /);
  assert.equal(released(result)?.fileName, '3_Card_drawer_sparse_seed70.stl');
});

test('a box without its pin fails "Walls block" and gives no file', () => {
  const result = makeDrawer(M, layOutMaze(70), { fault: 'no-pin' });
  assert.equal(result.released, false);
  assert.equal(failed(result)?.failedTest, 'Walls block');
  assert.equal(result.label, '0000 0000 0100 0110');
  assert.equal('stl' in result ? result.stl : undefined, undefined);
});

test('a dense drawer is the same size as a sparse one, and reads back from its file as its own maze', async () => {
  const maze = layOutMaze(70, 'dense');
  const result = makeDrawer(M, maze);
  assert.equal(released(result)?.wallsBlocked, 126);
  assert.equal(released(result)?.fileName, '3_Card_drawer_dense_seed70.stl');
  const stl = released(result)?.stl ?? new Uint8Array();
  assert.match(new TextDecoder().decode(stl.subarray(0, 80)), /dense/);
  const drawer: Manifold = await stlToManifold(stl, DRAWER_MIN);
  const { size } = extents(drawer);
  [97, 99.5, 5].forEach((mm, i) => assert.ok(Math.abs(size[i] - mm) < 1e-4, `side ${i} is ${size[i]} mm`));

  const { open, exits } = await readMaze(drawer, DENSE);
  assert.equal(open.size, 153, 'a perfect 7 x 22 maze has 153 openings');
  assert.deepEqual(exits, [maze.exitCol]);
  assert.deepEqual(routeStats(open, maze.exitCol, DENSE), { moves: maze.stats.moves, pushes: maze.stats.pushes });

  // The groove, measured across the channel that leads out of the back.
  const x = colX(maze.exitCol, DENSE);
  const across = (await manifold()).Manifold.cube([4, 0.2, 3]).translate([x - 2, 94, 0]).subtract(drawer);
  const groove = extents(across).size;
  assert.ok(Math.abs(groove[0] - 2.45) < 1e-4, `the groove is ${groove[0]} mm wide`);
  assert.ok(Math.abs(groove[2] - 1.6) < 1e-4, `the groove is ${groove[2]} mm deep`);
});

test('a dense drawer is refused when tested without its pin, and never tested in a box of the other kind', () => {
  const dense = layOutMaze(70, 'dense');
  assert.equal(failed(makeDrawer(M, dense, { fault: 'no-pin' }))?.failedTest, 'Walls block');
  const box = prepareBox(M, { mazeKind: 'sparse' });
  const denseBox = prepareBox(M, { mazeKind: 'dense' });
  assert.throws(() => makeDrawer(M, dense, { box }), /dense.*sparse|sparse.*dense/);
  assert.throws(() => makeDrawer(M, layOutMaze(70), { box: denseBox }), /dense.*sparse|sparse.*dense/);
  box.dispose();
  denseBox.dispose();
});

test('a prepared box gives the same drawer and can be reused', () => {
  const box = prepareBox(M);
  const a = makeDrawer(M, layOutMaze(11893), { box });
  const b = makeDrawer(M, layOutMaze(11893), { box });
  const fresh = makeDrawer(M, layOutMaze(11893));
  assert.deepEqual(released(a)?.stl, released(fresh)?.stl);
  assert.deepEqual(released(b)?.stl, released(fresh)?.stl);
  box.dispose();
});

test('a drawer is labelled in the style asked for, and in binary when none is', () => {
  const box = prepareBox(M);
  const make = (options = {}) => makeDrawer(M, layOutMaze(70), { box, ...options });
  assert.equal(make({ labelStyle: 'hex' }).label, '0046h');
  assert.equal(make({ labelStyle: 'decimal' }).label, '70');
  assert.deepEqual(released(make())?.stl, released(make({ labelStyle: 'binary' }))?.stl);
  assert.notDeepEqual(released(make())?.stl, released(make({ labelStyle: 'hex' }))?.stl);
  assert.equal(failed(make({ labelStyle: 'hex', fault: 'no-pin' }))?.label, '0046h');
  box.dispose();
});

test('an unknown fault is refused', () => {
  // @ts-expect-error the guard must also refuse a fault name the types already refuse
  assert.throws(() => makeDrawer(M, layOutMaze(70), { fault: 'nope' }), /fault/);
});
