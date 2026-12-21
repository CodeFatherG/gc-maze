// NFR-4: drawers don't leak WASM memory. The kernel doesn't expose its heap size, so every object the
// drawer code makes is counted, and process memory is checked loosely over many runs.
import { test } from 'node:test';
import v8 from 'node:v8';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { loadEngine } from '../../site/drawer/engine.js';
import { makeDrawer, prepareBox } from '../../site/drawer/make-drawer.js';
import { liveObjects } from '../../site/drawer/scope.js';
import { layOutMaze } from '../../site/maze/maze.js';

test('every kernel object made for a drawer is freed', async () => {
  const M = await loadEngine();
  const start = liveObjects();
  const box = prepareBox(M);
  const before = liveObjects();
  for (const seed of [70, 11893]) {
    makeDrawer(M, layOutMaze(seed), { box });
    assert.equal(liveObjects(), before, `after seed ${seed}`);
  }
  makeDrawer(M, layOutMaze(70), { box, fault: 'no-pin' });
  assert.equal(liveObjects(), before, 'after a failed drawer');
  box.dispose();
  assert.equal(liveObjects(), start, 'the box is freed too');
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
