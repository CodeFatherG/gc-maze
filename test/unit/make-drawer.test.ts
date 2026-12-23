import type { ManifoldToplevel } from 'manifold-3d';
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../src/infrastructure/drawer-production/index.ts';
import { makeDrawer, prepareBox, type DrawerReleased, type FitTestFailed } from '../../src/domain/drawer-production/index.ts';
import { layOutMaze } from '../../src/domain/maze-design/index.ts';

let M: ManifoldToplevel;

/** The drawer when released (or failed), else undefined, so a wrong outcome fails the assertion that reads it. */
const released = (r: DrawerReleased | FitTestFailed) => (r.released ? r : undefined);
const failed = (r: DrawerReleased | FitTestFailed) => (r.released ? undefined : r);
before(async () => {
  M = await loadEngine();
});

// Drawer Production names the file it publishes, after the seed used, so the Maker and the acceptance suite can tell
// which maze a drawer holds.
test('a released drawer reports its phases, label, walls and its file, named after the seed', () => {
  const phases: string[] = [];
  const result = makeDrawer(M, layOutMaze(70), { onPhase: (p) => phases.push(p) });
  assert.deepEqual(phases, ['modelling', 'testing']);
  assert.equal(result.released, true);
  assert.equal(result.label, '0000 0000 0100 0110');
  assert.equal(released(result)?.wallsBlocked, 56);
  assert.ok(released(result)?.stl instanceof Uint8Array);
  assert.match(new TextDecoder().decode(released(result)?.stl.subarray(0, 80)), /^Gift Card Slide & Seek drawer seed 70 /);
  assert.equal(released(result)?.fileName, '3_Card_drawer_seed70.stl');
});

test('a box without its pin fails "Walls block" and gives no file', () => {
  const result = makeDrawer(M, layOutMaze(70), { fault: 'no-pin' });
  assert.equal(result.released, false);
  assert.equal(failed(result)?.failedTest, 'Walls block');
  assert.equal(result.label, '0000 0000 0100 0110');
  assert.equal('stl' in result ? result.stl : undefined, undefined);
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
