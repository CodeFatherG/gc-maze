// The print colours: some with a name, any other called by its code, and the ribbon colour that goes with a favourite colour.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coloursInBrief, complementOf, named, ownColour, type ColourName } from '../../src/domain/print-kit/index.ts';

test("a colour of the Maker's own is called by its code", () => {
  assert.deepEqual(ownColour('#3a7bd5'), { name: 'your own colour (#3A7BD5)', code: '#3A7BD5' });
});

test('both colours in a few words, by name or, for a colour of the Maker\'s own, by its code', () => {
  assert.equal(coloursInBrief({ box: named('green'), ribbon: named('red') }), 'Green and red');
  assert.equal(coloursInBrief({ box: named('sky blue'), ribbon: ownColour('#d5a43a') }), 'Sky blue and #D5A43A');
  assert.equal(coloursInBrief({ box: ownColour('#3a7bd5'), ribbon: named('gold') }), '#3A7BD5 and gold');
});

test('the ribbon that goes with a favourite colour is its opposite, by name', () => {
  for (const [favourite, ribbon] of Object.entries({
    red: 'teal', orange: 'sky blue', yellow: 'blue', gold: 'blue', green: 'pink', teal: 'red', 'sky blue': 'orange', blue: 'gold',
    purple: 'yellow', lilac: 'green', pink: 'teal', 'blush pink': 'teal', 'kraft brown': 'sky blue',
    // These have no opposite, and gold goes with all of them.
    white: 'gold', silver: 'gold',
  })) assert.equal(complementOf(named(favourite as ColourName)).name, ribbon, favourite);
  for (const [code, ribbon] of [['#3A7BD5', 'gold'], ['#000000', 'gold'], ['#2A2A2D', 'gold'], ['#FFFFFF', 'gold'], ['#808080', 'gold']]) {
    assert.equal(complementOf(ownColour(code)).name, ribbon, code);
  }
});

test("a favourite colour never comes out as Christmas's green and red", () => {
  for (const green of ['#1F6A46', '#008000', '#00FF00', '#2E8B57', '#556B2F', '#90EE90']) {
    assert.notEqual(complementOf(ownColour(green)).name, 'red', green);
  }
  for (const red of ['#B8322A', '#FF0000', '#8B0000', '#DC143C', '#FF6347']) {
    assert.notEqual(complementOf(ownColour(red)).name, 'green', red);
  }
});
