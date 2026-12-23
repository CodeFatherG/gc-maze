// What the Maker's number of moves means.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fits } from '../../src/domain/maze-design/difficulty.ts';

test('close to means within 2 moves', () => {
  for (const moves of [28, 30, 32]) assert.equal(fits(moves, { moves: 30, meaning: 'close' }), true, String(moves));
  for (const moves of [27, 33]) assert.equal(fits(moves, { moves: 30, meaning: 'close' }), false, String(moves));
});

test('at least means that many moves or more', () => {
  for (const moves of [30, 48]) assert.equal(fits(moves, { moves: 30, meaning: 'at-least' }), true, String(moves));
  assert.equal(fits(29, { moves: 30, meaning: 'at-least' }), false);
});
