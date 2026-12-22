// What the full download holds: the drawer and sheet for the seed used, the box parts, the chosen bow and the print notes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { giftBoxContents, partFiles } from '../../src/domain/maker-session/gift-box.ts';
import { bowByLetter, type Bow } from '../../src/domain/print-kit/print-kit.ts';

const bow = (letter: string): Bow => {
  const found = bowByLetter(letter);
  assert.ok(found);
  return found;
};
const BOX = ['1_Box_top_glue_on.stl', '2_Box_base.stl', '4_Ribbon_top_cross.stl', '5_Ribbon_side_x3.stl', '6_Ribbon_front_short.stl'];

test('the parts are the five box parts, then every file of the chosen bow and no other', () => {
  assert.deepEqual(partFiles(bow('A')), [...BOX, '7_Bow_A_rosette.stl']);
  assert.deepEqual(partFiles(bow('J')), [...BOX, '7_Bow_J_holly_leaves_green.stl', '7_Bow_J_holly_berries_red.stl']);
});

test('the contents name the seed, the label style, every box part, the bow and the print notes', () => {
  assert.deepEqual(giftBoxContents(70, 'binary', bow('I')), [
    { name: 'Card drawer', detail: 'seed 70, binary dots' },
    { name: 'Solution sheet', detail: 'seed 70' },
    { name: 'Box parts', detail: 'box top, box base, ribbon cross, side ribbon (print 3 copies), short front ribbon' },
    { name: 'Bow', detail: 'I snowflake (best in white)' },
    { name: 'Print notes', detail: 'Print_notes.txt' },
  ]);
  assert.equal(giftBoxContents(11893, 'hex', bow('A'))[0].detail, 'seed 11893, hex');
  assert.equal(giftBoxContents(11893, 'decimal', bow('A'))[0].detail, 'seed 11893, decimal');
});
