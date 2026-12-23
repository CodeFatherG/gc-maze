// Maker Session: what the full download holds for the present, as files to fetch and as a list for the Maker.
import { LABEL_STYLE_NAMES, type LabelStyle } from '../drawer-production/index.ts';
import { boxParts, type Base, type Bow } from '../print-kit/index.ts';
import { PRINT_NOTES_FILE } from './session.ts';

/** The files that come from the Print Kit: every box part with the chosen base, then the chosen bow. */
export const partFiles = (bow: Bow, base: Base): string[] => [...boxParts(base), ...bow.files].map(({ file }) => file);

/** One line of the list: what it is, and which one. */
export interface GiftBoxItem {
  name: string;
  detail: string;
}

/** Everything in the download for this seed, base and bow, in the Maker's words. */
export function giftBoxContents(seed: number, labelStyle: LabelStyle, bow: Bow, base: Base): GiftBoxItem[] {
  const parts = boxParts(base).map((part) => {
    const which = part === base.part ? ` (${base.name.toLowerCase()})` : '';
    return part.name.toLowerCase() + which + (part.copies > 1 ? ` (print ${part.copies} copies)` : '');
  });
  return [
    { name: 'Card drawer', detail: `seed ${seed}, ${LABEL_STYLE_NAMES[labelStyle].toLowerCase()}` },
    { name: 'Solution sheet', detail: `seed ${seed}` },
    { name: 'Box parts', detail: parts.join(', ') },
    { name: 'Bow', detail: bow.label },
    { name: 'Print notes', detail: PRINT_NOTES_FILE },
  ];
}
