// Maker Session: what the full download holds for the present, as files to fetch and as a list for the Maker.
import { LABEL_STYLE_NAMES, type LabelStyle } from '../drawer-production/index.ts';
import { boxParts, LICENCE_FILE, type Base, type Bow, type Extra, type Printer, type Tag } from '../print-kit/index.ts';
import { PRINT_NOTES_FILE } from './session.ts';

/** The files that come from the Print Kit: every box part with the chosen base, and the tag or the disc, then the chosen bow and any extras. */
export const partFiles = (bow: Bow, base: Base, tag: Tag, extras: readonly Extra[] = []): string[] =>
  [...boxParts(base, tag), ...bow.files, ...extras.map(({ part }) => part)].map(({ file }) => file);

/** One line of the list: what it is, and which one. */
export interface GiftBoxItem {
  name: string;
  detail: string;
}

/** Everything in the download for this seed, base, bow, tag and extras, in the Maker's words. With a printer, the project for it comes first. */
export function giftBoxContents(
  seed: number, labelStyle: LabelStyle, bow: Bow, base: Base, tag: Tag, printer?: Printer | null, extras: readonly Extra[] = [],
): GiftBoxItem[] {
  const parts = boxParts(base, tag).map((part) =>
    part === base.part ? `${base.boxKind} ${part.name.toLowerCase()} (${base.name.toLowerCase()})` : part.name.toLowerCase());
  const maze = `${base.boxKind} maze, seed ${seed}`; // the base is always for the maze's own kind
  return [
    ...(printer ? [{ name: 'Print project (3MF)', detail: `${printer.name}, for ${printer.slicer}` }] : []),
    { name: 'Card drawer', detail: `${maze}, ${LABEL_STYLE_NAMES[labelStyle].toLowerCase()}` },
    { name: 'Solution sheet', detail: maze },
    { name: 'Box parts', detail: parts.join(', ') },
    { name: 'Bow', detail: bow.label.toLowerCase() },
    ...(extras.length > 0 ? [{ name: 'Extras', detail: extras.map(({ part }) => part.name.toLowerCase()).join(', ') }] : []),
    { name: 'Print notes', detail: PRINT_NOTES_FILE },
    { name: 'Licence', detail: LICENCE_FILE },
  ];
}
