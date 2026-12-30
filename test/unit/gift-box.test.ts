// What the full download holds: the print project if a printer is picked, the drawer and sheet for the seed used, the box parts with the chosen base, a gift tag if there is one, the chosen bow, any extras, the print notes and the licence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { giftBoxContents, partFiles } from '../../src/domain/maker-session/gift-box.ts';
import { baseById, bowById, EXTRAS, findPrinters, TAGS, type Base, type BoxKind, type Bow } from '../../src/domain/print-kit/index.ts';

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
const boxWith = (baseFile: string) => ['1_Box_top.stl', baseFile, '4_Ribbon_print_upside_down.stl', '5_Twist_pin_print_lying_flat.stl', '5_Disc_print_flat.stl'];

test('the parts are the five box parts with only the chosen base, then every file of the chosen bow and no other', () => {
  assert.deepEqual(partFiles(bow('rosette'), base('hidden'), NO_TAG), [...boxWith('2_Box_base.stl'), '6_Bow_rosette.stl']);
  assert.deepEqual(partFiles(bow('rosette'), base('window'), NO_TAG), [...boxWith('2_Box_base_cutout_peek.stl'), '6_Bow_rosette.stl']);
  assert.deepEqual(partFiles(bow('holly'), base('open'), NO_TAG), [...boxWith('2_Box_base_cutout_open.stl'), '6_Bow_holly_leaves.stl', '6_Bow_holly_berry_cap.stl']);
  assert.deepEqual(partFiles(bow('rosette'), base('window', 'dense'), NO_TAG), [...boxWith('2_Box_base_cutout_peek_dense.stl'), '6_Bow_rosette.stl']);
});

test('the contents name the print project for a printer, the kind of maze, the seed, the label style, every box part, which base, the bow, the print notes and the licence', () => {
  assert.deepEqual(giftBoxContents(70, 'binary', bow('snowflake'), base('window'), NO_TAG), [
    { name: 'Card drawer', detail: 'sparse maze, seed 70, binary dots' },
    { name: 'Solution sheet', detail: 'sparse maze, seed 70' },
    { name: 'Box parts', detail: 'box top, sparse box base (small window), ribbon, twist pin, disc' },
    { name: 'Bow', detail: 'snowflake (best in white)' },
    { name: 'Print notes', detail: 'Print_notes.txt' },
    { name: 'Licence', detail: 'LICENSE.txt' },
  ]);
  assert.deepEqual(giftBoxContents(70, 'binary', bow('snowflake'), base('window', 'dense'), NO_TAG).slice(0, 3).map(({ detail }) => detail), [
    'dense maze, seed 70, binary dots', 'dense maze, seed 70', 'box top, dense box base (small window), ribbon, twist pin, disc',
  ]);
  const [mini] = findPrinters('A1 mini');
  const [prusa] = findPrinters('MK4S');
  const without = giftBoxContents(70, 'binary', bow('holly'), base('open'), NO_TAG);
  assert.deepEqual(giftBoxContents(70, 'binary', bow('holly'), base('open'), NO_TAG, mini), [
    { name: 'Print project (3MF)', detail: 'Bambu Lab A1 mini, for Bambu Studio' }, ...without,
  ]);
  assert.deepEqual(giftBoxContents(70, 'binary', bow('holly'), base('open'), NO_TAG, prusa)[0], { name: 'Print project (3MF)', detail: 'Prusa MK4S, for OrcaSlicer' });
  assert.equal(giftBoxContents(11893, 'hex', bow('rosette'), base('hidden'), NO_TAG)[0].detail, 'sparse maze, seed 11893, hex');
  assert.equal(giftBoxContents(11893, 'decimal', bow('rosette'), base('hidden'), NO_TAG)[0].detail, 'sparse maze, seed 11893, decimal');
  for (const [id, named] of [['hidden', 'box base (hidden floor)'], ['open', 'box base (open floor)']]) {
    assert.ok(giftBoxContents(70, 'binary', bow('rosette'), base(id), NO_TAG)[2].detail.includes(named), named);
  }
});

test('a gift tag takes the place of the disc in the files and in the list, and nothing else changes', () => {
  for (const [tag, itsFiles, inWords] of [
    [UNDER_BOW, ['5_Gift_tag_print_face_down.stl'], 'gift tag'],
    [HANGING, ['5_Tag_strap_print_lugs_up.stl', '5_Hanging_tag_print_face_down.stl'], 'tag strap, hanging tag'],
  ] as const) {
    for (const [id, on] of [['rosette', base('hidden')], ['holly', base('open', 'dense')]] as const) {
      const without = partFiles(bow(id), on, NO_TAG);
      assert.ok(without.includes('5_Disc_print_flat.stl'));
      assert.deepEqual(partFiles(bow(id), on, tag), without.flatMap((file) => (file === '5_Disc_print_flat.stl' ? itsFiles : [file])));
      const list = giftBoxContents(70, 'binary', bow(id), on, tag);
      assert.ok(list[2].detail.endsWith(`, twist pin, ${inWords}`), list[2].detail);
      assert.deepEqual(list, giftBoxContents(70, 'binary', bow(id), on, NO_TAG)
        .map(({ name, detail }) => ({ name, detail: detail.replace(/, disc$/, `, ${inWords}`) })));
    }
  }
});

test('an extra is added after the bow in the files and in the list, and nothing else changes', () => {
  const [mini] = findPrinters('A1 mini');
  for (const [id, on] of [['rosette', base('hidden')], ['holly', base('open', 'dense')]] as const) {
    assert.deepEqual(partFiles(bow(id), on, NO_TAG, EXTRAS), [...partFiles(bow(id), on, NO_TAG), '3_Cash_cover_print_flat.stl']);
    for (const printer of [null, mini]) {
      const without = giftBoxContents(70, 'binary', bow(id), on, NO_TAG, printer);
      const at = without.findIndex(({ name }) => name === 'Bow') + 1;
      assert.deepEqual(giftBoxContents(70, 'binary', bow(id), on, NO_TAG, printer, EXTRAS),
        [...without.slice(0, at), { name: 'Extras', detail: 'cash cover' }, ...without.slice(at)]);
    }
  }
});
