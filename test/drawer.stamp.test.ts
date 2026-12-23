// Every drawer carries the maker's stamp, the PapaG logo, in the middle of its card pocket, so the Recipient sees who
// designed it. It leaves a solid floor over the maze grooves, and only the stamp, the ears and the second finger notch set a
// drawer apart from a plain one.
// Everything is read back from the STL bytes the site makes.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { Manifold } from 'manifold-3d';
import { loadEngine } from '../src/infrastructure/drawer-production/engine.ts';
import { makeDrawer, prepareBox } from '../src/domain/drawer-production/make-drawer.ts';
import { layOutMaze } from '../src/domain/maze-design/maze.ts';
import { DRAWER_MIN, HOLD_VOLUME, STAMP_VOLUME, manifold, shapeDifference, stampIn, stlToManifold } from './support/stl-check.ts';

const STYLES = ['binary', 'hex', 'decimal'] as const;
/** The volume (mm³) of each seed's plain drawer, with no stamp, no ears and one finger notch, in the order of STYLES. */
const PLAIN: Readonly<Record<number, readonly [number, number, number]>> = {
  0: [17112.276, 17104.017, 17119.032],
  70: [17106.208, 17104.941, 17116.722],
  4105: [17106.208, 17106.348, 17110.695],
  65535: [17079.913, 17107.713, 17103.219],
};
const drawers: Array<{ name: string; plain: number; drawer: Manifold }> = [];

before(async () => {
  const M = await loadEngine();
  const box = prepareBox(M);
  for (const [seed, volumes] of Object.entries(PLAIN)) {
    for (const [i, labelStyle] of STYLES.entries()) {
      const name = `seed ${seed} in ${labelStyle}`;
      const result = makeDrawer(M, layOutMaze(Number(seed)), { labelStyle, box });
      if (!result.released) throw new Error(`${name} fails ${result.failedTest}`);
      drawers.push({ name, plain: volumes[i], drawer: await stlToManifold(result.stl, DRAWER_MIN) });
    }
  }
  box.dispose();
});

test('every maze and label style has the same upright logo in its card pocket, over a solid floor', async () => {
  const M = await manifold();
  const { widthMm, rings }: { widthMm: number; rings: Array<Array<[number, number]>> } =
    JSON.parse(fs.readFileSync(new URL('./fixtures/logo-outline.json', import.meta.url), 'utf8'));
  const scale = 19 / widthMm;
  // The outline's y points to the back of the drawer, so a turned or mirrored stamp doesn't match.
  const logo = new M.CrossSection(rings.map((ring) => ring.map(([x, y]): [number, number] => [x * scale, y * scale])))
    .extrude(0.4)
    .translate([0, 49.25, 2.8]);

  for (const { name, drawer } of drawers) {
    const stamp = await stampIn(drawer);
    assert.equal(stamp.decompose().length, 11, `${name}: stripes`);
    // In the box's frame, X 0 is the middle of the drawer. The floor is at 3.2 and a groove's roof at 2.2, so a stamp
    // that stops at 2.8 is 0.4 deep and leaves 0.6 over a groove.
    const { min, max } = stamp.boundingBox();
    [[min, [-9.5, 39.87, 2.8]], [max, [9.5, 58.63, 3.2]]].forEach(([actual, expected]) =>
      actual.forEach((v, i) => assert.ok(Math.abs(v - expected[i]) < 0.01, `${name}: stamp corner ${actual} vs ${expected}`)));
    assert.ok(Math.abs(stamp.volume() - STAMP_VOLUME) < 0.1, `${name}: ${stamp.volume()} mm³`);
    const difference = shapeDifference(stamp, logo);
    assert.ok(difference < 0.01, `${name}: differs from the logo by ${difference} mm³`);
  }
});

test('the stamp, the ears and the second notch are all that change a plain drawer', () => {
  for (const { name, plain, drawer } of drawers) {
    const taken = plain - drawer.volume();
    assert.ok(Math.abs(taken - (STAMP_VOLUME + HOLD_VOLUME)) < 0.1, `${name}: ${taken.toFixed(2)} mm³ taken`);
  }
});
