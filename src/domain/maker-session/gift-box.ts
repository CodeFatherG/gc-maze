// Maker Session: what the full download holds for the present, as files to fetch and as a list for the Maker.
import { LABEL_STYLE_NAMES, type LabelStyle } from '../drawer-production/index.ts';
import {
  boxParts, capital, colourOf, LICENCE_FILE, partNote, type Base, type Bow, type Extra, type FixedPart, type PresentColours, type PrintColour,
  type Printer, type Tag,
} from '../print-kit/index.ts';
import { PRINT_NOTES_FILE } from './session.ts';

/** The files that come from the Print Kit: every box part with the chosen base, and the tag or the disc, then the chosen bow and any extras. */
export const partFiles = (bow: Bow, base: Base, tag: Tag, extras: readonly Extra[] = []): string[] =>
  [...boxParts(base, tag), ...bow.files, ...extras.map(({ part }) => part)].map(({ file }) => file);

/** What the Maker has made and picked, which the list follows. */
export interface GiftBoxChoice {
  readonly seed: number;
  readonly labelStyle: LabelStyle;
  readonly bow: Bow;
  readonly base: Base;
  readonly tag: Tag;
  readonly extras: readonly Extra[];
  readonly printer: Printer | null;
  readonly colours: PresentColours;
}

/** The files made for this present, each of which can be saved on its own. */
export type MadeFile = 'project' | 'drawer' | 'sheet' | 'notes' | 'licence';

/** A part to print: one of the site's own files, or a gift tag with a name, which is made for the Maker. */
export interface PartItem {
  readonly name: string;
  readonly file: string;
  readonly colour: PrintColour;
  /** Its colour, and what else there is to say about it. */
  readonly note: string;
  /** Set on the gift tag with a name, and on nothing else. */
  readonly engraved?: true;
}

/** One line of the list: what it is, which one, and the file it saves or the parts it stands for. */
export interface GiftBoxItem {
  readonly name: string;
  readonly detail?: string;
  readonly saves?: MadeFile;
  readonly parts?: readonly PartItem[];
}

/** Everything in the download, in the Maker's words. With a printer, the project for it comes first. */
export function giftBoxContents({ seed, labelStyle, bow, base, tag, extras, printer, colours }: GiftBoxChoice): GiftBoxItem[] {
  const item = (part: FixedPart): PartItem => (
    { name: part.name, file: part.file, colour: colourOf(part.colour, colours), note: partNote(part, colours), ...(part.made !== 'served' && { engraved: true }) });
  const bowParts = bow.files.map(({ file, what, colour: of }): PartItem => {
    const colour = colourOf(of, colours);
    return { name: what, file, colour, note: `${capital(colour.name)}.` };
  });
  const maze = `${base.boxKind} maze, seed ${seed}`; // the base is always for the maze's own kind
  return [
    ...(printer ? [{ name: 'Print project (3MF)', detail: `${printer.name}, for ${printer.slicer}`, saves: 'project' } as const] : []),
    { name: 'Card drawer', detail: `${maze}, ${LABEL_STYLE_NAMES[labelStyle].toLowerCase()}`, saves: 'drawer' },
    { name: 'Solution sheet', detail: maze, saves: 'sheet' },
    { name: 'Box parts', parts: boxParts(base, tag).map(item) },
    { name: 'Bow', detail: bow.label.toLowerCase(), parts: bowParts },
    ...(extras.length > 0 ? [{ name: 'Extras', parts: extras.map(({ part }) => item(part)) }] : []),
    { name: 'Print notes', detail: PRINT_NOTES_FILE, saves: 'notes' },
    { name: 'Licence', detail: LICENCE_FILE, saves: 'licence' },
  ];
}
