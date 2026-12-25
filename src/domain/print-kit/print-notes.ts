// Print Kit: the print notes. The page shows them, and the full download carries them as a plain text file, so the
// Maker can print and build the box later without the page. Both read the same text, so they always match.
import { LICENCE, LICENCE_FILE } from './licence.ts';
import { boxParts, type Base, type Bow } from './print-kit.ts';

export interface PrintNotes {
  readonly setup: readonly string[];
  readonly colours: readonly string[];
  /** In order. */
  readonly assembly: readonly string[];
}

export const PRINT_NOTES: PrintNotes = Object.freeze({
  setup: Object.freeze([
    'A1 mini or any printer with a 180 mm bed or bigger, a 0.4 mm nozzle and PLA.',
    '0.20 mm layers, 2 walls, 5 top and 3 bottom layers, 10% gyroid infill and Arachne walls.',
    'No supports and no AMS.',
    'Automatic brim (5 mm) on every part except the drawer. ' +
      'Give the drawer no brim: a leftover edge can catch in the slot.',
    'Print every part at 100% size, in the orientation it loads in. ' +
      'The drawer prints with its maze grooves down, and every bow with its hub on the bed.',
    'The three bases differ only in the window in the floor. Print one; each fits the same box.',
    "Sparse and dense drawers and bases can't be mixed: print the base that came with the drawer.",
    'For a new maze in the same box, make one of the same kind (sparse or dense) from another seed and print only its drawer.',
  ]),
  colours: Object.freeze([
    'Colours: green for the box top, box base and drawer; red for the ribbon and the bow ' +
      '(white for the snowflake; holly is green leaves and a red berry cap). The twist pin can be any colour.',
    'A drawer in a contrasting colour makes the grooves easier to read from below.',
    'Every bow pushes onto the same pin, so any bow fits. To swap it, pull it straight up and push on another.',
  ]),
  assembly: Object.freeze([
    'Press the top straight down onto the base until all four joints click.',
    'Drop the twist pin into the hole in the top, flat sides facing left and right, ' +
      'and turn it 90° clockwise until it stops.',
    'Lower the ribbon straight down over the pin and into the grooves, then press its centre until the cross sits flat.',
    'Push the bow straight down onto the pin, loops pointing left and right, until it clicks. ' +
      'For holly, then press the berry cap onto the leaves.',
    "Slide the card's front end (nearest the pull tab) under the drawer's two front ears, " +
      'then press its back end down until it clicks. ' +
      'Load the drawer as the solution sheet says, then follow "To close" on the sheet.',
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

/** The bow's files. A bow in more than one file gets a line of its own with the files under it. */
function bowLines(bow: Bow): string[] {
  const parts = bow.files.map(({ what, file, colour }) => `${what}: ${file}, print 1. ${capital(colour)}.`);
  if (parts.length === 1) return item(parts[0]);
  return [...item(`${bow.label} bow, ${parts.length} files:`), ...parts.flatMap((part) => wrap(part, '  - ', '    '))];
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
    ...item(`Card drawer: print 1. Green. It holds a ${base.boxKind} maze.`),
    ...boxParts(base).flatMap((part) => item(`${part.name}: ${part.file}, print 1. ${part.what}`)),
    ...bowLines(bow),
    '',
    'ASSEMBLY ORDER',
    ...assembly.flatMap((step, i) => wrap(step, `${i + 1}. `, '   ')),
    '',
    'LICENCE',
    ...item(`Free to share and remix with credit, under the same licence, not for sale (${LICENCE.shortName}). ${LICENCE_FILE} has the details.`),
  ];
  return lines.join(EOL) + EOL;
}
