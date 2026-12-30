import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BOWS, DEFAULT_BASE, DEFAULT_BOW, DEFAULT_TAG, EXTRAS, PARTS_DIR, TAGS, baseById, basesFor, bowById, bowColour, boxParts, colourOf, named, ownColour, tagById,
} from '../../src/domain/print-kit/index.ts';
import { pair } from '../support/print-colours.ts';
import { SUPPLIED } from '../support/supplied-parts.ts';

const [SPARSE, DENSE] = [basesFor('sparse'), basesFor('dense')];
const ALL_BASES = [...SPARSE, ...DENSE];
const [NO_TAG, UNDER_BOW, HANGING] = TAGS;

test('ten bows, in order, with their picker labels', () => {
  assert.deepEqual(BOWS.map((b) => b.id), [
    'rosette', 'classic', 'pompom', 'flat', 'curling-ribbon', 'star', 'big-floppy', 'twisted-loops', 'snowflake', 'holly',
  ]);
  assert.deepEqual(BOWS.map((b) => b.label), [
    'Rosette', 'Classic', 'Pom-pom', 'Flat', 'Curling ribbon', 'Star', 'Big floppy',
    'Twisted loops', 'Snowflake (best in white)', 'Holly',
  ]);
});

test('three bases, from the hardest to solve to the easiest, each saying how much of the maze it shows', () => {
  assert.deepEqual(SPARSE.map((b) => [b.id, b.name, b.shows, b.part.file]), [
    ['hidden', 'Hidden floor', 'Shows none of the maze.', '2_Box_base.stl'],
    ['window', 'Small window', 'Shows the pin and about a quarter of the maze.', '2_Box_base_cutout_peek.stl'],
    ['open', 'Open floor', 'Shows the whole maze.', '2_Box_base_cutout_open.stl'],
  ]);
  assert.deepEqual(DENSE.map((b) => [b.id, b.name, b.shows]), SPARSE.map((b) => [b.id, b.name, b.shows]), 'the same choice for a dense maze');
  assert.deepEqual(DENSE.map((b) => b.part.file), [
    '2_Box_base_dense.stl', '2_Box_base_cutout_peek_dense.stl', '2_Box_base_cutout_open_dense.stl',
  ]);
  for (const base of ALL_BASES) {
    assert.ok(base.part.what.includes(base.name), `${base.name}: the parts list says which base it is`);
    assert.match(base.part.what, base.boxKind === 'dense' ? /dense/ : /sparse/, `${base.name}: and which drawers it is for`);
  }
  for (const base of SPARSE) assert.equal(base.picture, `${PARTS_DIR}thumbs/base-${base.id}.png`);
  assert.equal(new Set(ALL_BASES.map((b) => b.picture)).size, 6, 'each has a picture of its own');
  assert.deepEqual([SPARSE, DENSE].map((bases) => bases.map((b) => b.boxKind)), [Array(3).fill('sparse'), Array(3).fill('dense')]);
});

test('baseById finds a base or gives undefined; the floor is hidden until the Maker picks another', () => {
  assert.equal(baseById('open')?.name, 'Open floor');
  assert.equal(baseById('open', 'dense')?.part.file, '2_Box_base_cutout_open_dense.stl');
  assert.equal(baseById('open')?.boxKind, 'sparse');
  assert.equal(baseById('glass'), undefined);
  assert.equal(baseById(DEFAULT_BASE)?.name, 'Hidden floor');
});

test('a box has five parts, with only the chosen base, each with how it lies on the bed', () => {
  for (const base of ALL_BASES) {
    const parts = boxParts(base, NO_TAG);
    assert.deepEqual(parts.map((p) => [p.name, p.file]), [
      ['Box top', '1_Box_top.stl'],
      ['Box base', base.part.file],
      ['Ribbon', '4_Ribbon_print_upside_down.stl'],
      ['Twist pin', '5_Twist_pin_print_lying_flat.stl'],
      ['Disc', '5_Disc_print_flat.stl'],
    ]);
    for (const [i, orientation] of [
      /prints with its open side on the bed/i, /prints upright, pegs up/i, /prints upside down/i, /prints lying on a flat side/i, /prints flat/i,
    ].entries()) assert.match(parts[i].what, orientation);
  }
});

test('there is no gift tag until the Maker picks one of two, which then takes the place of the disc', () => {
  assert.deepEqual(TAGS.map((t) => [t.id, t.name, t.detail]), [
    ['none', 'No tag', 'A plain disc goes under the bow instead.'],
    ['under-bow', 'Tag under the bow', 'White, with a name engraved or left blank to write on.'],
    ['hanging', 'Hanging tag', 'White, with a name engraved or left blank to write on. It hangs down the right side of the box from a strap in the ribbon colour.'],
  ]);
  assert.equal(tagById(DEFAULT_TAG), NO_TAG);
  assert.equal(tagById('under-bow'), UNDER_BOW);
  assert.equal(tagById('hanging'), HANGING);
  assert.equal(tagById('sideways'), undefined);
  for (const base of ALL_BASES) {
    for (const [tag, parts] of [
      [UNDER_BOW, [['Gift tag', '5_Gift_tag_print_face_down.stl']]],
      [HANGING, [['Tag strap', '5_Tag_strap_print_lugs_up.stl'], ['Hanging tag', '5_Hanging_tag_print_face_down.stl']]],
    ] as const) {
      const [without, tagged] = [boxParts(base, NO_TAG), boxParts(base, tag)];
      assert.deepEqual(tagged.slice(0, 4), without.slice(0, 4), 'every other part stays');
      assert.deepEqual(tagged.slice(4).map((p) => [p.name, p.file]), parts);
    }
  }
  assert.match(UNDER_BOW.parts[0].what, /prints face down/i);
  assert.match(HANGING.parts[0].what, /prints flat, lugs up/i);
  assert.match(HANGING.parts[1].what, /prints face down/i);
});

test('a gift tag is white, whatever colours the present has, and hangs from a strap in the ribbon colour', () => {
  for (const colours of PAIRS) {
    assert.deepEqual(UNDER_BOW.parts.map((p) => colourOf(p.colour, colours).name), ['white']);
    assert.deepEqual(HANGING.parts.map((p) => colourOf(p.colour, colours).name), [colours.ribbon.name, 'white']);
  }
});

test('the cash cover is an extra in the box colour that says what it is for and how it prints', () => {
  assert.deepEqual(EXTRAS.map(({ id, part }) => [id, part.name, part.file]), [['cash-cover', 'Cash cover', '3_Cash_cover_print_flat.stl']]);
  const [{ part }] = EXTRAS;
  assert.match(part.what, /holds one folded banknote in the drawer/i);
  assert.match(part.what, /prints flat, logo up/i);
  assert.deepEqual(part.ears, [], 'it is too thin and flat to need brim ears');
  for (const colours of PAIRS) assert.equal(colourOf(part.colour, colours), colours.box);
});

test('every supplied part that is not a bow is offered with one of the bases, with or without a tag, or as an extra', () => {
  const offered = new Set([
    ...ALL_BASES.flatMap((base) => TAGS.flatMap((tag) => boxParts(base, tag).map((p) => p.file))), ...EXTRAS.map(({ part }) => part.file),
  ]);
  assert.deepEqual([...offered].sort(), Object.keys(SUPPLIED).filter((f) => !f.startsWith('6_Bow_')).sort());
});

test('every bow file is a supplied part, and every supplied bow is offered once', () => {
  const files = BOWS.flatMap((b) => b.files.map((f) => f.file));
  assert.deepEqual([...files].sort(), Object.keys(SUPPLIED).filter((f) => f.startsWith('6_Bow_')).sort());
});

/** Christmas's colours, and a pair without green or red. */
const PAIRS = [pair('green', 'red'), { box: named('orange'), ribbon: ownColour('#3A7BD5') }];

test('holly is always green leaves and a red berry cap; every other bow is one file', () => {
  for (const bow of BOWS) {
    if (bow.id === 'holly') {
      assert.deepEqual(bow.files.map((f) => [f.file, f.colour]), [
        ['6_Bow_holly_leaves.stl', 'green'],
        ['6_Bow_holly_berry_cap.stl', 'red'],
      ]);
      for (const colours of PAIRS) {
        assert.equal(bowColour(bow, colours), 'green leaves and a red berry cap');
        assert.deepEqual(bow.files.map((f) => colourOf(f.colour, colours).name), ['green', 'red']);
      }
    } else {
      assert.equal(bow.files.length, 1, bow.label);
    }
  }
});

test('colours: every one-file bow takes the ribbon colour, except the snowflake, which is always white', () => {
  for (const colours of PAIRS) {
    for (const bow of BOWS.slice(0, 8)) {
      assert.equal(bowColour(bow, colours), colours.ribbon.name, bow.label);
      assert.deepEqual(bow.files.map((f) => colourOf(f.colour, colours)), [colours.ribbon], bow.label);
    }
    const snowflake = bowById('snowflake')!;
    assert.equal(bowColour(snowflake, colours), 'white');
    assert.deepEqual(snowflake.files.map((f) => colourOf(f.colour, colours).name), ['white']);
  }
});

test('thumbnails are the rendered bow pictures', () => {
  for (const bow of BOWS) assert.equal(bow.thumbnail, `${PARTS_DIR}thumbs/bow-${bow.id}.png`);
});

test('bowById finds a bow or gives undefined; the default is a real bow', () => {
  assert.equal(bowById('twisted-loops')?.label, 'Twisted loops');
  assert.equal(bowById('A'), undefined);
  assert.equal(bowById(DEFAULT_BOW)?.label, 'Rosette');
});

test('the catalogue cannot be changed by the page', () => {
  assert.ok(Object.isFrozen(BOWS));
  assert.ok(Object.isFrozen(SPARSE) && Object.isFrozen(DENSE));
  assert.ok(ALL_BASES.every((b) => Object.isFrozen(b)));
  assert.ok(Object.isFrozen(TAGS) && TAGS.every((t) => Object.isFrozen(t) && Object.isFrozen(t.parts)));
  for (const tag of TAGS) assert.ok(boxParts(SPARSE[0], tag).every((p) => Object.isFrozen(p)));
  for (const bow of BOWS) {
    assert.ok(Object.isFrozen(bow) && Object.isFrozen(bow.files), bow.label);
    for (const f of bow.files) assert.ok(Object.isFrozen(f));
  }
});
