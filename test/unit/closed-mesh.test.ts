// The "Closed mesh" fit test must reject a mesh with a flipped triangle, not only one with a hole:
// reversing one triangle keeps every edge shared by two triangles but breaks the winding.
import type { ManifoldToplevel } from 'manifold-3d';
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../src/infrastructure/drawer-production/engine.ts';
import { buildDrawer, buildShell } from '../../src/domain/drawer-production/drawer.ts';
import { toBinaryStl } from '../../src/domain/drawer-production/stl.ts';
import { runFitTests, type FitTestParts } from '../../src/domain/drawer-production/fit-tests.ts';
import { layOutMaze } from '../../src/domain/maze-design/maze.ts';

let M: ManifoldToplevel;
let parts: FitTestParts;
before(async () => {
  M = await loadEngine();
  const maze = layOutMaze(70);
  const drawer = buildDrawer(M, maze);
  parts = { maze, drawer, shell: buildShell(M).shell, stl: toBinaryStl(M, drawer, 70) };
});

const closedMesh = (stl: Uint8Array) =>
  runFitTests(M, { ...parts, stl }, { stopAtFirstFailure: false }).results.find((r) => r.name === 'Closed mesh')?.passed;

test('the drawer as made passes', () => {
  assert.equal(closedMesh(parts.stl), true);
});

test('one flipped triangle fails', () => {
  const flipped = new Uint8Array(parts.stl);
  const at = 84 + 50 * 10 + 12; // triangle 10, first vertex
  const second = flipped.slice(at + 12, at + 24);
  flipped.copyWithin(at + 12, at + 24, at + 36); // vertex 2 ← vertex 3
  flipped.set(second, at + 24); // vertex 3 ← old vertex 2
  assert.equal(closedMesh(flipped), false);
});

/** STL bytes for triangles given as [[x,y,z]×3]. */
function stlOf(triangles: number[][][]): Uint8Array {
  const bytes = new Uint8Array(84 + 50 * triangles.length);
  const view = new DataView(bytes.buffer);
  view.setUint32(80, triangles.length, true);
  triangles.forEach((tri, t) => tri.flat().forEach((v, i) => view.setFloat32(84 + t * 50 + 12 + i * 4, v, true)));
  return bytes;
}
const tetra = (o = [0, 0, 0], flip = false): number[][][] => {
  const p = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]].map((q) => q.map((v, i) => v + o[i]));
  const faces = [[0, 2, 1], [0, 1, 3], [0, 3, 2], [1, 2, 3]].map((f) => (flip ? [f[0], f[2], f[1]] : f));
  return faces.map((f) => f.map((i) => p[i]));
};

test('a small closed solid passes (the check itself)', () => {
  assert.equal(closedMesh(stlOf(tetra())), true);
});

test('an empty STL fails', () => {
  assert.equal(closedMesh(stlOf([])), false);
});

test('a zero-area triangle fails, even with its edges paired', () => {
  const a = [0, 0, 0];
  const b = [1, 0, 0];
  const c = [2, 0, 0]; // collinear: no area
  assert.equal(closedMesh(stlOf([...tetra([5, 0, 0]), [a, b, c], [a, c, b]])), false);
});

test('two separate solids fail', () => {
  assert.equal(closedMesh(stlOf([...tetra(), ...tetra([5, 0, 0])])), false);
});

test('an inside-out solid fails', () => {
  assert.equal(closedMesh(stlOf(tetra([0, 0, 0], true))), false);
});
