// The print colours: sixteen with a name, any other by its code, and the ribbon colour that goes with a favourite colour.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { complementOf, NAMED_COLOURS, ownColour } from '../../src/domain/print-kit/index.ts';
import { named } from '../support/print-colours.ts';

test('sixteen colours have a name, each with a code of its own', () => {
  assert.deepEqual(NAMED_COLOURS.map(({ name }) => name), [
    'red', 'orange', 'yellow', 'gold', 'green', 'teal', 'sky blue', 'blue', 'purple', 'lilac', 'pink', 'blush pink',
    'kraft brown', 'white', 'silver', 'black',
  ]);
  for (const { name, code } of NAMED_COLOURS) assert.match(code, /^#[0-9A-F]{6}$/, name);
  assert.equal(new Set(NAMED_COLOURS.map(({ code }) => code)).size, 16);
});

test("a colour of the Maker's own is called by its code", () => {
  assert.deepEqual(ownColour('#3a7bd5'), { name: 'your own colour (#3A7BD5)', code: '#3A7BD5' });
});

test('the ribbon that goes with a favourite colour is its opposite, by name', () => {
  for (const [favourite, ribbon] of Object.entries({
    red: 'teal', orange: 'sky blue', yellow: 'blue', gold: 'blue', green: 'pink', teal: 'red', 'sky blue': 'orange', blue: 'gold',
    purple: 'yellow', lilac: 'green', pink: 'teal', 'blush pink': 'teal', 'kraft brown': 'sky blue',
    // These have no opposite, and gold goes with all of them.
    white: 'gold', silver: 'gold', black: 'gold',
  })) assert.equal(complementOf(named(favourite)).name, ribbon, favourite);
  for (const [code, ribbon] of [['#3A7BD5', 'gold'], ['#000000', 'gold'], ['#FFFFFF', 'gold'], ['#808080', 'gold']]) {
    assert.equal(complementOf(ownColour(code)).name, ribbon, code);
  }
});

test("a favourite colour never comes out as Christmas's green and red", () => {
  for (const favourite of NAMED_COLOURS) {
    const both = [favourite.name, complementOf(favourite).name].sort();
    assert.notDeepEqual(both, ['green', 'red']);
  }
});
