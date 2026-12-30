// What the full download holds: the print project if a printer is picked, the drawer and sheet for the seed used, the box parts with the chosen base, a gift tag if there is one, the chosen bow, any extras, the print notes and the licence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { giftBoxContents, partFiles, type GiftBoxChoice } from '../../src/domain/maker-session/gift-box.ts';
import { baseById, bowById, boxParts, EXTRAS, findPrinters, partNote, TAGS, type Base, type BoxKind, type Bow } from '../../src/domain/print-kit/index.ts';
import { pair } from '../support/print-colours.ts';

const bow = (id: string): Bow => {
  const found = bowById(id);
  assert.ok(found);
  return found;
};
const base = (id: string, kind: BoxKind = 'sparse'): Base => {
  const found = baseById(id, kind);
  assert.ok(found);
  return found;
};
const [NO_TAG, UNDER_BOW, HANGING] = TAGS;
const colours = pair('green', 'red');
/** The list for seed 70 with binary dots, no tag, no extras and no printer, unless told otherwise. */
const contents = (choice: Pick<GiftBoxChoice, 'bow' | 'base'> & Partial<GiftBoxChoice>) =>
  giftBoxContents({ seed: 70, labelStyle: 'binary', tag: NO_TAG, extras: [], printer: null, colours, ...choice });
const partsOf = (items: ReturnType<typeof contents>, name: string) => {
  const parts = items.find((item) => item.name === name)?.parts;
  assert.ok(parts, name);
  return parts;
};
const boxWith = (baseFile: string) => ['1_Box_top.stl', baseFile, '4_Ribbon_print_upside_down.stl', '5_Twist_pin_print_lying_flat.stl', '5_Disc_print_flat.stl'];

test('the parts are the five box parts with only the chosen base, then every file of the chosen bow and no other', () => {
  assert.deepEqual(partFiles(bow('rosette'), base('hidden'), NO_TAG), [...boxWith('2_Box_base.stl'), '6_Bow_rosette.stl']);
  assert.deepEqual(partFiles(bow('rosette'), base('window'), NO_TAG), [...boxWith('2_Box_base_cutout_peek.stl'), '6_Bow_rosette.stl']);
  assert.deepEqual(partFiles(bow('holly'), base('open'), NO_TAG), [...boxWith('2_Box_base_cutout_open.stl'), '6_Bow_holly_leaves.stl', '6_Bow_holly_berry_cap.stl']);
  assert.deepEqual(partFiles(bow('rosette'), base('window', 'dense'), NO_TAG), [...boxWith('2_Box_base_cutout_peek_dense.stl'), '6_Bow_rosette.stl']);
});

test('the contents name the print project for a printer, the maze, its label style, every part, the print notes and the licence, and what each saves', () => {
  const list = contents({ bow: bow('snowflake'), base: base('window') });
  assert.deepEqual(list.map(({ name, detail, saves }) => [name, detail, saves]), [
    ['Card drawer', 'sparse maze, seed 70, binary dots', 'drawer'],
    ['Solution sheet', 'sparse maze, seed 70', 'sheet'],
    ['Box parts', undefined, undefined],
    ['Bow', 'snowflake (best in white)', undefined],
    ['Print notes', 'Print_notes.txt', 'notes'],
    ['Licence', 'LICENSE.txt', 'licence'],
  ]);
  assert.deepEqual(partsOf(list, 'Box parts'), boxParts(base('window'), NO_TAG).map((part) => (
    { name: part.name, file: part.file, colour: part.colour === 'ribbon' ? colours.ribbon : colours.box, note: partNote(part, colours) })));
  assert.deepEqual(partsOf(list, 'Bow').map(({ name, file, colour, note }) => [name, file, colour.name, note]), [['Snowflake bow', '6_Bow_snowflake.stl', 'white', 'White.']]);

  const dense = contents({ bow: bow('snowflake'), base: base('window', 'dense') });
  assert.deepEqual(dense.slice(0, 2).map(({ detail }) => detail), ['dense maze, seed 70, binary dots', 'dense maze, seed 70']);
  assert.equal(partsOf(dense, 'Box parts')[1].file, '2_Box_base_cutout_peek_dense.stl');

  const [mini] = findPrinters('A1 mini');
  const [prusa] = findPrinters('MK4S');
  const holly = { bow: bow('holly'), base: base('open') };
  assert.deepEqual(contents({ ...holly, printer: mini }), [
    { name: 'Print project (3MF)', detail: 'Bambu Lab A1 mini, for Bambu Studio', saves: 'project' }, ...contents(holly),
  ]);
  assert.equal(contents({ ...holly, printer: prusa })[0].detail, 'Prusa MK4S, for OrcaSlicer');
  const rosette = { bow: bow('rosette'), base: base('hidden'), seed: 11893 };
  assert.equal(contents({ ...rosette, labelStyle: 'hex' })[0].detail, 'sparse maze, seed 11893, hex');
  assert.equal(contents({ ...rosette, labelStyle: 'decimal' })[0].detail, 'sparse maze, seed 11893, decimal');
  for (const [id, named] of [['hidden', 'Hidden floor'], ['open', 'Open floor']]) {
    assert.ok(partsOf(contents({ bow: bow('rosette'), base: base(id) }), 'Box parts')[1].note.includes(named), named);
  }
});

test('the parts listed are the files in the download, in the colours picked', () => {
  const chosen = { bow: bow('holly'), base: base('open'), tag: HANGING, extras: EXTRAS, colours: pair('blue', 'gold') };
  const parts = contents(chosen).flatMap((item) => item.parts ?? []);
  assert.deepEqual(parts.map(({ file }) => file), partFiles(chosen.bow, chosen.base, chosen.tag, chosen.extras));
  const colourOf = Object.fromEntries(parts.map(({ name, colour }) => [name, colour.name]));
  assert.deepEqual(colourOf, {
    'Box top': 'blue', 'Box base': 'blue', Ribbon: 'gold', 'Twist pin': 'blue', 'Tag strap': 'gold', 'Hanging tag': 'white',
    'Holly leaves': 'green', 'Holly berry cap': 'red', 'Cash cover': 'blue',
  });
});

test('a gift tag takes the place of the disc in the files and in the list, and nothing else changes', () => {
  for (const [tag, itsFiles, inWords] of [
    [UNDER_BOW, ['5_Gift_tag_print_face_down.stl'], ['Gift tag']],
    [HANGING, ['5_Tag_strap_print_lugs_up.stl', '5_Hanging_tag_print_face_down.stl'], ['Tag strap', 'Hanging tag']],
  ] as const) {
    for (const [id, on] of [['rosette', base('hidden')], ['holly', base('open', 'dense')]] as const) {
      const without = partFiles(bow(id), on, NO_TAG);
      assert.ok(without.includes('5_Disc_print_flat.stl'));
      assert.deepEqual(partFiles(bow(id), on, tag), without.flatMap((file) => (file === '5_Disc_print_flat.stl' ? itsFiles : [file])));
      const [plain, tagged] = [contents({ bow: bow(id), base: on }), contents({ bow: bow(id), base: on, tag })];
      assert.deepEqual(partsOf(tagged, 'Box parts').map(({ name }) => name), ['Box top', 'Box base', 'Ribbon', 'Twist pin', ...inWords]);
      const others = (list: typeof plain) => list.filter(({ name }) => name !== 'Box parts');
      assert.deepEqual(others(tagged), others(plain));
      assert.deepEqual(partsOf(tagged, 'Box parts').slice(0, 4), partsOf(plain, 'Box parts').slice(0, 4));
    }
  }
});

test('an extra is added after the bow in the files and in the list, and nothing else changes', () => {
  const [mini] = findPrinters('A1 mini');
  for (const [id, on] of [['rosette', base('hidden')], ['holly', base('open', 'dense')]] as const) {
    assert.deepEqual(partFiles(bow(id), on, NO_TAG, EXTRAS), [...partFiles(bow(id), on, NO_TAG), '3_Cash_cover_print_flat.stl']);
    for (const printer of [null, mini]) {
      const without = contents({ bow: bow(id), base: on, printer });
      const at = without.findIndex(({ name }) => name === 'Bow') + 1;
      const cover = { name: 'Cash cover', file: '3_Cash_cover_print_flat.stl', colour: colours.box, note: partNote(EXTRAS[0].part, colours) };
      assert.deepEqual(contents({ bow: bow(id), base: on, printer, extras: EXTRAS }),
        [...without.slice(0, at), { name: 'Extras', parts: [cover] }, ...without.slice(at)]);
    }
  }
});
