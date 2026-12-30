// The file of an engraved gift tag.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readStl } from '../../src/infrastructure/maker-session/read-stl.ts';
import { writeStl } from '../../src/infrastructure/maker-session/write-stl.ts';

const TRIANGLES = new Float32Array([0, 0, 0, 2, 0, 0, 0, 3, 0, /* and */ 0, 0, 0, 0, 3, 0, 0, 0, 1.5]);

test('a written tag is read back as it was', () => {
  assert.deepEqual(readStl(writeStl(TRIANGLES)), TRIANGLES);
});

test('each triangle says which way it faces, as some slicers go by that', () => {
  const file = new DataView(writeStl(TRIANGLES).buffer);
  const facing = (t: number) => [0, 4, 8].map((at) => file.getFloat32(84 + t * 50 + at, true));
  assert.deepEqual([facing(0), facing(1)], [[0, 0, 1], [1, 0, 0]]);
});
