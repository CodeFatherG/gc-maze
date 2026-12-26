// The tiled collider was built around the sparse pin and grid. It must also give the same answers as intersecting the whole
// box with the whole drawer for a dense one, or a drawer that jams could be released.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../src/infrastructure/drawer-production/engine.ts';
import { buildDrawer, buildShell, drawerSizes } from '../../src/domain/drawer-production/drawer.ts';
import { plainCollider, tiledCollider, tileShell } from '../../src/domain/drawer-production/collision.ts';
import { dispose } from '../../src/domain/drawer-production/scope.ts';
import { layOutMaze } from '../../src/domain/maze-design/maze.ts';

test('tiled and plain collisions agree for a dense drawer', async () => {
  const M = await loadEngine();
  const { PITCH, FLOOR } = drawerSizes('dense');
  const box = buildShell(M, { mazeKind: 'dense' });
  const drawer = buildDrawer(M, layOutMaze(70, 'dense'));
  const tiles = tileShell(M, box.shell);
  const plain = plainCollider(M, box.shell, drawer);
  const tiled = tiledCollider(M, tiles, drawer);
  const positions: Array<[c: number, r: number, z: number]> = [[3, 0, FLOOR + 0.5], [3, 30, FLOOR], [4, 51, FLOOR]];
  for (let c = -0.5; c <= 6.5; c += 0.5) for (let r = -0.2; r <= 23; r += 1.7) positions.push([c, r, FLOOR]);
  let hits = 0;
  for (const [c, r, z] of positions) {
    const [dx, dy] = [(c - 3) * PITCH, -r * PITCH];
    const a = plain.volumeAt(dx, dy, z);
    const b = tiled.volumeAt(dx, dy, z);
    assert.ok(Math.abs(a - b) < 1e-6, `(${c}, ${r}, ${z}): ${a} vs ${b}`);
    assert.equal(a > 1e-3, tiled.volumeAt(dx, dy, z, { above: 1e-3 }) > 1e-3, `stopping early changes the answer at (${c}, ${r}, ${z})`);
    if (a > 1e-3) hits++;
  }
  assert.ok(hits > 0 && hits < positions.length, 'some positions are blocked and some are clear');
  for (const x of [plain, tiled, tiles]) x.dispose();
  for (const m of Object.values(box)) dispose(m);
  dispose(drawer);
});
