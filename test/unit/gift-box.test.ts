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
const BOX = ['1_Box_top.stl', '2_Box_base.stl', '4_Ribbon_print_upside_down.stl', '5_Twist_pin_print_lying_flat.stl'];

test('the parts are the four box parts, then every file of the chosen bow and no other', () => {
  assert.deepEqual(partFiles(bow('A')), [...BOX, '6_Bow_A_rosette.stl']);
  assert.deepEqual(partFiles(bow('J')), [...BOX, '6_Bow_J_holly_leaves.stl', '6_Bow_J_holly_berry_cap.stl']);
});

test('the contents name the seed, the label style, every box part, the bow and the print notes', () => {
  assert.deepEqual(giftBoxContents(70, 'binary', bow('I')), [
    { name: 'Card drawer', detail: 'seed 70, binary dots' },
    { name: 'Solution sheet', detail: 'seed 70' },
    { name: 'Box parts', detail: 'box top, box base, ribbon, twist pin' },
    { name: 'Bow', detail: 'I snowflake (best in white)' },
    { name: 'Print notes', detail: 'Print_notes.txt' },
  ]);
  assert.equal(giftBoxContents(11893, 'hex', bow('A'))[0].detail, 'seed 11893, hex');
  assert.equal(giftBoxContents(11893, 'decimal', bow('A'))[0].detail, 'seed 11893, decimal');
});
