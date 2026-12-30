// Maker Session: the finished present, as the parts the Maker prints and where each one goes, so the page can show it built.
import { DRAWER_IN_BOX } from '../drawer-production/index.ts';
import { seedInWords } from './session.ts';
import { boxParts, DRAWER_OFF, type Base, type Bow, type Extra, type FixedPart, type PartColour, type Place, type Tag, type WayOff } from '../print-kit/index.ts';

export interface PresentPart {
  /** The part's file, or null for the Maker's own drawer. */
  readonly file: string | null;
  /** Where that file comes from. */
  readonly made: FixedPart['made'];
  readonly colour: PartColour;
  readonly place: Place;
  readonly off: WayOff | null;
}

const DRAWER: PresentPart = Object.freeze({
  file: null, made: 'served', colour: 'box', place: Object.freeze({ tipped: 0, turned: 0, at: DRAWER_IN_BOX }), off: DRAWER_OFF,
});

/** Every part of the present with this bow, base, tag and extras: the drawer, closed in its box, then the box parts, the bow and the extras. */
export const presentParts = (bow: Bow, base: Base, tag: Tag, extras: readonly Extra[] = []): readonly PresentPart[] =>
  [DRAWER, ...[...boxParts(base, tag), ...bow.files.map((part) => ({ ...part, made: 'served' as const })), ...extras.map(({ part }) => part)]
    .map(({ file, made, colour, place, off }) => ({ file, made, colour, place, off }))];

/**
 * The parts in the order they come off, and where on the way from put together (0) to all apart (1) each is off. The same as
 * the end of each part's own stretch (WayOff.during): change them together.
 */
const offBy = ({ parts }: Tag): ReadonlyArray<readonly [name: string, apart: number]> => [
  // The cash cover comes out in the drawer. The hanging tag comes off with its strap, and the Maker looks for the tag.
  ['Drawer', 1 / 6], ['Bow', 2 / 6], [parts[parts.length - 1].name, 3 / 6], ['Ribbon', 4 / 6], ['Twist pin', 5 / 6], ['Box top', 1],
];

/** How far apart the present is, in words: the part that is on its way, or the last one off. */
export function apartName(apart: number, tag: Tag): string {
  if (apart <= 0) return 'Put together';
  return (apart < 1 && offBy(tag).find(([, off]) => apart <= off)?.[0]) || 'All apart';
}

/** The present in words, for Makers who can't see the picture. */
export const presentName = (seed: number, bow: Bow, base: Base, tag: Tag, extras: readonly Extra[] = []): string =>
  `3D view of your present for seed ${seedInWords(seed, base.boxKind)}: ${bow.name.toLowerCase()} bow, ${base.name.toLowerCase()} base` +
  (tag.id === 'none' ? '' : `, ${tag.name.toLowerCase()}${tag.engraved ? ' with a name' : ''}`) + extras.map(({ part }) => `, ${part.name.toLowerCase()}`).join('');
