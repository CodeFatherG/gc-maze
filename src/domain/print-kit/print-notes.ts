// Print Kit: the print notes. The page shows them, and the full download carries them as a plain text file, so the
// Maker can print and build the box later without the page. Both read the same text, so they always match.
import { LICENCE, LICENCE_FILE } from './licence.ts';
import type { PresentColours } from './colours.ts';
import { boxParts, capital, CASH_COVER, colourOf, partNote, type Base, type Bow, type Extra, type FixedPart, type Tag, type TagId } from './print-kit.ts';
import { PRINT_SETTINGS } from './print-settings.ts';
import type { Printer } from './printers.ts';

export interface PrintNotes {
  readonly setup: readonly string[];
  readonly colours: readonly string[];
  /** In order. */
  readonly assembly: readonly string[];
}

const { infill, infillPattern, wallGenerator, avoidCrossingWalls, brim, skirt } = PRINT_SETTINGS;

/** What the notes say differently for each choice of tag. */
interface TagWords {
  /** The end of the sentence on how the parts lie, after the drawer. */
  readonly lying: string;
  /** What else is in the ribbon colour, between the ribbon and the bow in the list. */
  readonly ribbonColoured: string;
  /** The tag that is white and that a name goes on, or null without one. */
  readonly tag: string | null;
  readonly later: readonly string[];
  /** The steps after the ribbon and before the bow, and between the bow and the gift. */
  readonly beforeBow: string;
  readonly afterBow: readonly string[];
}

const newPinFor = (what: string): string =>
  `If your box has the older twist pin, 14 mm long, print the new pin too, or the bow won't click on over the ${what}.`;

const WORDS: Readonly<Record<TagId, TagWords>> = {
  none: {
    lying: ', and every bow with its hub on the bed.',
    ribbonColoured: ', disc',
    tag: null,
    later: [
      'If your box has the older twist pin, 14 mm long, leave the disc out, or print the new pin too.',
      'To add a gift tag later, pull the bow off, swap the disc for the tag and push the bow back on. ' +
        'A box with the older twist pin needs the new pin first.',
    ],
    beforeBow: 'Lower the disc over the pin, its slot in line with the pin, until it lies flat on the ribbon.',
    afterBow: [],
  },
  'under-bow': {
    lying: ', every bow with its hub on the bed, and the gift tag face down.',
    ribbonColoured: '',
    tag: 'gift tag',
    later: [
      newPinFor('gift tag'),
      'To take the gift tag off later, pull the bow off, swap the tag for the disc (pick "No tag" on the site to get it) and push the bow ' +
        'back on. A new tag goes on the same way.',
    ],
    beforeBow: 'Lower the tag over the pin, face up and pointing to the front right corner, until it lies flat on the ribbon.',
    afterBow: [],
  },
  hanging: {
    lying: ', every bow with its hub on the bed, the hanging tag face down and its strap with the lugs up.',
    ribbonColoured: ', tag strap',
    tag: 'hanging tag',
    later: [
      newPinFor('tag strap'),
      'To take the hanging tag off later, pull the bow off, swap the strap for the disc (pick "No tag" on the site to get it) and push the bow ' +
        'back on. To change only the tag, turn it sideways, pull it off the hook and hang a new one.',
    ],
    beforeBow: 'With the pull tab facing you, lower the strap over the pin, lugs down and hook to the right, ' +
      'until it lies flat on the ribbon with a lug on each side.',
    afterBow: ['Turn the hanging tag sideways, put its loop over the hook, then let it hang with the name facing out. It rests at a slant.'],
  },
};

/** What the notes say differently for each kind of gift. */
interface GiftWords {
  readonly boxColoured: string;
  readonly lying: readonly string[];
  /** The start of the last step: putting the gift in the drawer. */
  readonly loading: string;
}

const CARD: GiftWords = {
  boxColoured: 'box top, box base and drawer',
  lying: [],
  loading: "Slide the card's front end (nearest the pull tab) under the drawer's two front ears, then press its back end down until it clicks.",
};
const CASH: GiftWords = {
  boxColoured: 'box top, box base, drawer and cash cover',
  lying: ['The cash cover prints flat, logo up.'],
  loading: 'Fold the banknote in thirds, or in quarters if it is still wider than the cover, and press it flat. ' +
    "Lay it in the drawer's card pocket with the cover on top, logo up, and the top of the logo away from the pull tab. " +
    "Slide the cover's front end (nearest the pull tab) under the drawer's two front ears, " +
    'then press its back end down until it clicks.',
};

const setup = ({ lying }: TagWords, gift: GiftWords): string[] => [
  'Any printer with a bed of at least 120 × 120 mm, such as the A1 mini, a 0.4 mm nozzle and PLA.',
  `Your slicer's own 0.20 mm preset for your printer, with ${infill}% ${infillPattern} infill ` +
    `and ${wallGenerator} walls, with avoid crossing walls turned ${avoidCrossingWalls ? 'on' : 'off'}.`,
  `No supports, ${skirt ? 'a skirt' : 'no skirt'} and no AMS. ` +
    (brim ? 'Print with a brim.' : 'No brim, apart from small brim ears on the corners of the box top, box base and drawer.'),
  'Brim ears are thin discs that help the corners stay flat. The separate files have none, so add your own if a corner lifts: ' +
    'in Bambu Studio or OrcaSlicer, use the Brim Ears tool on the outer corners of those three parts, 10 mm across and clear of grooves and holes.',
  'Print every part at 100% size, in the orientation it loads in. The drawer prints with its maze grooves down' + lying,
  ...gift.lying,
  'The three bases differ only in the window in the floor. Print one; each fits the same box.',
  "Sparse and dense drawers and bases can't be mixed: print the base that came with the drawer.",
  'For a new maze in the same box, make one of the same kind (sparse or dense) from another seed and print only its drawer.',
];

const colourNotes = ({ box, ribbon }: PresentColours, { ribbonColoured, tag, later }: TagWords, engraved: boolean, { boxColoured }: GiftWords): string[] => [
  `Colours: ${box.name} for the ${boxColoured}; ${ribbon.name} for the ribbon${ribbonColoured} and bow ` +
    '(white for the snowflake; holly is green leaves and a red berry cap). The twist pin can be any colour.' +
    (tag ? ` The ${tag} is white${engraved ? '' : ', so a pen shows up on it'}.` : ''),
  'A drawer in a contrasting colour makes the grooves easier to read from below.',
  'Every bow pushes onto the same pin, so any bow fits. To swap it, pull it straight up and push on another.',
  ...later,
];

const assembly = ({ tag, beforeBow, afterBow }: TagWords, engraved: boolean, { loading }: GiftWords): string[] => [
  'Snap any brim ears off the outer corners, then press the top straight down onto the base until all four joints click.',
  'Drop the twist pin into the hole in the top, flat sides facing left and right, ' +
    'and turn it 90° clockwise until it stops.',
  'Lower the ribbon straight down over the pin and into the grooves, then press its centre until the cross sits flat.',
  (tag && !engraved ? `Write the name on the ${tag}. ` : '') + beforeBow,
  'Push the bow straight down onto the pin, loops pointing left and right, until it clicks. ' +
    'For holly, then press the berry cap onto the leaves.',
  ...afterBow,
  loading + ' Load the drawer as the solution sheet says, then follow "To close" on the sheet.',
];

/** The print notes for a present of these colours, with this tag or none and these extras. */
export function printNotes(chosen: PresentColours, tag: Tag, extras: readonly Extra[] = []): PrintNotes {
  const words = WORDS[tag.id];
  const gift = extras.includes(CASH_COVER) ? CASH : CARD;
  return { setup: setup(words, gift), colours: colourNotes(chosen, words, tag.engraved, gift), assembly: assembly(words, tag.engraved, gift) };
}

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

const partLines = (part: FixedPart, colours: PresentColours): string[] =>
  item(`${part.name}: ${part.file}, print 1. ${partNote(part, colours)}`);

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
  ...item('The box top, box base and drawer already have their brim ears.'),
  ...item(`Set up your printer in ${slicer} first, so it knows the printer's own settings.`),
  ...item('Slice every plate and check the preview before you print. For any other printer, use the separate files.'),
  '',
];

/**
 * The print notes for a gift box with this base, bow, tag and extras in these colours, as UTF-8-ready text with CRLF line endings; with a print
 * project, how to use it.
 */
export function printNotesText(
  bow: Bow, base: Base, tag: Tag, chosen: PresentColours, project?: { file: string; printer: Printer }, extras: readonly Extra[] = [],
): string {
  const { setup, colours, assembly } = printNotes(chosen, tag, extras);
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
    ...boxParts(base, tag).flatMap((part) => partLines(part, chosen)),
    ...bowLines(bow, chosen),
    ...extras.flatMap(({ part }) => partLines(part, chosen)),
    '',
    'ASSEMBLY ORDER',
    ...assembly.flatMap((step, i) => wrap(step, `${i + 1}. `, '   ')),
    '',
    'LICENCE',
    ...item(`Free to share and remix with credit, under the same licence, not for sale (${LICENCE.shortName}). ${LICENCE_FILE} has the details.`),
  ];
  return lines.join(EOL) + EOL;
}
