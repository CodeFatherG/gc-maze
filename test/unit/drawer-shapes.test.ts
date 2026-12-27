// Shapes against the reference generator's numbers (reference spec §11).
import type { ManifoldToplevel } from 'manifold-3d';
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../src/infrastructure/drawer-production/engine.ts';
import { buildDrawer, buildShell, drawerSizes } from '../../src/domain/drawer-production/drawer.ts';
import { referenceMaze } from '../support/reference-maze.ts';

let M: ManifoldToplevel;
before(async () => {
  M = await loadEngine();
});

const near = (actual: number, expected: number, tol: number, what: string) =>
  assert.ok(Math.abs(actual - expected) <= tol, `${what}: ${actual} vs ${expected}`);

test('the box model is two plain halves', () => {
  // Only the slot, the pin and the rim matter to a drawer, so the model has nothing else cut from it or added to it.
  const { lower, upper, shell } = buildShell(M);
  near(lower.volume(), 30898.8, 0.1, 'lower');
  near(upper.volume(), 277720.3, 0.1, 'upper');
  near(shell.volume(), 30898.8 + 277720.3, 0.2, 'shell');
});

test('a box without its pin is missing only the pin', () => {
  const pinVolume = buildShell(M).lower.volume() - buildShell(M, { pin: false }).lower.volume();
  near(pinVolume, Math.PI * (3.4 / 2) ** 2 * 1.9, 0.1, 'pin volume');
  const densePin = buildShell(M, { mazeKind: 'dense' }).lower.subtract(buildShell(M, { mazeKind: 'dense', pin: false }).lower);
  near(densePin.volume(), 1.85 * 1.85 * 1.2, 1e-3, 'dense pin volume');
  const { min, max } = densePin.boundingBox();
  [-0.925, 6.075, 2.4].forEach((mm, i) => near(min[i], mm, 1e-6, `dense pin from ${'xyz'[i]}`));
  [0.925, 7.925, 3.6].forEach((mm, i) => near(max[i], mm, 1e-6, `dense pin to ${'xyz'[i]}`));
});

test('the reference mazes for seeds 70 and 11893 give drawers with the expected volumes, in the box frame', () => {
  for (const [seed, volume] of [[70, 17003.6], [11893, 16991.4]] as const) {
    const drawer = buildDrawer(M, referenceMaze(seed));
    near(drawer.volume(), volume, 0.05, `seed ${seed}`);
    const { min, max } = drawer.boundingBox();
    near(min[0], -48.5, 1e-6, 'left');
    near(max[0], 48.5, 1e-6, 'right');
    near(min[1], -4, 1e-6, 'pull tab front');
    near(max[1], 95.5, 1e-6, 'back');
    near(min[2], 0, 1e-6, 'bottom');
    near(max[2], 5, 1e-6, 'top');
  }
});

test('dimensions are derived as in the reference, and both kinds are the same size outside', () => {
  for (const mazeKind of ['sparse', 'dense'] as const) {
    const sizes = drawerSizes(mazeKind);
    near(sizes.W, 97, 1e-9, `${mazeKind} W`);
    near(sizes.D, 100, 1e-9, `${mazeKind} D`);
    near(sizes.SLOT_TOP, 7.8, 1e-9, `${mazeKind} SLOT_TOP`);
    near(sizes.BODY_T, 5, 1e-9, `${mazeKind} BODY_T`);
  }
});
