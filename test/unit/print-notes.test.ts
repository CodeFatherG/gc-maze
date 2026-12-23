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
  const ribbon = lines.findIndex((l) => l.startsWith('- Ribbon:'));
  assert.ok(ribbon >= 0);
  assert.match(lines[ribbon + 1], /^ {2}\S/, 'wrapped text is indented two spaces');
  assert.ok(!lines[ribbon].endsWith(' '), 'no space left at the end of a line');
  const assembly = lines.slice(lines.indexOf('ASSEMBLY ORDER') + 1);
  assert.deepEqual(assembly.filter((l) => /^\d\. /.test(l)).map((l) => l[0]), ['1', '2', '3', '4', '5']);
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

test('the parts to print are the box parts and the drawer, one of each', () => {
  const text = flat(printNotesText(bow('A'), HIDDEN));
  assert.ok(text.includes('- Box top: 1_Box_top.stl, print 1. Green.'));
  assert.ok(text.includes('- Box base: 2_Box_base.stl, print 1. Green.'));
  assert.ok(text.includes('- Ribbon: 4_Ribbon_print_upside_down.stl, print 1. Red.'));
  assert.ok(text.includes('- Twist pin: 5_Twist_pin_print_lying_flat.stl, print 1. Green, or any colour'));
  assert.ok(text.includes('- Card drawer: print 1. Green.'));
});

test('holly is two parts in their own colours, listed under the bow', () => {
  const lines = linesOf(printNotesText(bow('J'), HIDDEN));
  const at = lines.indexOf('- J holly bow, 2 files:');
  assert.ok(at >= 0);
  assert.deepEqual(lines.slice(at + 1, at + 3), [
    '  - Holly leaves: 6_Bow_J_holly_leaves.stl, print 1. Green.',
    '  - Holly berry cap: 6_Bow_J_holly_berry_cap.stl, print 1. Red.',
  ]);
});

test('the brim is one rule for every part, never advice for one bow', () => {
  for (const letter of 'ABCDEFGHIJ') {
    const text = flat(printNotesText(bow(letter), HIDDEN));
    assert.equal(text.match(/brim \(5 mm\)/gi)?.length, 1, `${letter}: said once`);
    assert.match(text, /on every part except the drawer/i, letter);
    assert.doesNotMatch(text, /no brim needed|delicate/i, letter);
  }
});

test('nothing in the box is glued, whichever bow is chosen', () => {
  for (const letter of 'ABCDEFGHIJ') assert.doesNotMatch(printNotesText(bow(letter), HIDDEN), /glu(e|ing)/i, letter);
});
