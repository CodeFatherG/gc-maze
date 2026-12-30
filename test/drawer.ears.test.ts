// A gift card lying loose in the drawer would fall out when the Recipient turns the box over partway through the maze. So
// every drawer holds it in with an ear in each corner of the card pocket, and has a finger notch in each long wall to lift
// it out by. A banknote is held in by a printed cover the size of a card. Everything is read back from the STL bytes the site makes.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { CrossSection, Manifold } from 'manifold-3d';
import { loadEngine } from '../src/infrastructure/drawer-production/engine.ts';
import { makeDrawer, prepareBox } from '../src/domain/drawer-production/make-drawer.ts';
import { layOutMaze } from '../src/domain/maze-design/maze.ts';
import {
  DRAWER_MIN, EAR_Z, GROOVE_D, cardEars, facingDown, inPocket, manifold, meshReport, notchFaults, readBinaryStl, shapeDifference,
  stlToManifold,
} from './support/stl-check.ts';

/** A standard gift card (ISO/IEC 7810 ID-1), in mm; `thickest` is the most the standard allows. */
const CARD = { width: 53.98, length: 85.6, corner: 3.18, thickest: 0.84 };
/** The card pocket in the box's frame: its size, the middle of its length, and its floor. */
const POCKET = { width: 56, length: 87.5, middle: 49.25, floor: 3.2 };

interface MadeDrawer {
  name: string;
  stl: Uint8Array;
  drawer: Manifold;
}
const drawers: MadeDrawer[] = [];
const dense: MadeDrawer[] = [];

before(async () => {
  const M = await loadEngine();
  const box = prepareBox(M);
  for (const seed of [0, 70, 4105, 65535]) {
    for (const labelStyle of ['binary', 'hex', 'decimal'] as const) {
      const name = `seed ${seed} in ${labelStyle}`;
      const result = makeDrawer(M, layOutMaze(seed), { labelStyle, box });
      if (!result.released) throw new Error(`${name} fails ${result.failedTest}`);
      drawers.push({ name, stl: result.stl, drawer: await stlToManifold(result.stl, DRAWER_MIN) });
    }
  }
  box.dispose();
  const result = makeDrawer(M, layOutMaze(70, 'dense'));
  if (!result.released) throw new Error(`the dense drawer fails ${result.failedTest}`);
  dense.push({ name: 'dense seed 70', stl: result.stl, drawer: await stlToManifold(result.stl, DRAWER_MIN) });
});

test('every maze and label style has one ear in each pocket corner and nothing else in the pocket', async () => {
  const ears = await cardEars();
  for (const { name, drawer } of drawers) {
    const found = await inPocket(drawer);
    assert.equal(found.decompose().length, 4, `${name}: pieces in the pocket`);
    const difference = shapeDifference(found, ears);
    assert.ok(difference < 0.01, `${name}: differs from the four ears by ${difference} mm³`);
  }
});

/**
 * Every way a card-sized sheet, with its middle at the origin, can slide and turn at height `z` in the pocket: how many there are, and
 * how much of it (mm²) two opposite ears each cover at the least. A stiff sheet can't drop out while two opposite corners are caught.
 */
async function weakestHold(drawer: Manifold, sheet: CrossSection, z: number): Promise<{ positions: number; weakest: number }> {
  const M = await manifold();
  const range = (most: number, steps: number) => Array.from({ length: steps }, (_, i) => most * ((2 * i) / (steps - 1) - 1));
  const beside = drawer.slice(z);
  const ears = drawer.slice(EAR_Z + 0.3);
  const cornerOf = (x: -1 | 1, y: -1 | 1) =>
    ears.intersect(M.CrossSection.square([POCKET.width / 2, POCKET.length / 2])
      .translate([x < 0 ? -POCKET.width / 2 : 0, POCKET.middle + (y < 0 ? -POCKET.length / 2 : 0)]));
  const pairs = [[cornerOf(-1, -1), cornerOf(1, 1)], [cornerOf(1, -1), cornerOf(-1, 1)]];
  let positions = 0;
  let weakest = Infinity;
  for (const turned of range(1.6, 9)) {
    for (const x of range((POCKET.width - CARD.width) / 2, 11)) {
      for (const y of range((POCKET.length - CARD.length) / 2, 11)) {
        const placed = sheet.rotate(turned).translate([x, POCKET.middle + y]);
        if (placed.intersect(beside).area() > 1e-6) continue; // the pocket's walls don't let it go there
        positions++;
        const held = pairs.map((pair) => Math.min(...pair.map((ear) => placed.intersect(ear).area())));
        weakest = Math.min(weakest, Math.max(...held));
      }
    }
  }
  return { positions, weakest };
}

test('a standard card is held by two opposite ears wherever it slides or turns, and the thickest one lies flat under them', async () => {
  const M = await manifold();
  const { width, length, corner, thickest } = CARD;
  const card = M.CrossSection.square([width - 2 * corner, length - 2 * corner], true).offset(corner, 'Round', 2, 128);

  for (const { name, drawer } of drawers) {
    const { positions, weakest } = await weakestHold(drawer, card, POCKET.floor + thickest);
    assert.ok(positions > 50, `${name}: the card fits in ${positions} positions`);
    assert.ok(weakest >= 0.8, `${name}: two opposite ears cover at least ${weakest.toFixed(2)} mm² of the card each`);

    const lying = card.extrude(thickest).translate([0, POCKET.middle, POCKET.floor + 1e-3]);
    assert.ok(lying.intersect(drawer).volume() < 1e-6, `${name}: a ${thickest} mm card lies flat`);
  }
});

/** The thickest folded banknote the cover lies flat over, in mm. */
const THICKEST_NOTE = 0.4;

test('the cash cover is held over a folded note as a card is, in sparse and dense drawers, and a finger can reach its edges', async () => {
  const M = await manifold();
  const cover = await stlToManifold(fs.readFileSync(new URL('../site/fixed_parts/3_Cash_cover_print_flat.stl', import.meta.url)));
  const { min, max } = cover.boundingBox();
  const size = max.map((most, axis) => most - min[axis]);
  [CARD.width, CARD.length, 0.8].forEach((mm, axis) => assert.ok(Math.abs(size[axis] - mm) < 1e-3, `the cover is ${size} mm`));
  const middled = cover.translate([-(min[0] + max[0]) / 2, -(min[1] + max[1]) / 2, -min[2]]);
  const outline = middled.project();

  for (const { name, drawer } of [...drawers, ...dense]) {
    const { positions, weakest } = await weakestHold(drawer, outline, POCKET.floor + THICKEST_NOTE + 0.4);
    assert.ok(positions > 50, `${name}: the cover fits in ${positions} positions`);
    assert.ok(weakest >= 0.8, `${name}: two opposite ears cover at least ${weakest.toFixed(2)} mm² of the cover each`);

    const over = (note: number) => middled.translate([0, POCKET.middle, POCKET.floor + note]).intersect(drawer).volume();
    assert.ok(over(THICKEST_NOTE) < 1e-3, `${name}: it lies flat over the note, just touching the ears`);
    assert.ok(over(THICKEST_NOTE + 0.05) > 0.1, `${name}: and has no more room than that`);

    // From outside the drawer to just past the edge of the cover, wherever it has slid.
    for (const side of [-1, 1]) {
      const finger = M.Manifold.cube([5, 10, 3], true).translate([side * 28.4, POCKET.middle, POCKET.floor + 1.5 + 1e-3]);
      assert.equal(finger.intersect(drawer).volume(), 0, `${name}: the way to the edge on the ${side < 0 ? 'left' : 'right'} is open`);
      assert.ok(finger.intersect(middled.translate([0, POCKET.middle, POCKET.floor + THICKEST_NOTE])).volume() > 1, `${name}: and a finger gets to it`);
    }
  }
});

test('both long walls have a finger notch down to the pocket floor, with solid floor below', async () => {
  for (const { name, drawer } of drawers) {
    const { left, right, missingBelow } = await notchFaults(drawer);
    assert.ok(left < 0.01, `${name}: the left wall differs from a finger notch by ${left} mm³`);
    assert.ok(right < 0.01, `${name}: the right wall differs from a finger notch by ${right} mm³`);
    assert.ok(missingBelow < 0.01, `${name}: ${missingBelow} mm³ missing below the notches`);
  }
});

test('the drawer prints without supports: only the groove roofs and the small ears bridge a gap', () => {
  for (const { name, stl } of drawers) {
    const data = readBinaryStl(stl);
    const { nan, degenerate, edgesNotSharedByTwo, directedEdgesRepeated, bodies } = meshReport(data);
    assert.deepEqual(
      { nan, degenerate, edgesNotSharedByTwo, directedEdgesRepeated, bodies },
      { nan: 0, degenerate: 0, edgesNotSharedByTwo: 0, directedEdgesRepeated: 0, bodies: 1 },
      name,
    );
    const areas = facingDown(data);
    assert.deepEqual([...areas.keys()].sort((a, b) => a - b), [0, GROOVE_D, EAR_Z], `${name}: heights with a face looking down`);
    const underEars = areas.get(EAR_Z) ?? 0;
    assert.ok(Math.abs(underEars - 4 * 15.125) < 0.05, `${name}: ${underEars} mm² under the four ears`);
  }
});
