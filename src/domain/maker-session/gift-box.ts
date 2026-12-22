// Maker Session: what the full download holds for the present, as files to fetch and as a list for the Maker.
import { LABEL_STYLE_NAMES, type LabelStyle } from '../drawer-production/label.ts';
import { FIXED_PARTS, type Bow } from '../print-kit/print-kit.ts';
import { PRINT_NOTES_FILE } from './session.ts';

/** The files that come from the Print Kit: every box part, then the chosen bow. */
export const partFiles = (bow: Bow): string[] => [...FIXED_PARTS, ...bow.files].map(({ file }) => file);

/** One line of the list: what it is, and which one. */
export interface GiftBoxItem {
  name: string;
  detail: string;
}

/** Everything in the download for this seed and bow, in the Maker's words. */
export function giftBoxContents(seed: number, labelStyle: LabelStyle, bow: Bow): GiftBoxItem[] {
  const boxParts = FIXED_PARTS.map(({ name, copies }) => name.toLowerCase() + (copies > 1 ? ` (print ${copies} copies)` : ''));
  return [
    { name: 'Card drawer', detail: `seed ${seed}, ${LABEL_STYLE_NAMES[labelStyle].toLowerCase()}` },
    { name: 'Solution sheet', detail: `seed ${seed}` },
    { name: 'Box parts', detail: boxParts.join(', ') },
    { name: 'Bow', detail: bow.label },
    { name: 'Print notes', detail: PRINT_NOTES_FILE },
  ];
}
