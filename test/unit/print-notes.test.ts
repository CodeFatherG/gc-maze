// The print notes as a plain text file: readable in any editor, with the parts to print for the chosen base and bow.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRINT_NOTES, printNotesText } from '../../src/domain/print-kit/print-notes.ts';
import { BASES, bowByLetter, type Bow } from '../../src/domain/print-kit/print-kit.ts';

const bow = (letter: string): Bow => {
  const found = bowByLetter(letter);
  assert.ok(found);
  return found;
};
const [HIDDEN] = BASES;
const linesOf = (text: string): string[] => text.slice(0, -2).split('\r\n');
const flat = (text: string): string => text.replace(/\s+/g, ' ').trim();

test('the sections come in reading order, each after a blank line', () => {
  const lines = linesOf(printNotesText(bow('A'), HIDDEN));
  const headings = ['PRINTER SETUP', 'COLOURS', 'PARTS TO PRINT', 'ASSEMBLY ORDER'];
  assert.equal(lines[0], 'GIFT CARD SLIDE & SEEK: PRINT NOTES');
  const at = headings.map((h) => lines.indexOf(h));
  assert.deepEqual([...at].sort((a, b) => a - b), at, 'in order');
  for (const i of at) assert.equal(lines[i - 1], '', `blank line before ${lines[i]}`);
});

test('every base and bow gives lines of at most 80 characters, ended by CRLF, the last one included', () => {
  for (const base of BASES) {
    for (const letter of 'ABCDEFGHIJ') {
      const text = printNotesText(bow(letter), base);
      assert.ok(text.endsWith('\r\n'));
      for (const line of linesOf(text)) {
        assert.doesNotMatch(line, /[\r\n]/);
        assert.ok(line.length <= 80, `${base.name}, ${letter}: "${line}" is ${line.length} long`);
      }
    }
  }
});

test('the parts to print hold only the chosen base, once, and say which it is', () => {
  for (const base of BASES) {
    const text = flat(printNotesText(bow('A'), base));
    assert.deepEqual(text.match(/2_Box_base\w*\.stl/g), [base.part.file], base.name);
    assert.ok(text.includes(`- Box base: ${base.part.file}, print 1. Green.`), base.name);
    const other = BASES.filter((b) => b !== base).find((b) => text.includes(b.name));
    assert.equal(other, undefined, `${base.name}: no other base is named`);
    assert.ok(text.includes(base.name), base.name);
  }
});

test('the notes say how the bases differ and which drawer colour is easier to read from below', () => {
  assert.ok(PRINT_NOTES.setup.includes('The three bases differ only in the window in the floor. Print one; each fits the same box.'));
  assert.ok(PRINT_NOTES.colours.includes('A drawer in a contrasting colour makes the grooves easier to read from below.'));
});

test('a long item wraps between words, under its own indent', () => {
  const lines = linesOf(printNotesText(bow('A'), HIDDEN));
  const side = lines.findIndex((l) => l.startsWith('- Side ribbon:'));
  assert.ok(side >= 0);
  assert.match(lines[side + 1], /^ {2}\S/, 'wrapped text is indented two spaces');
  assert.ok(!lines[side].endsWith(' '), 'no space left at the end of a line');
  const assembly = lines.slice(lines.indexOf('ASSEMBLY ORDER') + 1);
  assert.deepEqual(assembly.filter((l) => /^\d\. /.test(l)).map((l) => l[0]), ['1', '2', '3', '4']);
});

test('a new maze comes from another seed, not from reprinting the same drawer', () => {
  assert.ok(PRINT_NOTES.setup.includes('For a new maze in the same box, make one from another seed and print only its drawer.'));
  assert.doesNotMatch(PRINT_NOTES.setup.join(' '), /reprinting only the drawer/i);
});

test('the page notes are all in the file, word for word', () => {
  const text = flat(printNotesText(bow('A'), HIDDEN));
  for (const item of [...PRINT_NOTES.setup, ...PRINT_NOTES.colours]) assert.ok(text.includes(`- ${item}`), item);
  PRINT_NOTES.assembly.forEach((step, i) => assert.ok(text.includes(`${i + 1}. ${step}`), step));
});

test('the parts to print give the count: the side ribbon three times, the rest once', () => {
  const text = flat(printNotesText(bow('A'), HIDDEN));
  assert.ok(text.includes('- Side ribbon: 5_Ribbon_side_x3.stl, print 3. Red.'));
  assert.ok(text.includes('- Box top: 1_Box_top_glue_on.stl, print 1. Green.'));
  assert.ok(text.includes('- Card drawer: print 1. Green.'));
});

test('holly is two lines in their own colours; B and H carry warnings and the rest say they need no brim', () => {
  const holly = flat(printNotesText(bow('J'), HIDDEN));
  assert.ok(holly.includes('- Holly leaves: 7_Bow_J_holly_leaves_green.stl, print 1. Green.'));
  assert.ok(holly.includes('- Holly berries: 7_Bow_J_holly_berries_red.stl, print 1. Red.'));
  const h = linesOf(printNotesText(bow('H'), HIDDEN));
  const bowLine = h.findIndex((l) => l.startsWith('- H twisted loops bow:'));
  assert.deepEqual(h.slice(bowLine + 1, bowLine + 3), ['    Print with a 5 mm brim.', '    The most delicate bow to print.']);
  for (const letter of 'ACDEFGIJ') {
    const lines = linesOf(printNotesText(bow(letter), HIDDEN));
    const noBrim = lines.indexOf('    No brim needed.');
    assert.match(lines[noBrim - 1] ?? '', /7_Bow_|bow, \d files:$/, `${letter}: said right under the bow`);
    assert.doesNotMatch(lines.join('\n'), /5 mm brim|delicate/, letter);
  }
  for (const letter of 'BH') assert.doesNotMatch(printNotesText(bow(letter), HIDDEN), /No brim/, letter);
  assert.doesNotMatch(printNotesText(bow('B'), HIDDEN), /delicate/);
});

test("a bow in more than one file gets its advice once, for the whole bow, above its parts", () => {
  const lines = linesOf(printNotesText(bow('J'), HIDDEN));
  const at = lines.indexOf('- J holly bow, 2 files:');
  assert.ok(at >= 0);
  assert.deepEqual(lines.slice(at + 1, at + 4), [
    '    No brim needed.',
    '  - Holly leaves: 7_Bow_J_holly_leaves_green.stl, print 1. Green.',
    '  - Holly berries: 7_Bow_J_holly_berries_red.stl, print 1. Red.',
  ]);
  assert.equal(lines.filter((l) => l.includes('No brim')).length, 1);
});
