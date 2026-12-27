// The released drawer is the reference generator's plain drawer with the maker's stamp, the ears that hold the card and a
// second finger notch, in every label style. Its seed label reads back as the seed, and the label is hidden when closed but
// shows after the first pull.
// Everything is read back from the STL bytes the site makes, never from the site's own geometry.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadEngine } from '../src/infrastructure/drawer-production/engine.ts';
import { makeDrawer, type DrawerReleased } from '../src/domain/drawer-production/make-drawer.ts';
import { labelText } from '../src/domain/drawer-production/label.ts';
import { layOutMaze, type LaidOutMaze } from '../src/domain/maze-design/maze.ts';
import {
  stlToManifold,
  extents,
  shapeDifference,
  decodeBinaryLabel,
  decodeSeedLabel,
  engravedNearFront,
  labelStripDifference,
  labelVisibility,
  meshReport,
  stampIn,
  readBinaryStl,
  DRAWER_EXTENTS,
  DRAWER_MIN,
  STAMP_VOLUME,
  UPPER_MIN,
  withCardHold,
} from './support/stl-check.ts';
import { referenceMaze } from './support/reference-maze.ts';
import type { Manifold } from 'manifold-3d';

const fixture = (name: string) => fs.readFileSync(new URL(`./fixtures/reference/${name}`, import.meta.url));
const released: Record<number, DrawerReleased> = {};
type Style = 'binary' | 'hex' | 'decimal';
let release: (maze: LaidOutMaze, labelStyle: Style) => Uint8Array;

before(async () => {
  const M = await loadEngine();
  release = (maze, labelStyle) => {
    const result = makeDrawer(M, maze, { labelStyle });
    if (!result.released) throw new Error(`seed ${maze.seed} in ${labelStyle} fails ${result.failedTest}`);
    return result.stl;
  };
  for (const seed of [70, 11893]) {
    const result = makeDrawer(M, referenceMaze(seed));
    assert.equal(result.released, true, `seed ${seed} is released`);
    if (result.released) released[seed] = result;
  }
});

/** The recorded drawers are plain: no stamp, no ears, one notch. Ours must be the same drawer with all of those. */
async function assertMatchesWithStampAndCardHold(ours: Manifold, reference: Manifold): Promise<void> {
  const stamp = await stampIn(ours);
  assert.ok(Math.abs(stamp.volume() - STAMP_VOLUME) < 0.1, `the stamp takes ${stamp.volume().toFixed(1)} mm³`);
  const diff = shapeDifference(ours.add(stamp), await withCardHold(reference));
  assert.ok(diff < 1, `shape differs from the reference by ${diff.toFixed(3)} mm³, besides the stamp, the ears and the second notch`);
}

test("seed 70's drawer matches the reference generator, apart from the stamp, the ears and the second notch", async () => {
  const ours = await stlToManifold(released[70].stl);
  const { min, size } = extents(ours);
  for (const v of min) assert.ok(Math.abs(v) < 1e-4, `sits at the origin: ${min}`);
  size.forEach((v, i) => assert.ok(Math.abs(v - DRAWER_EXTENTS[i]) <= 0.05, `size ${size} vs ${DRAWER_EXTENTS}`));
  const volume = ours.volume();
  assert.ok(Math.abs(volume - 17003.6) <= 0.1, `volume ${volume.toFixed(1)} mm³`);
  const reference = await stlToManifold(fixture('3_Card_drawer_seed70.stl'), DRAWER_MIN);
  await assertMatchesWithStampAndCardHold(ours.translate(DRAWER_MIN), reference);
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

for (const [style, seed, text] of [
  ['hex', 70, '0046h'],
  ['hex', 11893, '2E75h'],
  ['decimal', 70, '70'],
  ['decimal', 11893, '11893'],
] as const) {
  test(`the ${style} drawer for seed ${seed} matches the reference generator, apart from the stamp, the ears and the second notch`, async () => {
    const stl = release(referenceMaze(seed), style);
    const ours = await stlToManifold(stl, DRAWER_MIN);
    const reference = await stlToManifold(fixture(`3_Card_drawer_seed${seed}_${style}.stl`), DRAWER_MIN);
    extents(ours).size.forEach((v, i) => assert.ok(Math.abs(v - DRAWER_EXTENTS[i]) <= 0.05, `size ${v} vs ${DRAWER_EXTENTS[i]}`));
    await assertMatchesWithStampAndCardHold(ours, reference);
    // The label is a tiny part of the drawer, so it is also compared alone, more closely.
    const label = await labelStripDifference(ours, reference);
    assert.ok(label < 0.01, `label differs from the reference by ${label.toFixed(4)} mm³`);

    const { nan, degenerate, edgesNotSharedByTwo, directedEdgesRepeated, bodies, signedVolume } = meshReport(readBinaryStl(stl));
    assert.deepEqual(
      { nan, degenerate, edgesNotSharedByTwo, directedEdgesRepeated, bodies },
      { nan: 0, degenerate: 0, edgesNotSharedByTwo: 0, directedEdgesRepeated: 0, bodies: 1 },
    );
    assert.ok(signedVolume > 0, 'not inside out');
  });

  test(`the ${style} label on seed ${seed}'s drawer reads ${text}`, async () => {
    const drawer = await stlToManifold(release(referenceMaze(seed), style), DRAWER_MIN);
    assert.deepEqual(await decodeSeedLabel(drawer), { style, text, seed });
  });
}

test('every character, and the shortest and longest numbers, read back from the drawer', async () => {
  for (const [style, seed, text] of [
    ['hex', 0x0123, '0123h'],
    ['hex', 0x4567, '4567h'],
    ['hex', 0x89ab, '89Abh'],
    ['hex', 0xcdef, 'CdEFh'],
    ['hex', 0x0c01, '0C01h'], // the blanks beside C and 1 look like the end of a shorter label
    ['decimal', 0, '0'],
    ['decimal', 65535, '65535'],
  ] as const) {
    const drawer = await stlToManifold(release(layOutMaze(seed), style), DRAWER_MIN);
    assert.deepEqual(await decodeSeedLabel(drawer), { style, text, seed });
  }
});

test('the label is hidden when closed and shows after the first pull', async () => {
  const served = fs.readFileSync(new URL('../site/fixed_parts/1_Box_top.stl', import.meta.url)); // the top the Maker prints
  const boxTop = await stlToManifold(served, UPPER_MIN);
  for (const [style, seed] of [['binary', 11893], ['hex', 11893], ['hex', 0x89ab], ['decimal', 65535], ['decimal', 0]] as const) {
    const name = `seed ${seed} in ${style}`;
    const drawer = await stlToManifold(release(layOutMaze(seed), style), DRAWER_MIN);
    assert.equal((await decodeSeedLabel(drawer)).style, style, name);
    const seen = await labelVisibility(drawer, boxTop);
    assert.ok(seen.labelArea > 1, `${name}: there is a label to see (${seen.labelArea} mm²)`);
    assert.ok(seen.visibleWhenClosed < 1e-6, `${name}: ${seen.visibleWhenClosed} mm² shows while closed`);
    assert.ok(seen.coveredAfterFirstPull < 1e-6, `${name}: ${seen.coveredAfterFirstPull} mm² still covered after one pull`);
    if (style !== 'binary') {
      // Set back 1.2 mm, so no character shows at the front of the closed drawer. The characters start exactly
      // there and the file rounds to 32-bit numbers, so the strip checked stops just short of it.
      const near = await engravedNearFront(drawer, 1.199);
      assert.ok(near < 1e-6, `${name}: ${near} mm² is engraved too close to the panel front`);
    }
  }
});
