// What the full download holds: the print project if a printer is picked, the drawer and sheet for the seed used, the box parts with the chosen base, the chosen bow, the print notes and the licence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { giftBoxContents, partFiles } from '../../src/domain/maker-session/gift-box.ts';
import { baseById, bowById, findPrinters, type Base, type BoxKind, type Bow } from '../../src/domain/print-kit/index.ts';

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
const boxWith = (baseFile: string) => ['1_Box_top.stl', baseFile, '4_Ribbon_print_upside_down.stl', '5_Twist_pin_print_lying_flat.stl', '5_Disc_print_flat.stl'];

test('the parts are the five box parts with only the chosen base, then every file of the chosen bow and no other', () => {
  assert.deepEqual(partFiles(bow('rosette'), base('hidden')), [...boxWith('2_Box_base.stl'), '6_Bow_rosette.stl']);
  assert.deepEqual(partFiles(bow('rosette'), base('window')), [...boxWith('2_Box_base_cutout_peek.stl'), '6_Bow_rosette.stl']);
  assert.deepEqual(partFiles(bow('holly'), base('open')), [...boxWith('2_Box_base_cutout_open.stl'), '6_Bow_holly_leaves.stl', '6_Bow_holly_berry_cap.stl']);
  assert.deepEqual(partFiles(bow('rosette'), base('window', 'dense')), [...boxWith('2_Box_base_cutout_peek_dense.stl'), '6_Bow_rosette.stl']);
});

test('the contents name the print project for a printer, the kind of maze, the seed, the label style, every box part, which base, the bow, the print notes and the licence', () => {
  assert.deepEqual(giftBoxContents(70, 'binary', bow('snowflake'), base('window')), [
    { name: 'Card drawer', detail: 'sparse maze, seed 70, binary dots' },
    { name: 'Solution sheet', detail: 'sparse maze, seed 70' },
    { name: 'Box parts', detail: 'box top, sparse box base (small window), ribbon, twist pin, disc' },
    { name: 'Bow', detail: 'snowflake (best in white)' },
    { name: 'Print notes', detail: 'Print_notes.txt' },
    { name: 'Licence', detail: 'LICENSE.txt' },
  ]);
  assert.deepEqual(giftBoxContents(70, 'binary', bow('snowflake'), base('window', 'dense')).slice(0, 3).map(({ detail }) => detail), [
    'dense maze, seed 70, binary dots', 'dense maze, seed 70', 'box top, dense box base (small window), ribbon, twist pin, disc',
  ]);
  const [mini] = findPrinters('A1 mini');
  const [prusa] = findPrinters('MK4S');
  const without = giftBoxContents(70, 'binary', bow('holly'), base('open'));
  assert.deepEqual(giftBoxContents(70, 'binary', bow('holly'), base('open'), mini), [
    { name: 'Print project (3MF)', detail: 'Bambu Lab A1 mini, for Bambu Studio' }, ...without,
  ]);
  assert.deepEqual(giftBoxContents(70, 'binary', bow('holly'), base('open'), prusa)[0], { name: 'Print project (3MF)', detail: 'Prusa MK4S, for OrcaSlicer' });
  assert.equal(giftBoxContents(11893, 'hex', bow('rosette'), base('hidden'))[0].detail, 'sparse maze, seed 11893, hex');
  assert.equal(giftBoxContents(11893, 'decimal', bow('rosette'), base('hidden'))[0].detail, 'sparse maze, seed 11893, decimal');
  for (const [id, named] of [['hidden', 'box base (hidden floor)'], ['open', 'box base (open floor)']]) {
    assert.ok(giftBoxContents(70, 'binary', bow('rosette'), base(id))[2].detail.includes(named), named);
  }
});
