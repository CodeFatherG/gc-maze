// What the full download holds: the drawer and sheet for the seed used, the box parts with the chosen base, the chosen bow and the print notes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { giftBoxContents, partFiles } from '../../src/domain/maker-session/gift-box.ts';
import { baseById, bowByLetter, type Base, type Bow } from '../../src/domain/print-kit/print-kit.ts';

const bow = (letter: string): Bow => {
  const found = bowByLetter(letter);
  assert.ok(found);
  return found;
};
const base = (id: string): Base => {
  const found = baseById(id);
  assert.ok(found);
  return found;
};
const boxWith = (baseFile: string) => ['1_Box_top_glue_on.stl', baseFile, '4_Ribbon_top_cross.stl', '5_Ribbon_side_x3.stl', '6_Ribbon_front_short.stl'];

test('the parts are the five box parts with only the chosen base, then every file of the chosen bow and no other', () => {
  assert.deepEqual(partFiles(bow('A'), base('hidden')), [...boxWith('2_Box_base.stl'), '7_Bow_A_rosette.stl']);
  assert.deepEqual(partFiles(bow('A'), base('window')), [...boxWith('2_Box_base_cutout_peek.stl'), '7_Bow_A_rosette.stl']);
  assert.deepEqual(partFiles(bow('J'), base('open')), [...boxWith('2_Box_base_cutout_open.stl'), '7_Bow_J_holly_leaves_green.stl', '7_Bow_J_holly_berries_red.stl']);
});

test('the contents name the seed, the label style, every box part, which base, the bow and the print notes', () => {
  assert.deepEqual(giftBoxContents(70, 'binary', bow('I'), base('window')), [
    { name: 'Card drawer', detail: 'seed 70, binary dots' },
    { name: 'Solution sheet', detail: 'seed 70' },
    { name: 'Box parts', detail: 'box top, box base (small window), ribbon cross, side ribbon (print 3 copies), short front ribbon' },
    { name: 'Bow', detail: 'I snowflake (best in white)' },
    { name: 'Print notes', detail: 'Print_notes.txt' },
  ]);
  assert.equal(giftBoxContents(11893, 'hex', bow('A'), base('hidden'))[0].detail, 'seed 11893, hex');
  assert.equal(giftBoxContents(11893, 'decimal', bow('A'), base('hidden'))[0].detail, 'seed 11893, decimal');
  for (const [id, named] of [['hidden', 'box base (hidden floor)'], ['open', 'box base (open floor)']]) {
    assert.ok(giftBoxContents(70, 'binary', bow('A'), base(id))[2].detail.includes(named), named);
  }
});
