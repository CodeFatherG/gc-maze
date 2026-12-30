// The engraved gift tag is made on the Maker's device, so nobody looks it over before it prints. The name must be the only thing
// that differs from the blank tag, cut deep enough to read, inside the border and the right way round on the finished present.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { Manifold } from 'manifold-3d';
import { engraveName } from '../src/application/print-kit/index.ts';
import { TAGS } from '../src/domain/print-kit/index.ts';
import { readStl } from '../src/infrastructure/maker-session/read-stl.ts';
import { centreOfMass, inTheBox } from './support/placed-parts.ts';
import { meshReport, readBinaryStl, stlToManifold } from './support/stl-check.ts';
import { asRead, blankTag, ENGRAVABLE, engravedTag, lettersCut, PANELS, tagPart } from './support/tag-face.ts';

/** mm: two layers. */
const DEEP = 0.4;
/** mm: room left inside the border, less a hair for rounding. */
const MARGIN = 1.2 - 0.02;
const NAMES = ['Zoë', 'Olivia', 'Mum & Dad', 'Peggy\nÅsa', 'Nguyễn\nẰnh', '8 (B) "&"'];

for (const tag of ENGRAVABLE) {
  test(`the name is cut 0.4 mm into the face, inside the border, and nothing else changes (${tag})`, async () => {
    const blank = await stlToManifold(blankTag(tag));
    for (const name of NAMES) {
      const stl = await engravedTag(tag, name);
      const { nan, edgesNotSharedByTwo, directedEdgesRepeated, bodies } = meshReport(readBinaryStl(stl));
      assert.deepEqual({ nan, edgesNotSharedByTwo, directedEdgesRepeated, bodies }, { nan: 0, edgesNotSharedByTwo: 0, directedEdgesRepeated: 0, bodies: 1 }, `${name}: one closed solid`);

      const engraved = await stlToManifold(stl);
      assert.ok(engraved.subtract(blank).volume() < 0.01, `${name}: nothing is added or moved`);
      const [before, after] = [blank, engraved].map((part) => part.boundingBox());
      for (const i of [0, 1, 2]) {
        assert.ok(Math.abs(before.min[i] - after.min[i]) < 1e-4 && Math.abs(before.max[i] - after.max[i]) < 1e-4, `${name}: the same size, in the same place`);
      }

      const face = (await asRead(tag, blankTag(tag))).boundingBox().max[2];
      const pieces = await lettersCut(tag, stl);
      assert.ok(pieces.length > 0, `${name} is engraved`);
      const { min, max } = PANELS[tag];
      for (const piece of pieces) {
        const cut = piece.boundingBox();
        assert.ok(Math.abs(cut.max[2] - face) < 0.001 && Math.abs(face - cut.min[2] - DEEP) < 0.001, `${name}: from the face, ${DEEP} mm deep`);
        assert.ok(Math.abs(piece.volume() - piece.project().area() * DEEP) < 0.01, `${name}: with straight sides and a flat floor`);
        for (const i of [0, 1]) assert.ok(cut.min[i] >= min[i] + MARGIN && cut.max[i] <= max[i] - MARGIN, `${name}: inside the border, ${cut.min} to ${cut.max}`);
      }
    }
  });

  test(`the name is in the middle of the panel, and both lines share that middle (${tag})`, async () => {
    const middle = (PANELS[tag].min[0] + PANELS[tag].max[0]) / 2;
    const across = (pieces: Manifold[]) => {
      const boxes = pieces.map((piece) => piece.boundingBox());
      return (Math.min(...boxes.map(({ min }) => min[0])) + Math.max(...boxes.map(({ max }) => max[0]))) / 2;
    };
    const one = await lettersCut(tag, await engravedTag(tag, 'Emma'));
    assert.ok(Math.abs(across(one) - middle) < 0.1);
    const both = await lettersCut(tag, await engravedTag(tag, 'HHHH\nH'));
    const [last, ...first] = both.sort((a, b) => a.boundingBox().max[1] - b.boundingBox().max[1]);
    assert.equal(first.length, 4);
    assert.ok(Math.abs(across(first) - middle) < 0.1 && Math.abs(across([last]) - middle) < 0.1);
  });

  test(`the name reads the right way round on the present (${tag})`, async () => {
    const [letter, ...others] = await lettersCut(tag, await engravedTag(tag, 'L'));
    assert.equal(others.length, 0);
    const { min: [left, foot], max: [right, top] } = letter.boundingBox();
    const [across, up] = [(right - left) / 2, (top - foot) / 2];
    const inQuarter = (x: number, y: number) => letter.trimByPlane([1, 0, 0], x).trimByPlane([-1, 0, 0], -x - across)
      .trimByPlane([0, 1, 0], y).trimByPlane([0, -1, 0], -y - up).volume() > 0.01;
    assert.ok(inQuarter(left, foot + up), 'its stem is on the left');
    assert.ok(inQuarter(left + across, foot), 'its foot goes to the right');
    assert.ok(!inQuarter(left + across, foot + up), 'with nothing above the foot');
  });

  test(`neighbouring letters keep a wall between them that prints (${tag})`, async () => {
    for (const [name, strokes] of [['Barbara', 7], ['Peggy', 5], ['Alt', 3], ['AVATAR', 6]] as const) {
      const pieces = await lettersCut(tag, await engravedTag(tag, name));
      assert.equal(pieces.length, strokes, `${name}: every letter is on its own`);
      for (const [i, piece] of pieces.entries()) {
        for (const other of pieces.slice(i + 1)) assert.ok(piece.minGap(other, 1) >= 0.45, `${name}: ${piece.minGap(other, 1).toFixed(2)} mm between two letters`);
      }
    }
  });

  test(`tails of the first line stay clear of accents on the second (${tag})`, async () => {
    for (const name of ['Peggy\nÅsa', 'Nguyễn\nẰnh']) {
      const made = await engraveName({ tag, text: name, blank: readStl(blankTag(tag)) });
      assert.ok(made.ok);
      const pieces = await lettersCut(tag, await engravedTag(tag, name));
      const top = (piece: Manifold) => piece.boundingBox().max[1];
      const highest = Math.max(...pieces.map(top));
      // The first line's lowest letters are this close under its highest accent; the second line's highest accents are further down.
      const inFirst = (piece: Manifold) => top(piece) > highest - 0.92 * made.capitals;
      const [first, second] = [pieces.filter(inFirst), pieces.filter((piece) => !inFirst(piece))];
      assert.ok(first.length >= 5 && second.length >= 3, `${name}: ${first.length} and ${second.length}`);
      for (const piece of first) {
        for (const other of second) assert.ok(piece.minGap(other, 1) >= 0.75, `${name}: ${piece.minGap(other, 1).toFixed(2)} mm between the lines`);
      }
    }
  });
}

test('the same name gives the same file every time', async () => {
  for (const tag of ENGRAVABLE) assert.ok((await engravedTag(tag, 'Zoë')).equals(await engravedTag(tag, 'Zoë')));
});

test('a hanging tag with a name still rests at the slant of a blank one', async () => {
  const [strap] = TAGS.find(({ id }) => id === 'hanging')!.parts;
  const hook = inTheBox(await stlToManifold(fs.readFileSync(new URL(`../site/fixed_parts/${strap.file}`, import.meta.url))), strap.place)
    .trimByPlane([1, 0, 0], 53.2).boundingBox(); // past the tag, where only the hook's crosspiece is left
  /** Degrees that the tag would swing to get its weight straight under the hook. */
  const swing = async (stl: Uint8Array) => {
    const [, back, height] = centreOfMass(inTheBox(await stlToManifold(stl), tagPart('hanging').place));
    return Math.atan2(back - (hook.min[1] + hook.max[1]) / 2, hook.min[2] - height) * 180 / Math.PI;
  };
  const blank = await swing(blankTag('hanging'));
  for (const name of [...NAMES, 'Jj', 'Isabella']) {
    const turned = (await swing(await engravedTag('hanging', name))) - blank;
    assert.ok(Math.abs(turned) < 1, `${name}: it turns ${turned.toFixed(2)}°`);
  }
});
