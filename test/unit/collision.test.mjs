// The tiled collider must give the same answers as intersecting the whole shell with the whole drawer.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../site/drawer/engine.js';
import { buildDrawer, buildShell, DIMENSIONS } from '../../site/drawer/drawer.js';
import { plainCollider, tiledCollider, tileShell } from '../../site/drawer/collision.js';
import { liveObjects, dispose } from '../../site/drawer/scope.js';
import { layOutMaze } from '../../site/maze/maze.js';

const { PITCH, FLOOR } = DIMENSIONS;
let M;
before(async () => {
  M = await loadEngine();
});

const positions = [];
for (let c = -0.5; c <= 4.5; c += 0.5) for (let r = -0.2; r <= 16; r += 1.1) positions.push([c, r, FLOOR]);
positions.push([2, 0, FLOOR + 0.5], [2, 20, FLOOR], [3, 34, FLOOR]);

for (const seed of [70, 11893]) {
  test(`tiled and plain collisions agree for seed ${seed}`, () => {
    const box = buildShell(M);
    const drawer = buildDrawer(M, layOutMaze(seed));
    const tiles = tileShell(M, box.shell);
    const plain = plainCollider(M, box.shell, drawer);
    const tiled = tiledCollider(M, tiles, drawer);
    for (const [c, r, z] of positions) {
      const [dx, dy] = [(c - 2) * PITCH, -r * PITCH];
      const a = plain.volumeAt(dx, dy, z);
      const b = tiled.volumeAt(dx, dy, z);
      assert.ok(Math.abs(a - b) < 1e-6, `(${c}, ${r}, ${z}): ${a} vs ${b}`);
      assert.equal(a > 1e-3, b > 1e-3);
      const early = tiled.volumeAt(dx, dy, z, { above: 1e-3 });
      assert.equal(early > 1e-3, a > 1e-3, `stopping early changes the answer at (${c}, ${r}, ${z})`);
    }
    for (const x of [plain, tiled, tiles]) x.dispose();
    for (const m of Object.values(box)) dispose(m);
    dispose(drawer);
  });
}

test('colliders free every kernel object they make', () => {
  const box = buildShell(M);
  const drawer = buildDrawer(M, layOutMaze(70));
  const before = liveObjects();
  const tiles = tileShell(M, box.shell);
  const tiled = tiledCollider(M, tiles, drawer);
  tiled.volumeAt(0, 0, FLOOR);
  tiled.dispose();
  tiles.dispose();
  assert.equal(liveObjects(), before);
  for (const m of Object.values(box)) dispose(m);
  dispose(drawer);
});

test('the tiled collider refuses heights it was not tiled for', () => {
  const box = buildShell(M);
  const drawer = buildDrawer(M, layOutMaze(70));
  const tiles = tileShell(M, box.shell);
  const tiled = tiledCollider(M, tiles, drawer);
  assert.throws(() => tiled.volumeAt(0, 0, FLOOR + 3), /height/);
  tiled.dispose();
  tiles.dispose();
  for (const m of Object.values(box)) dispose(m);
  dispose(drawer);
});

test('a shell tile whose cut fails is cut again next time, not taken as empty', () => {
  const box = buildShell(M);
  let failNext = true;
  const flaky = {
    boundingBox: () => box.shell.boundingBox(),
    intersect: (other) => {
      if (failNext) {
        failNext = false;
        throw new Error('cut failed');
      }
      return box.shell.intersect(other);
    },
  };
  const tiles = tileShell(M, flaky);
  const pinTile = tiles.tiles.find((t) => t.cell[0][0] <= 0 && t.cell[1][0] > 0 && t.cell[0][1] <= 7 && t.cell[1][1] > 7 && t.cell[0][2] === FLOOR);
  assert.throws(() => tiles.ready(pinTile), /cut failed/);
  assert.equal(tiles.ready(pinTile), true, 'the second try cuts the pin tile');
  tiles.dispose();
  for (const m of Object.values(box)) dispose(m);
});
