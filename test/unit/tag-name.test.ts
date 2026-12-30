// A name goes on the gift tag as large as it fits, so it is easy to read, but never so small that it wouldn't print, and never
// with a letter missing: a name that can't be engraved in full is refused with the reason.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layOutName, tidyName, type EngravableTag, type NameLayout } from '../../src/domain/print-kit/index.ts';
import { ENGRAVABLE, PANELS } from '../support/tag-face.ts';

/** mm. Lower capitals come out of a 0.4 mm nozzle with their accents closed. */
const SMALLEST = 2.8;
const GOLDEN = (1 + Math.sqrt(5)) / 2;
/** The largest capitals on a tag: the height of its panel, divided twice by the golden ratio. */
const largest = (tag: EngravableTag) => (PANELS[tag].max[1] - PANELS[tag].min[1]) / GOLDEN ** 2;
/** From the foot of one line to the foot of the next, in capitals. That distance has the same limit as the capitals of a single line. */
const LINES_APART = 1.45;

function fits(text: string, tag: EngravableTag): NameLayout {
  const laidOut = layOutName(tidyName(text), tag);
  assert.ok(laidOut.ok, `"${text}" fits the ${tag} tag`);
  return laidOut;
}
const near = (a: number, b: number, why: string) => assert.ok(Math.abs(a - b) < 0.06, `${why}: ${a.toFixed(2)}, not ${b.toFixed(2)} mm`);

for (const tag of ENGRAVABLE) {
  test(`a short name is as large as the golden ratio allows, on one line or two (${tag})`, () => {
    for (const name of ['Mum', 'Zoë', 'Jo']) near(fits(name, tag).capitals, largest(tag), name);
    near(fits('Mum\nDad', tag).capitals, largest(tag) / LINES_APART, 'two lines');
  });

  test(`a longer name gets smaller letters, and is refused before they are too small to print (${tag})`, () => {
    let last = Infinity;
    for (let letters = 1; ; letters++) {
      const laidOut = layOutName('n'.repeat(letters), tag);
      if (!laidOut.ok) {
        assert.equal(laidOut.why, 'too-long');
        break;
      }
      assert.ok(laidOut.capitals >= SMALLEST - 1e-6 && laidOut.capitals <= last + 1e-6, `${letters} letters: ${laidOut.capitals} mm`);
      last = laidOut.capitals;
      assert.ok(letters < 40, 'it is refused in the end');
    }
    assert.ok(last < 3.3, `not refused while there is room: the last that fits is ${last.toFixed(2)} mm`);
  });
}

test('a name too long for the hanging tag is refused with whether it fits under the bow', () => {
  fits('Charlotte', 'under-bow');
  assert.deepEqual(layOutName('Charlotte', 'hanging'), { ok: false, why: 'too-long', fitsUnderBow: true });
  for (const tag of ENGRAVABLE) {
    assert.deepEqual(layOutName('Christopher', tag), { ok: false, why: 'too-long', fitsUnderBow: false });
    assert.deepEqual(layOutName('n'.repeat(5000), tag), { ok: false, why: 'too-long', fitsUnderBow: false });
  }
});

test("the Maker's own line break is kept, even where one line would be larger", () => {
  for (const tag of ENGRAVABLE) {
    assert.deepEqual(fits('Jo\nLi', tag).lines, ['Jo', 'Li']);
    assert.deepEqual(fits('Mum &\nDad', tag).lines, ['Mum &', 'Dad']);
    assert.deepEqual(fits('Mum\n& Dad', tag).lines, ['Mum', '& Dad']);
  }
});

test('without a break, a name is split at a space only where that makes it larger, and a word never is', () => {
  for (const tag of ENGRAVABLE) {
    assert.deepEqual(fits('Jo Li', tag).lines, ['Jo Li'], 'it is larger on one line');
    const split = fits('Mum & Dad', tag);
    assert.equal(split.lines.length, 2);
    assert.equal(split.lines.join(' '), 'Mum & Dad');
    const byHand = ['Mum\n& Dad', 'Mum &\nDad'].map((name) => fits(name, tag).capitals);
    near(split.capitals, Math.max(...byHand), 'the better of the two places to split it');
    assert.deepEqual(fits('Isabella', tag).lines, ['Isabella']);
  }
});

test('three lines are refused, and lines and spaces with nothing in them are left out', () => {
  for (const tag of ENGRAVABLE) assert.deepEqual(layOutName('To\nMum\nJo', tag), { ok: false, why: 'lines' });
  assert.equal(tidyName('  Mum \n\n\t&\u00a0  Dad \n '), 'Mum\n& Dad');
  assert.equal(tidyName(' \n\t \n'), '');
});

test('every letter of the languages the tag is for is engraved, however it was typed', () => {
  const letters = 'ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõöøùúûüýþÿ' + // Western Europe
    'ĀāĂăĄąĆćČčĎďĐđĒēĖėĘęĚěĞğĢģĪīĮįİıĶķĹĺĻļĽľŁłŃńŅņŇňŌōŐőŒœŔŕŘřŚśŞşŠšŤťŪūŮůŰűŲųŹźŻżŽžȘșȚț' + // and Central and Eastern
    'ẠạẢảẤấẦầẨẩẪẫẬậẮắẰằẲẳẴẵẶặẸẹẺẻẼẽẾếỀềỂểỄễỆệỈỉỊịỌọỎỏỐốỒồỔổỖỗỘộỚớỜờỞởỠỡỢợỤụỦủỨứỪừỬửỮữỰựỲỳỴỵỶỷỸỹƠơƯư' + // Vietnamese
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789' + "&'’‘.,-–!()+/\"";
  for (const letter of letters) {
    for (const typed of new Set([letter, letter.normalize('NFD')])) fits(typed, 'hanging');
  }
  for (const name of ['Nguyễn', 'Åse', 'Žofie']) {
    assert.deepEqual(fits(name.normalize('NFD'), 'under-bow'), fits(name, 'under-bow'), `${name}, typed in parts or whole`);
  }
});

test("any other character is refused and named once, as the Maker sees it", () => {
  const refused = (text: string) => {
    const laidOut = layOutName(tidyName(text), 'under-bow');
    assert.ok(!laidOut.ok && laidOut.why === 'characters', text);
    return laidOut.characters;
  };
  assert.deepEqual(refused('Zoë 🎀'), ['🎀']);
  assert.deepEqual(refused('王 Jo 王 Ω'), ['王', 'Ω']);
  assert.deepEqual(refused('👩‍👧 Jo'), ['👩‍👧'], 'an emoji made of several is one');
  assert.deepEqual(refused(`To\nMum\n${'🎀'.repeat(200)}`), ['🎀'], 'the characters are told before the lines and the length');
});
