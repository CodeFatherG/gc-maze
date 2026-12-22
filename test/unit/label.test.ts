import { test } from 'node:test';
import assert from 'node:assert/strict';
import { labelText } from '../../src/drawer/label.ts';

for (const [seed, text] of [
  [0, '0000 0000 0000 0000'],
  [1, '0000 0000 0000 0001'],
  [70, '0000 0000 0100 0110'],
  [11893, '0010 1110 0111 0101'],
  [65535, '1111 1111 1111 1111'],
] as const) {
  test(`seed ${seed} is engraved as ${text}`, () => assert.equal(labelText(seed), text));
}
