// Drawer Production keeps the geometry kernel and the fixed box ready between drawers, so only the first drawer pays
// to load them, and each drawer is the same as one made from scratch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { releaseDrawer, warmUpDrawers } from '../../src/application/drawer-production/index.ts';
import { makeDrawer } from '../../src/domain/drawer-production/index.ts';
import { loadEngine } from '../../src/infrastructure/drawer-production/index.ts';
import { layOutMaze } from '../../src/domain/maze-design/index.ts';

test('a released drawer is the same one Drawer Production makes from scratch, again and again', async () => {
  await warmUpDrawers();
  const phases: string[] = [];
  const first = await releaseDrawer(layOutMaze(70), { onPhase: (p) => phases.push(p) });
  const second = await releaseDrawer(layOutMaze(70));
  const fresh = makeDrawer(await loadEngine(), layOutMaze(70));
  assert.deepEqual(phases, ['modelling', 'testing']);
  assert.ok(first.released && second.released && fresh.released);
  assert.deepEqual(first.stl, fresh.stl);
  assert.deepEqual(second.stl, fresh.stl);
  assert.equal(first.fileName, '3_Card_drawer_sparse_seed70.stl');
});

test('a dense drawer is tested in a dense box, whichever kind was made before it', async () => {
  for (const mazeKind of ['dense', 'sparse', 'dense'] as const) {
    const made = await releaseDrawer(layOutMaze(70, mazeKind));
    assert.ok(made.released);
    assert.equal(made.wallsBlocked, mazeKind === 'dense' ? 126 : 56);
    assert.equal(made.fileName, `3_Card_drawer_${mazeKind}_seed70.stl`);
  }
});

test('the label style and a test fault reach the drawer', async () => {
  const hex = await releaseDrawer(layOutMaze(70), { labelStyle: 'hex' });
  assert.equal(hex.label, '0046h');
  const faulty = await releaseDrawer(layOutMaze(70), { fault: 'no-pin' });
  assert.equal(faulty.released, false);
  assert.equal(!faulty.released && faulty.failedTest, 'Walls block');
});
