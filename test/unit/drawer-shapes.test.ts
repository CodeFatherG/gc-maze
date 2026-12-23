// Shapes against the reference generator's numbers (reference spec §11).
import type { ManifoldToplevel } from 'manifold-3d';
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../src/infrastructure/drawer-production/engine.ts';
import { buildDrawer, buildShell, DIMENSIONS } from '../../src/domain/drawer-production/drawer.ts';
import { referenceMaze } from '../support/reference-maze.ts';
import { STAMP_VOLUME } from '../support/stl-check.ts';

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
  const { PIN_D, PIN_H } = DIMENSIONS;
  near(pinVolume, Math.PI * (PIN_D / 2) ** 2 * PIN_H, 0.1, 'pin volume');
});

test('the reference mazes for seeds 70 and 11893 give drawers with the reference volumes less the stamp, in the box frame', () => {
  for (const [seed, volume] of [[70, 17106.2], [11893, 17094.1]] as const) {
    const drawer = buildDrawer(M, referenceMaze(seed));
    near(drawer.volume(), volume - STAMP_VOLUME, 0.05, `seed ${seed}`);
    const { min, max } = drawer.boundingBox();
    near(min[0], -48.5, 1e-6, 'left');
    near(max[0], 48.5, 1e-6, 'right');
    near(min[1], -4, 1e-6, 'pull tab front');
    near(max[1], 95.5, 1e-6, 'back');
    near(min[2], 0, 1e-6, 'bottom');
    near(max[2], 5, 1e-6, 'top');
  }
});

test('dimensions are derived as in the reference', () => {
  near(DIMENSIONS.W, 97, 1e-9, 'W');
  near(DIMENSIONS.D, 100, 1e-9, 'D');
  near(DIMENSIONS.SLOT_TOP, 7.8, 1e-9, 'SLOT_TOP');
  near(DIMENSIONS.BODY_T, 5, 1e-9, 'BODY_T');
});
