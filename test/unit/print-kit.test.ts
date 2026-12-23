import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  BASES, BOWS, DEFAULT_BASE, DEFAULT_BOW, PARTS_DIR, baseById, bowByLetter, boxParts, needsBrim, partNote,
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
    assert.ok(partNote(base.part).includes(base.name), `${base.name}: the parts list says which base it is`);
  }
});

test('baseById finds a base or gives undefined; the floor is hidden until the Maker picks another', () => {
  assert.equal(baseById('open')?.name, 'Open floor');
  assert.equal(baseById('glass'), undefined);
  assert.equal(baseById(DEFAULT_BASE)?.name, 'Hidden floor');
});

test('a box has five parts, with only the chosen base; only the side ribbon is printed more than once', () => {
  for (const base of BASES) {
    const parts = boxParts(base);
    assert.deepEqual(parts.map((p) => p.file), [
      '1_Box_top_glue_on.stl', base.part.file, '4_Ribbon_top_cross.stl', '5_Ribbon_side_x3.stl', '6_Ribbon_front_short.stl',
    ]);
    assert.deepEqual(parts.filter((p) => p.copies !== 1).map((p) => [p.name, p.copies]), [['Side ribbon', 3]]);
  }
});

test('every supplied part that is not a bow is offered with one of the bases', () => {
  const offered = new Set(BASES.flatMap((base) => boxParts(base).map((p) => p.file)));
  assert.deepEqual([...offered].sort(), Object.keys(supplied).filter((f) => !f.startsWith('7_Bow_')).sort());
});

test('every bow file is a supplied part, and every supplied bow is offered once', () => {
  const files = BOWS.flatMap((b) => b.files.map((f) => f.file));
  assert.deepEqual([...files].sort(), Object.keys(supplied).filter((f) => f.startsWith('7_Bow_')).sort());
});

test('holly is green leaves and red berries; every other bow is one file', () => {
  for (const bow of BOWS) {
    if (bow.letter === 'J') {
      assert.deepEqual(bow.files.map((f) => [f.file, f.colour]), [
        ['7_Bow_J_holly_leaves_green.stl', 'green'],
        ['7_Bow_J_holly_berries_red.stl', 'red'],
      ]);
      assert.equal(bow.colour, 'green leaves and red berries');
    } else {
      assert.equal(bow.files.length, 1, bow.label);
    }
  }
});

test('colours: red A to H, white I', () => {
  for (const bow of BOWS.slice(0, 8)) assert.equal(bow.colour, 'red', bow.label);
  assert.equal(bowByLetter('I')?.colour, 'white');
});

test("the side ribbon's count comes from the catalogue, not from its note", () => {
  const parts = boxParts(BASES[0]);
  const side = parts.find((p) => p.copies > 1);
  assert.ok(side);
  assert.equal(side.name, 'Side ribbon');
  assert.doesNotMatch(side.what, /\d|copies/);
  assert.equal(partNote(side), `${side.what} Print 3 copies.`);
  for (const part of parts.filter((p) => p.copies === 1)) assert.equal(partNote(part), part.what);
});

test('only B and H need a brim', () => {
  assert.deepEqual(BOWS.filter(needsBrim).map((b) => b.letter), ['B', 'H']);
});

test('only B and H carry print warnings; H is the most delicate', () => {
  for (const bow of BOWS) {
    if (bow.letter === 'B') assert.deepEqual(bow.notes, ['Print with a 5 mm brim.']);
    else if (bow.letter === 'H') assert.deepEqual(bow.notes, ['Print with a 5 mm brim.', 'The most delicate bow to print.']);
    else assert.deepEqual(bow.notes, [], bow.label);
  }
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
    assert.ok(Object.isFrozen(bow) && Object.isFrozen(bow.files) && Object.isFrozen(bow.notes), bow.label);
    for (const f of bow.files) assert.ok(Object.isFrozen(f));
  }
});
