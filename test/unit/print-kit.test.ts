import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  BASES, BOWS, DEFAULT_BASE, DEFAULT_BOW, PARTS_DIR, baseById, bowByLetter, boxParts,
} from '../../src/domain/print-kit/print-kit.ts';

const supplied = JSON.parse(fs.readFileSync(new URL('../fixtures/fixed-parts.sha256.json', import.meta.url), 'utf8'));

test('ten bows, A to J, in order, with their picker labels', () => {
  assert.deepEqual(BOWS.map((b) => b.letter), [...'ABCDEFGHIJ']);
  assert.deepEqual(BOWS.map((b) => b.label), [
    'A rosette', 'B classic', 'C pom-pom', 'D flat', 'E curling ribbon', 'F star', 'G big floppy',
    'H twisted loops', 'I snowflake (best in white)', 'J holly',
  ]);
});

test('three bases, from the hardest to solve to the easiest, each saying how much of the maze it shows', () => {
  assert.deepEqual(BASES.map((b) => [b.id, b.name, b.shows, b.part.file]), [
    ['hidden', 'Hidden floor', 'Shows none of the maze.', '2_Box_base.stl'],
    ['window', 'Small window', 'Shows the pin and about a quarter of the maze.', '2_Box_base_cutout_peek.stl'],
    ['open', 'Open floor', 'Shows the whole maze.', '2_Box_base_cutout_open.stl'],
  ]);
  for (const base of BASES) {
    assert.equal(base.picture, `${PARTS_DIR}thumbs/base-${base.id}.png`);
    assert.ok(base.part.what.includes(base.name), `${base.name}: the parts list says which base it is`);
  }
});

test('baseById finds a base or gives undefined; the floor is hidden until the Maker picks another', () => {
  assert.equal(baseById('open')?.name, 'Open floor');
  assert.equal(baseById('glass'), undefined);
  assert.equal(baseById(DEFAULT_BASE)?.name, 'Hidden floor');
});

test('a box has four parts, with only the chosen base, each with how it lies on the bed', () => {
  for (const base of BASES) {
    const parts = boxParts(base);
    assert.deepEqual(parts.map((p) => [p.name, p.file]), [
      ['Box top', '1_Box_top.stl'],
      ['Box base', base.part.file],
      ['Ribbon', '4_Ribbon_print_upside_down.stl'],
      ['Twist pin', '5_Twist_pin_print_lying_flat.stl'],
    ]);
    for (const [i, orientation] of [
      /prints with its open side on the bed/i, /prints upright, pegs up/i, /prints upside down/i, /prints lying on a flat side/i,
    ].entries()) assert.match(parts[i].what, orientation);
  }
});

test('every supplied part that is not a bow is offered with one of the bases', () => {
  const offered = new Set(BASES.flatMap((base) => boxParts(base).map((p) => p.file)));
  assert.deepEqual([...offered].sort(), Object.keys(supplied).filter((f) => !f.startsWith('6_Bow_')).sort());
});

test('every bow file is a supplied part, and every supplied bow is offered once', () => {
  const files = BOWS.flatMap((b) => b.files.map((f) => f.file));
  assert.deepEqual([...files].sort(), Object.keys(supplied).filter((f) => f.startsWith('6_Bow_')).sort());
});

test('holly is green leaves and a red berry cap; every other bow is one file', () => {
  for (const bow of BOWS) {
    if (bow.letter === 'J') {
      assert.deepEqual(bow.files.map((f) => [f.file, f.colour]), [
        ['6_Bow_J_holly_leaves.stl', 'green'],
        ['6_Bow_J_holly_berry_cap.stl', 'red'],
      ]);
      assert.equal(bow.colour, 'green leaves and a red berry cap');
    } else {
      assert.equal(bow.files.length, 1, bow.label);
    }
  }
});

test('colours: red A to H, white I', () => {
  for (const bow of BOWS.slice(0, 8)) assert.equal(bow.colour, 'red', bow.label);
  assert.equal(bowByLetter('I')?.colour, 'white');
});

test('thumbnails are the rendered bow pictures', () => {
  for (const bow of BOWS) assert.equal(bow.thumbnail, `${PARTS_DIR}thumbs/bow-${bow.letter.toLowerCase()}.png`);
});

test('bowByLetter finds a bow or gives undefined; the default is a real bow', () => {
  assert.equal(bowByLetter('H')?.label, 'H twisted loops');
  assert.equal(bowByLetter('K'), undefined);
  assert.equal(bowByLetter(DEFAULT_BOW)?.label, 'A rosette');
});

test('the catalogue cannot be changed by the page', () => {
  assert.ok(Object.isFrozen(BOWS));
  assert.ok(Object.isFrozen(BASES) && BASES.every((b) => Object.isFrozen(b)));
  assert.ok(boxParts(BASES[0]).every((p) => Object.isFrozen(p)));
  for (const bow of BOWS) {
    assert.ok(Object.isFrozen(bow) && Object.isFrozen(bow.files), bow.label);
    for (const f of bow.files) assert.ok(Object.isFrozen(f));
  }
});
