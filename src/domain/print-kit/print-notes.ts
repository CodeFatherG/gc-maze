// Print Kit: the print notes. The page shows them, and the full download carries them as a plain text file, so the
// Maker can print and build the box later without the page. Both read the same text, so they always match.
import { NO_BRIM, boxParts, needsBrim, partNote, type Base, type Bow } from './print-kit.ts';

export interface PrintNotes {
  readonly setup: readonly string[];
  readonly colours: readonly string[];
  /** In order; the first step is the one that matters most. */
  readonly assembly: readonly string[];
}

export const PRINT_NOTES: PrintNotes = Object.freeze({
  setup: Object.freeze([
    'A1 mini or any printer with a 180 mm bed or bigger, a 0.4 mm nozzle and PLA.',
    'No supports and no AMS.',
    'Print every part in the orientation it loads in.',
    'The three bases differ only in the window in the floor. Print one; each fits the same box.',
    'For a new maze in the same box, make one from another seed and print only its drawer.',
  ]),
  colours: Object.freeze([
    'Colours: green for the box top, box base and drawer; red for the ribbons and the bow ' +
      '(white for the snowflake; holly is green leaves and red berries).',
    'A drawer in a contrasting colour makes the grooves easier to read from below.',
    'Every bow glues onto the centre of the ribbon cross, so none needs a different box.',
  ]),
  assembly: Object.freeze([
    'Test the drawer in the base before gluing anything.',
    'Glue the top onto the base (the pegs line them up).',
    'Glue the ribbons into their grooves (the side strips cross the joint).',
    'Glue the bow to the middle of the ribbon cross.',
  ]),
});

// Short lines and CRLF read the same in every text editor, Windows Notepad included, and on a phone.
const WIDTH = 80;
const EOL = '\r\n';

/** One item as lines of at most WIDTH characters, broken between words: `lead` starts it, `indent` each line after. */
function wrap(text: string, lead: string, indent: string): string[] {
  const lines: string[] = [];
  let line = lead;
  let empty = true;
  for (const word of text.split(/\s+/)) {
    if (!empty && line.length + 1 + word.length > WIDTH) {
      lines.push(line);
      line = indent + word;
    } else {
      line += empty ? word : ` ${word}`;
    }
    empty = false;
  }
  lines.push(line);
  return lines;
}

const item = (text: string): string[] => wrap(text, '- ', '  ');
const capital = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);

/**
 * The bow's files and its advice. A bow in more than one file gets a line of its own with the advice under it, so the
 * advice reads as being for the whole bow, not for its last part.
 */
function bowLines(bow: Bow): string[] {
  const parts = bow.files.map(({ what, file, colour }) => `${what}: ${file}, print 1. ${capital(colour)}.`);
  const advice = [...(needsBrim(bow) ? [] : [NO_BRIM]), ...bow.notes].flatMap((note) => wrap(note, '    ', '    '));
  if (parts.length === 1) return [...item(parts[0]), ...advice];
  return [...item(`${bow.label} bow, ${parts.length} files:`), ...advice, ...parts.flatMap((part) => wrap(part, '  - ', '    '))];
}

/** The print notes for a gift box with this base and bow, as UTF-8-ready text with CRLF line endings. */
export function printNotesText(bow: Bow, base: Base): string {
  const { setup, colours, assembly } = PRINT_NOTES;
  const lines = [
    'GIFT CARD SLIDE & SEEK: PRINT NOTES',
    '',
    'PRINTER SETUP',
    ...setup.flatMap(item),
    '',
    'COLOURS',
    ...colours.flatMap(item),
    '',
    'PARTS TO PRINT',
    ...item('Card drawer: print 1. Green.'),
    ...boxParts(base).flatMap((part) => item(`${part.name}: ${part.file}, print ${part.copies}. ${partNote(part)}`)),
    ...bowLines(bow),
    '',
    'ASSEMBLY ORDER',
    ...assembly.flatMap((step, i) => wrap(step, `${i + 1}. `, '   ')),
  ];
  return lines.join(EOL) + EOL;
}
