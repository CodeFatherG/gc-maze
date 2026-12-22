import type { ManifoldToplevel } from 'manifold-3d';
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../src/drawer/engine.ts';
import { makeDrawer, prepareBox, type DrawerReleased, type FitTestFailed } from '../../src/drawer/make-drawer.ts';
import { layOutMaze } from '../../src/maze/maze.ts';

let M: ManifoldToplevel;

/** The drawer when released (or failed), else undefined, so a wrong outcome fails the assertion that reads it. */
const released = (r: DrawerReleased | FitTestFailed) => (r.released ? r : undefined);
const failed = (r: DrawerReleased | FitTestFailed) => (r.released ? undefined : r);
before(async () => {
  M = await loadEngine();
});

test('a released drawer reports its phases, label, walls and file', () => {
  const phases: string[] = [];
  const result = makeDrawer(M, layOutMaze(70), { firstPullRequired: true, onPhase: (p) => phases.push(p) });
  assert.deepEqual(phases, ['modelling', 'testing']);
  assert.equal(result.released, true);
  assert.equal(result.label, '0000 0000 0100 0110');
  assert.equal(released(result)?.wallsBlocked, 56);
  assert.ok(released(result)?.stl instanceof Uint8Array);
  assert.match(new TextDecoder().decode(released(result)?.stl.subarray(0, 80)), /^Gift Card Slide & Seek drawer seed 70 /);
});

test('a box without its pin fails "Walls block" and gives no file', () => {
  const result = makeDrawer(M, layOutMaze(70), { firstPullRequired: true, fault: 'no-pin' });
  assert.equal(result.released, false);
  assert.equal(failed(result)?.failedTest, 'Walls block');
  assert.equal(result.label, '0000 0000 0100 0110');
  assert.equal('stl' in result ? result.stl : undefined, undefined);
});

test('a prepared box gives the same drawer and can be reused', () => {
  const box = prepareBox(M);
  const a = makeDrawer(M, layOutMaze(11893), { firstPullRequired: true, box });
  const b = makeDrawer(M, layOutMaze(11893), { firstPullRequired: true, box });
  const fresh = makeDrawer(M, layOutMaze(11893), { firstPullRequired: true });
  assert.deepEqual(released(a)?.stl, released(fresh)?.stl);
  assert.deepEqual(released(b)?.stl, released(fresh)?.stl);
  box.dispose();
});

test('an unknown fault is refused', () => {
  // @ts-expect-error the guard must also refuse a fault name the types already refuse
  assert.throws(() => makeDrawer(M, layOutMaze(70), { firstPullRequired: true, fault: 'nope' }), /fault/);
});
