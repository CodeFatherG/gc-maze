// Drawers don't leak WASM memory. The kernel doesn't expose its heap size, so every object the
// drawer code makes is counted, and process memory is checked loosely over many runs.
import { test } from 'node:test';
import v8 from 'node:v8';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { loadEngine } from '../../src/infrastructure/drawer-production/engine.ts';
import { makeDrawer, prepareBox } from '../../src/domain/drawer-production/make-drawer.ts';
import { liveObjects } from '../../src/domain/drawer-production/scope.ts';
import { layOutMaze } from '../../src/domain/maze-design/maze.ts';

test('every kernel object made for a drawer is freed', async () => {
  const M = await loadEngine();
  const start = liveObjects();
  const box = prepareBox(M);
  // The box keeps the tiles of itself that checks needed, cut on first use. A second run of the same
  // drawers needs no new ones, so from then on nothing a run makes may stay alive.
  for (const seed of [70, 11893]) makeDrawer(M, layOutMaze(seed), { box });
  const before = liveObjects();
  for (const seed of [70, 11893]) {
    makeDrawer(M, layOutMaze(seed), { box });
    assert.equal(liveObjects(), before, `after seed ${seed}`);
  }
  for (const labelStyle of ['hex', 'decimal'] as const) {
    makeDrawer(M, layOutMaze(70), { box, labelStyle });
    assert.equal(liveObjects(), before, `after a ${labelStyle} label`);
  }
  const ownBoxBefore = liveObjects();
  makeDrawer(M, layOutMaze(70), { box, fault: 'no-pin' });
  assert.equal(liveObjects(), ownBoxBefore, 'after a failed drawer (in a box of its own)');
  const denseBox = prepareBox(M, { mazeKind: 'dense' });
  makeDrawer(M, layOutMaze(70, 'dense'), { box: denseBox });
  const denseBefore = liveObjects();
  makeDrawer(M, layOutMaze(70, 'dense'), { box: denseBox });
  assert.equal(liveObjects(), denseBefore, 'after a dense drawer');
  denseBox.dispose();
  box.dispose();
  assert.equal(liveObjects(), start, 'the boxes and their tiles are freed too');
});

test('memory stays flat over 30 drawers', async () => {
  const M = await loadEngine();
  const box = prepareBox(M);
  v8.setFlagsFromString('--expose-gc');
  const gc = vm.runInNewContext('gc'); // a real full GC before each reading, without a command-line flag
  const rss = [];
  for (let i = 0; i < 30; i++) {
    makeDrawer(M, layOutMaze(i % 2 ? 70 : 11893), { box });
    gc();
    rss.push(process.memoryUsage().rss);
  }
  box.dispose();
  const grewMB = (rss[29] - rss[9]) / 2 ** 20;
  assert.ok(grewMB < 30, `grew ${grewMB.toFixed(1)} MB from run 10 to run 30`);
});
