import type { ManifoldToplevel } from 'manifold-3d';
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../src/infrastructure/drawer-production/engine.ts';
import { toBinaryStl } from '../../src/domain/drawer-production/stl.ts';

let M: ManifoldToplevel;
let bytes: Uint8Array;
before(async () => {
  M = await loadEngine();
  const cube = M.Manifold.cube([2, 3, 4]).translate([-10, 5, 7]);
  bytes = toBinaryStl(M, cube, 70);
  cube.delete();
});

const view = () => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

test('header names the seed and is 80 bytes of text', () => {
  const header = new TextDecoder().decode(bytes.subarray(0, 80));
  assert.equal(header.trimEnd(), 'Gift Card Slide & Seek drawer seed 70');
  assert.equal(header.length, 80);
});

test('triangle count matches the file size', () => {
  const count = view().getUint32(80, true);
  assert.equal(count, 12);
  assert.equal(bytes.length, 84 + 50 * count);
});

test('the shape is moved so its lowest corner is at the origin', () => {
  const v = view();
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let t = 0; t < 12; t++) {
    for (let k = 0; k < 9; k++) {
      const x = v.getFloat32(84 + t * 50 + 12 + k * 4, true);
      min[k % 3] = Math.min(min[k % 3], x);
      max[k % 3] = Math.max(max[k % 3], x);
    }
  }
  assert.deepEqual(min, [0, 0, 0]);
  assert.deepEqual(max, [2, 3, 4]);
});

test('each normal is a unit vector pointing out of the shape, and the attribute is 0', () => {
  const v = view();
  for (let t = 0; t < 12; t++) {
    const o = 84 + t * 50;
    const n = [0, 1, 2].map((i) => v.getFloat32(o + i * 4, true));
    assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-6);
    const centroid = [0, 1, 2].map((i) =>
      (v.getFloat32(o + 12 + i * 4, true) + v.getFloat32(o + 24 + i * 4, true) + v.getFloat32(o + 36 + i * 4, true)) / 3,
    );
    const out = centroid.map((c, i) => c - [1, 1.5, 2][i]);
    assert.ok(n[0] * out[0] + n[1] * out[1] + n[2] * out[2] > 0, `triangle ${t} faces inwards`);
    assert.equal(v.getUint16(o + 48, true), 0);
  }
});
