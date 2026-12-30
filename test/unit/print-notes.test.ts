// The print notes as a plain text file: readable in any editor, with the parts to print for the chosen base and bow.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { basesFor, BOWS, bowById, EXTRAS, findPrinters, ownColour, printNotes, printNotesText, TAGS, withName, type Bow } from '../../src/domain/print-kit/index.ts';
import { pair } from '../support/print-colours.ts';

const bow = (id: string): Bow => {
  const found = bowById(id);
  assert.ok(found);
  return found;
};
const BASES = [...basesFor('sparse'), ...basesFor('dense')];
const [HIDDEN] = BASES;
const [NO_TAG, UNDER_BOW, HANGING] = TAGS;
const GREEN_AND_RED = pair('green', 'red');
/** What the page shows for them. */
const PAGE_NOTES = printNotes(GREEN_AND_RED, NO_TAG);
const linesOf = (text: string): string[] => text.slice(0, -2).split('\r\n');
const flat = (text: string): string => text.replace(/\s+/g, ' ').trim();

test('the sections come in reading order, each after a blank line', () => {
  const lines = linesOf(printNotesText(bow('rosette'), HIDDEN, NO_TAG, GREEN_AND_RED));
  const headings = ['PRINTER SETUP', 'COLOURS', 'PARTS TO PRINT', 'ASSEMBLY ORDER', 'LICENCE'];
  assert.equal(lines[0], 'GIFT CARD SLIDE & SEEK: PRINT NOTES');
  const at = headings.map((h) => lines.indexOf(h));
  assert.deepEqual([...at].sort((a, b) => a - b), at, 'in order');
  for (const i of at) assert.equal(lines[i - 1], '', `blank line before ${lines[i]}`);
});

test('the notes end by saying how they may be shared and where the licence is', () => {
  const lines = linesOf(printNotesText(bow('rosette'), HIDDEN, NO_TAG, GREEN_AND_RED));
  assert.ok(lines.includes('LICENCE'));
  assert.equal(
    flat(lines.slice(lines.indexOf('LICENCE') + 1).join(' ')),
    '- Free to share and remix with credit, under the same licence, not for sale (CC BY-NC-SA 4.0). LICENSE.txt has the details.',
  );
});

test('every base, bow and tag, with or without the cash cover, in any colours, gives lines of at most 80 characters, ended by CRLF, the last one included', () => {
  const own = { box: ownColour('#3A7BD5'), ribbon: ownColour('#F0B4BE') }; // the longest names
  for (const colours of [GREEN_AND_RED, own]) {
    for (const base of BASES) {
      for (const [chosen, tag] of BOWS.flatMap((of) => TAGS.map((tag) => [of, tag] as const))) {
        for (const extras of [[], EXTRAS]) {
          const text = printNotesText(chosen, base, tag, colours, undefined, extras);
          assert.ok(text.endsWith('\r\n'));
          for (const line of linesOf(text)) {
            assert.doesNotMatch(line, /[\r\n]/);
            assert.ok(line.length <= 80, `${base.name}, ${chosen.name}, ${tag.name}: "${line}" is ${line.length} long`);
          }
        }
      }
    }
  }
});

test('the parts to print hold only the chosen base, once, and say which it is', () => {
  for (const base of BASES) {
    const text = flat(printNotesText(bow('rosette'), base, NO_TAG, GREEN_AND_RED));
    assert.deepEqual(text.match(/2_Box_base\w*\.stl/g), [base.part.file], base.name);
    assert.ok(text.includes(`- Box base: ${base.part.file}, print 1. Green.`), base.name);
    const other = basesFor(base.boxKind).filter((b) => b !== base).find((b) => text.includes(b.name));
    assert.equal(other, undefined, `${base.name}: no other base is named`);
    assert.ok(text.includes(base.name), base.name);
  }
});

test('the notes say how the bases differ and which drawer colour is easier to read from below', () => {
  assert.ok(PAGE_NOTES.setup.includes('The three bases differ only in the window in the floor. Print one; each fits the same box.'));
  assert.ok(PAGE_NOTES.colours.includes('A drawer in a contrasting colour makes the grooves easier to read from below.'));
});

test('a long item wraps between words, under its own indent', () => {
  const lines = linesOf(printNotesText(bow('rosette'), HIDDEN, NO_TAG, GREEN_AND_RED));
  const ribbon = lines.findIndex((l) => l.startsWith('- Ribbon:'));
  assert.ok(ribbon >= 0);
  assert.match(lines[ribbon + 1], /^ {2}\S/, 'wrapped text is indented two spaces');
  assert.ok(!lines[ribbon].endsWith(' '), 'no space left at the end of a line');
  const assembly = lines.slice(lines.indexOf('ASSEMBLY ORDER') + 1);
  assert.deepEqual(assembly.filter((l) => /^\d\. /.test(l)).map((l) => l[0]), ['1', '2', '3', '4', '5', '6']);
});

test('the parts to print say whether the drawer and the base are sparse or dense', () => {
  for (const base of BASES) {
    const lines = linesOf(printNotesText(bow('rosette'), base, NO_TAG, GREEN_AND_RED));
    const parts = flat(lines.slice(lines.indexOf('PARTS TO PRINT'), lines.indexOf('ASSEMBLY ORDER')).join(' '));
    const [said, unsaid] = base.boxKind === 'dense' ? [/dense/i, /sparse/i] : [/sparse/i, /dense/i];
    // The file names of dense bases hold the word too, so they don't count.
    const words = parts.replaceAll(base.part.file, '');
    const at = words.indexOf('- Box base');
    assert.match(words.slice(words.indexOf('- Card drawer'), words.indexOf('- Box top')), said, `${base.part.file}: the drawer`);
    assert.match(words.slice(at, words.indexOf('- Ribbon')), said, `${base.part.file}: the base`);
    assert.doesNotMatch(words, unsaid, `${base.part.file}: only its own kind`);
  }
});

test('the notes warn that sparse and dense parts cannot be mixed', () => {
  assert.ok(PAGE_NOTES.setup.includes("Sparse and dense drawers and bases can't be mixed: print the base that came with the drawer."));
});

test('a Maker whose box has the shorter twist pin is told to leave the disc out, or the bow would not click on', () => {
  assert.ok(PAGE_NOTES.colours.includes('If your box has the older twist pin, 14 mm long, leave the disc out, or print the new pin too.'));
});

test('a new maze comes from another seed of the same kind, not from reprinting the same drawer', () => {
  assert.ok(PAGE_NOTES.setup.includes('For a new maze in the same box, make one of the same kind (sparse or dense) from another seed and print only its drawer.'));
  assert.doesNotMatch(PAGE_NOTES.setup.join(' '), /reprinting only the drawer/i);
});

test('the page notes are all in the file, word for word', () => {
  for (const [tag, extras] of TAGS.flatMap((tag) => [[], EXTRAS].map((extras) => [tag, extras] as const))) {
    const text = flat(printNotesText(bow('rosette'), HIDDEN, tag, GREEN_AND_RED, undefined, extras));
    const { setup, colours, assembly } = printNotes(GREEN_AND_RED, tag, extras);
    for (const item of [...setup, ...colours]) assert.ok(text.includes(`- ${item}`), item);
    assembly.forEach((step, i) => assert.ok(text.includes(`${i + 1}. ${step}`), step));
  }
});

test('the parts to print are the box parts and the drawer, one of each', () => {
  const text = flat(printNotesText(bow('rosette'), HIDDEN, NO_TAG, GREEN_AND_RED));
  assert.ok(text.includes('- Box top: 1_Box_top.stl, print 1. Green.'));
  assert.ok(text.includes('- Box base: 2_Box_base.stl, print 1. Green.'));
  assert.ok(text.includes('- Ribbon: 4_Ribbon_print_upside_down.stl, print 1. Red.'));
  assert.ok(text.includes('- Twist pin: 5_Twist_pin_print_lying_flat.stl, print 1. Green, or any colour'));
  assert.ok(text.includes('- Disc: 5_Disc_print_flat.stl, print 1. Red.'));
  assert.ok(text.includes('- Card drawer: print 1. Green.'));
});

test('the notes name the chosen colours and no other', () => {
  const text = flat(printNotesText(bow('rosette'), HIDDEN, NO_TAG, { box: ownColour('#3A7BD5'), ribbon: pair('green', 'gold').ribbon }));
  for (const said of [
    'Colours: your own colour (#3A7BD5) for the box top, box base and drawer; gold for the ribbon, disc and bow',
    '- Card drawer: print 1. Your own colour (#3A7BD5).',
    '- Box top: 1_Box_top.stl, print 1. Your own colour (#3A7BD5).',
    '- Box base: 2_Box_base.stl, print 1. Your own colour (#3A7BD5).',
    '- Ribbon: 4_Ribbon_print_upside_down.stl, print 1. Gold.',
    '- Twist pin: 5_Twist_pin_print_lying_flat.stl, print 1. Your own colour (#3A7BD5), or any colour',
    '- Disc: 5_Disc_print_flat.stl, print 1. Gold.',
    '- Rosette bow: 6_Bow_rosette.stl, print 1. Gold.',
  ]) assert.ok(text.includes(said), said);
  const besidesHolly = text.replace('holly is green leaves and a red berry cap', '');
  assert.notEqual(besidesHolly, text, 'holly keeps its own colours');
  assert.doesNotMatch(besidesHolly, /\b(green|red)\b/i);
});

test('holly is two parts in their own colours, whatever the others are, listed under the bow', () => {
  const lines = linesOf(printNotesText(bow('holly'), HIDDEN, NO_TAG, pair('blue', 'gold')));
  const at = lines.indexOf('- Holly bow, 2 files:');
  assert.ok(at >= 0);
  assert.deepEqual(lines.slice(at + 1, at + 3), [
    '  - Holly leaves: 6_Bow_holly_leaves.stl, print 1. Green.',
    '  - Holly berry cap: 6_Bow_holly_berry_cap.stl, print 1. Red.',
  ]);
});

test('only the box top, base and drawer have brim ears, and no bow has advice of its own', () => {
  const said = [
    '- No supports, no skirt and no AMS. No brim, apart from small brim ears on the corners of the box top, box base and drawer.',
    '- Brim ears are thin discs that help the corners stay flat. The separate files have none, so add your own if a corner lifts: ' +
      'in Bambu Studio or OrcaSlicer, use the Brim Ears tool on the outer corners of those three parts, 10 mm across and clear of grooves and holes.',
    '1. Snap any brim ears off the outer corners, then press the top straight down onto the base until all four joints click.',
  ];
  for (const chosen of BOWS) {
    const text = flat(printNotesText(chosen, HIDDEN, NO_TAG, GREEN_AND_RED));
    for (const words of said) assert.ok(text.includes(words), `${chosen.name}: ${words}`);
    const others = said.reduce((left, words) => left.replace(words, ''), text);
    assert.doesNotMatch(others, /brim|delicate/i, chosen.name);
  }
});

test('with a print project, the notes say what the file is and how to open it', () => {
  const file = 'Print_project_sparse_seed11893_Creality_Ender-5_Pro_2019.3mf';
  for (const [typed, slicer] of [['Ender-5 Pro', 'OrcaSlicer'], ['A1 mini', 'Bambu Studio']]) {
    const [printer] = findPrinters(typed);
    const lines = linesOf(printNotesText(bow('rosette'), HIDDEN, NO_TAG, GREEN_AND_RED, { file, printer }));
    const at = lines.indexOf('PRINT PROJECT');
    assert.ok(at > 0 && at < lines.indexOf('PARTS TO PRINT'), 'before the parts it saves arranging');
    const said = flat(lines.slice(at + 1, lines.indexOf('', at)).join(' '));
    for (const words of [file, printer.name, slicer]) assert.ok(said.includes(words), words);
    assert.match(said, new RegExp(`set up your printer in ${slicer} first`, 'i'));
    assert.match(said, /check the preview/i);
    assert.ok(said.includes('The box top, box base and drawer already have their brim ears.'), said);
    for (const line of lines) assert.ok(line.length <= 80, line);
  }
  assert.doesNotMatch(flat(printNotesText(bow('rosette'), HIDDEN, NO_TAG, GREEN_AND_RED)), /print project|already have their brim ears/i);
});

test('nothing in the box is glued, whichever bow is chosen', () => {
  for (const chosen of BOWS) assert.doesNotMatch(printNotesText(chosen, HIDDEN, NO_TAG, GREEN_AND_RED), /glu(e|ing)/i, chosen.name);
});

test('without a gift tag, the notes say only how to add one later', () => {
  const said = flat(printNotesText(bow('rosette'), HIDDEN, NO_TAG, GREEN_AND_RED));
  const later = 'To add a gift tag later, pull the bow off, swap the disc for the tag and push the bow back on. A box with the older twist pin needs the new pin first.';
  assert.ok(PAGE_NOTES.colours.includes(later));
  assert.doesNotMatch(said.replace(later, ''), /gift tag/i);
});

test('with a gift tag, the notes say how to print it, write on it, put it on and take it off, and that an older box needs the new pin', () => {
  const { setup, colours, assembly } = printNotes(GREEN_AND_RED, UNDER_BOW);
  assert.ok(setup.some((note) => note.includes('every bow with its hub on the bed, and the gift tag face down.')));
  assert.match(colours[0], /red for the ribbon and bow .* The gift tag is white, so a pen shows up on it\.$/);
  assert.ok(colours.includes("If your box has the older twist pin, 14 mm long, print the new pin too, or the bow won't click on over the gift tag."));
  const off = 'To take the gift tag off later, pull the bow off, swap the tag for the disc (pick "No tag" on the site to get it) and push the bow back on. ' +
    'A new tag goes on the same way.';
  assert.ok(colours.includes(off));

  assert.equal(assembly.length, 6);
  assert.match(assembly[2], /ribbon/);
  assert.equal(assembly[3], 'Write the name on the gift tag. Lower the tag over the pin, face up and pointing to the front right corner, until it lies flat on the ribbon.');
  assert.match(assembly[4], /^Push the bow/);
  PAGE_NOTES.assembly.forEach((step, i) => {
    if (i !== 3) assert.equal(assembly[i], step, 'every other step is the same');
  });

  const text = flat(printNotesText(bow('rosette'), HIDDEN, UNDER_BOW, GREEN_AND_RED));
  assert.ok(text.includes('- Gift tag: 5_Gift_tag_print_face_down.stl, print 1. White.'));
  assert.doesNotMatch(text, /5_Disc_print_flat/, 'there is no disc to print');
});

test('with a hanging tag, the notes say how to print it and its strap, put them on and take them off, and that an older box needs the new pin', () => {
  const { setup, colours, assembly } = printNotes(GREEN_AND_RED, HANGING);
  assert.ok(setup.some((note) => note.includes('every bow with its hub on the bed, the hanging tag face down and its strap with the lugs up.')));
  assert.match(colours[0], /red for the ribbon, tag strap and bow .* The hanging tag is white, so a pen shows up on it\.$/);
  assert.ok(colours.includes("If your box has the older twist pin, 14 mm long, print the new pin too, or the bow won't click on over the tag strap."));
  const off = 'To take the hanging tag off later, pull the bow off, swap the strap for the disc (pick "No tag" on the site to get it) and push the bow back on. ' +
    'To change only the tag, turn it sideways, pull it off the hook and hang a new one.';
  assert.equal(colours.at(-1), off);

  assert.equal(assembly.length, 7);
  assert.equal(assembly[3], 'Write the name on the hanging tag. With the pull tab facing you, lower the strap over the pin, lugs down and hook to the right, ' +
    'until it lies flat on the ribbon with a lug on each side.');
  assert.match(assembly[4], /^Push the bow/);
  assert.equal(assembly[5], 'Turn the hanging tag sideways, put its loop over the hook, then let it hang with the name facing out. It rests at a slant.');
  assert.deepEqual([...assembly.slice(0, 3), assembly[4], assembly[6]], PAGE_NOTES.assembly.filter((_, i) => i !== 3), 'every other step is the same');

  const text = flat(printNotesText(bow('rosette'), HIDDEN, HANGING, GREEN_AND_RED));
  assert.ok(text.includes('- Tag strap: 5_Tag_strap_print_lugs_up.stl, print 1. Red.'));
  assert.ok(text.includes('- Hanging tag: 5_Hanging_tag_print_face_down.stl, print 1. White.'));
  assert.doesNotMatch(text, /5_Disc_print_flat/, 'there is no disc to print');
});

test('with a name engraved on the tag, the notes no longer say to write it, whether or not the tag is made yet', () => {
  for (const [blank, file, name, on] of [
    [UNDER_BOW, '5_Gift_tag_engraved_print_face_down.stl', 'gift tag',
      'Lower the tag over the pin, face up and pointing to the front right corner, until it lies flat on the ribbon.'],
    [HANGING, '5_Hanging_tag_engraved_print_face_down.stl', 'hanging tag',
      'With the pull tab facing you, lower the strap over the pin, lugs down and hook to the right, until it lies flat on the ribbon with a lug on each side.'],
  ] as const) {
    const [before, text] = [printNotes(GREEN_AND_RED, blank), flat(printNotesText(bow('rosette'), HIDDEN, blank, GREEN_AND_RED))];
    for (const made of ['not yet', new Uint8Array([1])] as const) {
      const engraved = withName(blank, made);
      const notes = printNotes(GREEN_AND_RED, engraved);
      assert.equal(notes.assembly[3], on);
      assert.ok(notes.colours[0].endsWith(` The ${name} is white.`), notes.colours[0]);
      assert.deepEqual(notes.setup, before.setup);
      assert.deepEqual(notes.colours.slice(1), before.colours.slice(1), 'everything else is the same');
      const others = (steps: readonly string[]) => steps.filter((_, i) => i !== 3);
      assert.deepEqual(others(notes.assembly), others(before.assembly), 'and so is every other step');

      const said = flat(printNotesText(bow('rosette'), HIDDEN, engraved, GREEN_AND_RED));
      assert.ok(said.includes(`${file}, print 1. White. With the name engraved.`), said);
      assert.doesNotMatch(said, /\bpen\b|write/i);
    }
    assert.match(text, /\bpen\b/, 'a blank tag is still for a pen');
  }
});

test('with a cash cover, the notes say how to print it, fold the banknote and load it, and not how to load a card', () => {
  for (const tag of TAGS) {
    const [without, notes] = [printNotes(GREEN_AND_RED, tag), printNotes(GREEN_AND_RED, tag, EXTRAS)];
    const flatSide = 'The cash cover prints flat, logo up.';
    assert.ok(notes.setup.includes(flatSide));
    assert.deepEqual(notes.setup.filter((note) => note !== flatSide), without.setup, 'every other setup note is the same');
    assert.match(notes.colours[0], /green for the box top, box base, drawer and cash cover; red for the ribbon/);
    assert.deepEqual(notes.colours.slice(1), without.colours.slice(1));

    assert.equal(notes.assembly.at(-1), 'Fold the banknote in thirds, or in quarters if it is still wider than the cover, and press it flat. ' +
      "Lay it in the drawer's card pocket with the cover on top, logo up, and the top of the logo away from the pull tab. " +
      "Slide the cover's front end (nearest the pull tab) under the drawer's two front ears, " +
      'then press its back end down until it clicks. Load the drawer as the solution sheet says, then follow "To close" on the sheet.');
    assert.deepEqual(notes.assembly.slice(0, -1), without.assembly.slice(0, -1), 'every other step is the same');
  }
  const [without, text] = [[], EXTRAS].map((extras) => flat(printNotesText(bow('rosette'), HIDDEN, NO_TAG, GREEN_AND_RED, undefined, extras)));
  const listed = '- Cash cover: 3_Cash_cover_print_flat.stl, print 1. Green. Holds one folded banknote in the drawer';
  assert.ok(text.indexOf(listed) > text.indexOf('- Rosette bow:'), 'listed after the bow');
  assert.doesNotMatch(text, /slide the card's front end/i);
  assert.doesNotMatch(without, /cash|banknote/i, 'nothing about cash unless the cover is picked');
});
