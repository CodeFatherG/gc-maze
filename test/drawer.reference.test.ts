// The released drawer is the reference generator's drawer, its seed label reads
// back in big and small dots, and the label is hidden when closed but shows after the first pull.
// Everything is read back from the STL bytes the site makes, never from the site's own geometry.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { layOutMaze } from '../src/maze/maze.ts';
import { loadEngine } from '../src/drawer/engine.ts';
import { makeDrawer, type DrawerReleased } from '../src/drawer/make-drawer.ts';
import { labelText } from '../src/drawer/label.ts';
import {
  stlToManifold,
  extents,
  shapeDifference,
  decodeBinaryLabel,
  labelVisibility,
  DRAWER_EXTENTS,
  DRAWER_MIN,
  UPPER_MIN,
} from './support/stl-check.ts';

const fixture = (name: string) => fs.readFileSync(new URL(`./fixtures/reference/${name}`, import.meta.url));
const released: Record<number, DrawerReleased> = {};

before(async () => {
  const M = await loadEngine();
  for (const seed of [70, 11893]) {
    const result = makeDrawer(M, layOutMaze(seed), { firstPullRequired: true });
    assert.equal(result.released, true, `seed ${seed} is released`);
    if (result.released) released[seed] = result;
  }
});

test("seed 70's drawer matches the reference generator", async () => {
  const ours = await stlToManifold(released[70].stl);
  const { min, size } = extents(ours);
  for (const v of min) assert.ok(Math.abs(v) < 1e-4, `sits at the origin: ${min}`);
  size.forEach((v, i) => assert.ok(Math.abs(v - DRAWER_EXTENTS[i]) <= 0.05, `size ${size} vs ${DRAWER_EXTENTS}`));
  const volume = ours.volume();
  assert.ok(Math.abs(volume - 17106.2) <= 0.005 * 17106.2, `volume ${volume.toFixed(1)} mm³`);
  const reference = await stlToManifold(fixture('3_Card_drawer_seed70.stl'));
  const diff = shapeDifference(ours, reference);
  assert.ok(diff < 1, `shape differs from the reference by ${diff.toFixed(3)} mm³`);
});

test("seed 11893's label reads 0010 1110 0111 0101 in big and small dots", async () => {
  assert.equal(labelText(11893), '0010 1110 0111 0101');
  assert.equal(released[11893].label, '0010 1110 0111 0101');
  const drawer = await stlToManifold(released[11893].stl, DRAWER_MIN);
  const read = await decodeBinaryLabel(drawer);
  assert.ok(read.centresEmpty.every(Boolean), 'all 16 dots are engraved');
  assert.equal(read.bits, '0010111001110101', 'big = 1, small = 0, most significant bit on the left');
  assert.equal(read.seed, 11893);
});

test('the label is hidden when closed and shows after the first pull', async () => {
  const drawer = await stlToManifold(released[11893].stl, DRAWER_MIN);
  const boxTop = await stlToManifold(fixture('1_Box_top_glue_on.stl'), UPPER_MIN);
  const seen = await labelVisibility(drawer, boxTop);
  assert.ok(seen.labelArea > 1, `there is a label to see (${seen.labelArea} mm²)`);
  assert.ok(seen.visibleWhenClosed < 1e-6, `${seen.visibleWhenClosed} mm² shows while closed`);
  assert.ok(seen.coveredAfterFirstPull < 1e-6, `${seen.coveredAfterFirstPull} mm² still covered after one pull`);
});
