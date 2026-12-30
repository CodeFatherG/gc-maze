// The files a run offers hold exactly the bytes their context made: a painter may hand back a view into a larger
// buffer, and the download must not carry the bytes around it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runMaze } from '../../src/application/maker-session/run.ts';

test('each sheet file holds only the bytes the painter returned', async () => {
  const backing = new Uint8Array([0, 0, 137, 80, 78, 71, 0, 0]);
  const outcome = await runMaze({ by: 'seed', seed: 70 }, { paint: async () => backing.subarray(2, 6) });
  assert.equal(outcome.kind, 'accepted');
  const sheet = outcome.kind === 'accepted' ? outcome.sheet : undefined;
  for (const file of [sheet?.file, sheet?.cashFile]) assert.deepEqual([...new Uint8Array(file?.bytes ?? new ArrayBuffer(0))], [137, 80, 78, 71]);
});
