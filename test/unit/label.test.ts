import { test } from 'node:test';
import assert from 'node:assert/strict';
import { labelText } from '../../src/domain/drawer-production/label.ts';

for (const [style, seed, text] of [
  ['binary', 0, '0000 0000 0000 0000'],
  ['binary', 1, '0000 0000 0000 0001'],
  ['binary', 70, '0000 0000 0100 0110'],
  ['binary', 11893, '0010 1110 0111 0101'],
  ['binary', 65535, '1111 1111 1111 1111'],
  ['hex', 0, '0000h'],
  ['hex', 70, '0046h'],
  ['hex', 11893, '2E75h'],
  // Lower case, so they can't be mistaken for 8 and 0.
  ['hex', 48059, 'bbbbh'],
  ['hex', 56797, 'ddddh'],
  ['hex', 65535, 'FFFFh'],
  ['decimal', 0, '0'],
  ['decimal', 70, '70'],
  ['decimal', 11893, '11893'],
  ['decimal', 65535, '65535'],
] as const) {
  test(`seed ${seed} in ${style} is engraved as ${text}`, () => assert.equal(labelText(seed, style), text));
}

test('the seed is engraved in binary when no style is given', () => {
  assert.equal(labelText(11893), '0010 1110 0111 0101');
});
