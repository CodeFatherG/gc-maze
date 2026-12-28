// Print Kit: the print notes. The page shows them, and the full download carries them as a plain text file, so the
// Maker can print and build the box later without the page. Both read the same text, so they always match.
import { LICENCE, LICENCE_FILE } from './licence.ts';
import type { PresentColours } from './colours.ts';
import { boxParts, capital, colourOf, partNote, type Base, type Bow } from './print-kit.ts';
import { PRINT_SETTINGS } from './print-settings.ts';
import type { Printer } from './printers.ts';

export interface PrintNotes {
  readonly setup: readonly string[];
  readonly colours: readonly string[];
  /** In order. */
  readonly assembly: readonly string[];
}

const { infill, infillPattern, wallGenerator, avoidCrossingWalls, brim, skirt } = PRINT_SETTINGS;

const NOTES: Omit<PrintNotes, 'colours'> = Object.freeze({
  setup: Object.freeze([
    'Any printer with a bed of at least 120 × 120 mm, such as the A1 mini, a 0.4 mm nozzle and PLA.',
    `Your slicer's own 0.20 mm preset for your printer, with ${infill}% ${infillPattern} infill ` +
      `and ${wallGenerator} walls, with avoid crossing walls turned ${avoidCrossingWalls ? 'on' : 'off'}.`,
    `No supports, ${brim ? 'a brim' : 'no brim'}, ${skirt ? 'a skirt' : 'no skirt'} and no AMS.`,
    'Print every part at 100% size, in the orientation it loads in. ' +
      'The drawer prints with its maze grooves down, and every bow with its hub on the bed.',
    'The three bases differ only in the window in the floor. Print one; each fits the same box.',
    "Sparse and dense drawers and bases can't be mixed: print the base that came with the drawer.",
    'For a new maze in the same box, make one of the same kind (sparse or dense) from another seed and print only its drawer.',
  ]),
  assembly: Object.freeze([
    'Press the top straight down onto the base until all four joints click.',
    'Drop the twist pin into the hole in the top, flat sides facing left and right, ' +
      'and turn it 90° clockwise until it stops.',
    'Lower the ribbon straight down over the pin and into the grooves, then press its centre until the cross sits flat.',
    'Lower the disc over the pin, its slot in line with the pin, until it lies flat on the ribbon.',
    'Push the bow straight down onto the pin, loops pointing left and right, until it clicks. ' +
      'For holly, then press the berry cap onto the leaves.',
    "Slide the card's front end (nearest the pull tab) under the drawer's two front ears, " +
      'then press its back end down until it clicks. ' +
      'Load the drawer as the solution sheet says, then follow "To close" on the sheet.',
  ]),
});

/** The print notes for a present of these colours. */
export const printNotes = ({ box, ribbon }: PresentColours): PrintNotes => ({
  ...NOTES,
  colours: [
    `Colours: ${box.name} for the box top, box base and drawer; ${ribbon.name} for the ribbon, disc and bow ` +
      '(white for the snowflake; holly is green leaves and a red berry cap). The twist pin can be any colour.',
    'A drawer in a contrasting colour makes the grooves easier to read from below.',
    'Every bow pushes onto the same pin, so any bow fits. To swap it, pull it straight up and push on another.',
    'If your box has the older twist pin, 14 mm long, leave the disc out, or print the new pin too.',
  ],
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

/** The bow's files. A bow in more than one file gets a line of its own with the files under it. */
function bowLines(bow: Bow, colours: PresentColours): string[] {
  const parts = bow.files.map(({ what, file, colour }) => `${what}: ${file}, print 1. ${capital(colourOf(colour, colours).name)}.`);
  if (parts.length === 1) return item(parts[0]);
  return [...item(`${bow.label} bow, ${parts.length} files:`), ...parts.flatMap((part) => wrap(part, '  - ', '    '))];
}

/** What the print project is and how to open it. A slicer finds a printer only once its owner has set it up. */
const projectLines = (file: string, { name, slicer }: Printer): string[] => [
  'PRINT PROJECT',
  ...item(`${file} opens in ${slicer} with the plates and settings ready for the ${name}. It holds every part listed below.`),
  ...item(`Set up your printer in ${slicer} first, so it knows the printer's own settings.`),
  ...item('Slice every plate and check the preview before you print. For any other printer, use the separate files.'),
  '',
];

/**
 * The print notes for a gift box with this base and bow in these colours, as UTF-8-ready text with CRLF line endings; with a print
 * project, how to use it.
 */
export function printNotesText(bow: Bow, base: Base, chosen: PresentColours, project?: { file: string; printer: Printer }): string {
  const { setup, colours, assembly } = printNotes(chosen);
  const lines = [
    'GIFT CARD SLIDE & SEEK: PRINT NOTES',
    '',
    ...(project ? projectLines(project.file, project.printer) : []),
    'PRINTER SETUP',
    ...setup.flatMap(item),
    '',
    'COLOURS',
    ...colours.flatMap(item),
    '',
    'PARTS TO PRINT',
    ...item(`Card drawer: print 1. ${capital(chosen.box.name)}. It holds a ${base.boxKind} maze.`),
    ...boxParts(base).flatMap((part) => item(`${part.name}: ${part.file}, print 1. ${partNote(part, chosen)}`)),
    ...bowLines(bow, chosen),
    '',
    'ASSEMBLY ORDER',
    ...assembly.flatMap((step, i) => wrap(step, `${i + 1}. `, '   ')),
    '',
    'LICENCE',
    ...item(`Free to share and remix with credit, under the same licence, not for sale (${LICENCE.shortName}). ${LICENCE_FILE} has the details.`),
  ];
  return lines.join(EOL) + EOL;
}
