// The "Closed mesh" fit test must reject a mesh with a flipped triangle, not only one with a hole:
// reversing one triangle keeps every edge shared by two triangles but breaks the winding (PR #14 review).
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../site/drawer/engine.js';
import { buildDrawer, buildShell } from '../../site/drawer/drawer.js';
import { toBinaryStl } from '../../site/drawer/stl.js';
import { runFitTests } from '../../site/drawer/fit-tests.js';
import { layOutMaze } from '../../site/maze/maze.js';

let M;
let parts;
before(async () => {
  M = await loadEngine();
  const maze = layOutMaze(70);
  const drawer = buildDrawer(M, maze);
  parts = { maze, drawer, shell: buildShell(M).shell, stl: toBinaryStl(M, drawer, 70) };
});

const closedMesh = (stl) =>
  runFitTests(M, { ...parts, stl }, { stopAtFirstFailure: false }).results.find((r) => r.name === 'Closed mesh').passed;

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
