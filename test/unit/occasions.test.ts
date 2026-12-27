// The Maker says what the occasion is and gets two colours that suit it, then changes either one if they like.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  chooseColour, chooseFavourite, chooseOccasion, FIRST_CHOICE, named, OCCASIONS, ownColour, type ColourChoice,
} from '../../src/domain/print-kit/index.ts';
import { pair } from '../support/print-colours.ts';

const coloursIn = ({ colours: { box, ribbon } }: ColourChoice) => [box.name, ribbon.name];

test('it is Christmas, green and red, until the Maker says otherwise', () => {
  assert.equal(FIRST_CHOICE.occasion, 'christmas');
  assert.deepEqual(FIRST_CHOICE.colours, pair('green', 'red'));
});

test('each occasion sets both colours', () => {
  const given = OCCASIONS.map(({ id, name }) => {
    const choice = chooseOccasion(FIRST_CHOICE, id);
    assert.equal(choice.occasion, id);
    return [name, ...coloursIn(choice)];
  });
  assert.deepEqual(given, [
    ['Christmas', 'green', 'red'],
    ['Birthday', 'blue', 'gold'],
    ['Wedding', 'white', 'silver'],
    ['New baby', 'sky blue', 'white'],
    ["Valentine's Day", 'red', 'blush pink'],
    ['Easter', 'lilac', 'yellow'],
    ['Lunar New Year', 'red', 'gold'],
    ['Thank you', 'kraft brown', 'teal'],
  ]);
});

test('changing one colour leaves the other and the occasion alone, until another occasion sets both again', () => {
  const easter = chooseOccasion(FIRST_CHOICE, 'easter');
  const changed = chooseColour(easter, 'ribbon', named('white'));
  assert.equal(changed.occasion, 'easter');
  assert.deepEqual(coloursIn(changed), ['lilac', 'white']);
  const both = chooseColour(changed, 'box', ownColour('#3A7BD5'));
  assert.deepEqual(coloursIn(both), ['your own colour (#3A7BD5)', 'white']);
  assert.deepEqual(coloursIn(chooseOccasion(both, 'wedding')), ['white', 'silver']);
});

test('a favourite colour sets both colours for a birthday, and is still there when the Maker comes back to it', () => {
  const birthday = chooseOccasion(FIRST_CHOICE, 'birthday');
  const pink = chooseFavourite(chooseColour(birthday, 'ribbon', named('white')), named('pink'));
  assert.equal(pink.occasion, 'birthday');
  assert.deepEqual(coloursIn(pink), ['pink', 'teal']);
  assert.deepEqual(coloursIn(chooseOccasion(chooseOccasion(pink, 'easter'), 'birthday')), ['pink', 'teal']);
});
