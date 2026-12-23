// Maker Session: the finished present, as the parts the Maker prints and where each one goes, so the page can show it built.
import { DRAWER_IN_BOX } from '../drawer-production/index.ts';
import { boxParts, type Base, type Bow, type PartColour, type Place } from '../print-kit/index.ts';

export interface PresentPart {
  /** One of the site's part files, or null for the Maker's own drawer. */
  readonly file: string | null;
  readonly colour: PartColour;
  readonly place: Place;
}

const DRAWER: PresentPart = Object.freeze({ file: null, colour: 'green', place: Object.freeze({ tipped: 0, at: DRAWER_IN_BOX }) });

/** Every part of the present with this bow and base: the drawer, closed in its box, then the box parts and the bow. */
export const presentParts = (bow: Bow, base: Base): readonly PresentPart[] =>
  [DRAWER, ...[...boxParts(base), ...bow.files].map(({ file, colour, place }) => ({ file, colour, place }))];

/** The present in words, for Makers who can't see the picture. */
export const presentName = (seed: number, bow: Bow, base: Base): string =>
  `3D view of your present for seed ${seed}: ${bow.name.toLowerCase()} bow, ${base.name.toLowerCase()} base`;
