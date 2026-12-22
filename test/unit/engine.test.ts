import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../src/infrastructure/drawer-production/engine.ts';

test('loadEngine gives a ready geometry kernel', async () => {
  const M = await loadEngine();
  const cube = M.Manifold.cube([2, 3, 4]);
  assert.equal(cube.volume(), 24);
  cube.delete();
  assert.equal(typeof M.CrossSection.square, 'function');
  assert.equal(typeof M.Mesh, 'function');
});

test('loadEngine returns the same kernel each time', async () => {
  assert.equal(await loadEngine(), await loadEngine());
});
