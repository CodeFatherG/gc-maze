// Solution Guide: what the Maker needs to load, close and open the box, derived from the accepted route.
// Matches the reference generator's solution_sheet() word for word, apart from the lines for loading cash.
import { DEFAULT_KIND, GRIDS, type Cell, type MazeKind } from '../maze-design/index.ts';

type Move = 'Pull out' | 'Push in' | 'Slide right' | 'Slide left';

/** The step lists the sheet and the page show: opening the box, then closing it. */
export interface StepLists {
  opening: string[];
  closing: string[];
}

/** A closed edge as a unit segment [c1, r1, c2, r2] in cell-corner coordinates. */
export type Wall = [c1: number, r1: number, c2: number, r2: number];
export type MapWalls = Wall[];

const MOVES: ReadonlyArray<readonly [dc: number, dr: number, move: Move]> = [
  [0, 1, 'Pull out'],
  [0, -1, 'Push in'],
  [1, 0, 'Slide right'],
  [-1, 0, 'Slide left'],
];
const INVERSE: Record<Move, Move> = { 'Pull out': 'Push in', 'Push in': 'Pull out', 'Slide right': 'Slide left', 'Slide left': 'Slide right' };

const LAST_OPEN = 'Pull the drawer all the way out';
const LAST_CLOSE = 'Closed: drawer is flush with the front';

const steps = (n: number): string => `${n} step${n > 1 ? 's' : ''}`;

/** route ([c, r] cells) → runs of identical moves: [{ move, n }] */
function runs(route: readonly Cell[]): Array<{ move: Move; n: number }> {
  const out: Array<{ move: Move; n: number }> = [];
  for (let i = 1; i < route.length; i++) {
    const dc = route[i][0] - route[i - 1][0];
    const dr = route[i][1] - route[i - 1][1];
    // Each route step joins two neighbours, so it is always one of the four moves.
    const move = MOVES.find(([c, r]) => c === dc && r === dr)![2];
    const last = out.at(-1);
    if (last && last.move === move) last.n += 1;
    else out.push({ move, n: 1 });
  }
  return out;
}

/** route → { opening, closing }: merged moves, closing reversed and inverted, each with its last line. */
export function stepLists(route: readonly Cell[]): StepLists {
  const open = runs(route);
  const close = [...open].reverse().map(({ move, n }) => ({ move: INVERSE[move], n }));
  const line = ({ move, n }: { move: Move; n: number }) => `${move} ${steps(n)}`;
  return {
    opening: [...open.map(line), LAST_OPEN],
    closing: [...close.map(line), LAST_CLOSE],
  };
}

/** What the drawer holds: a gift card, or a folded banknote under the cash cover. */
export type Gift = 'card' | 'cash';

/** How to put the gift in the drawer, up to the start of the sentence on how far to slide it. */
const LOADING: Readonly<Record<Gift, readonly string[]>> = {
  card: [
    "To load it: slide the card's front end",
    'under the two front corner ears, then',
    'press its back end down until it clicks',
    'under the back ears. Slide the drawer',
  ],
  cash: [
    'To load it: fold the note in thirds, or in',
    'quarters if it is still wider than the',
    'cover. Press it flat and lay it in the',
    'pocket with the cover on top, logo up.',
    "Slide the cover's front end under the two",
    'front corner ears, then press its back',
    'end down until it clicks under the back',
    'ears. Slide the drawer',
  ],
};

/** The lines telling the Maker how to put the gift in, and how far to slide the drawer sideways before inserting it. */
export function loadingNote(exitCol: number, mazeKind: MazeKind = DEFAULT_KIND, gift: Gift = 'card'): string[] {
  const [middle] = GRIDS[mazeKind].start;
  const n = Math.abs(exitCol - middle);
  return [
    ...LOADING[gift],
    `${steps(n)} ${exitCol > middle ? 'right' : 'left'} of centre, push its back`,
    'end into the box, then follow "To close".',
  ];
}

/**
 * Closed edges as unit segments [c1, r1, c2, r2] in cell-corner coordinates: every cell's right and bottom
 * edges unless open, the top and left borders, and no wall across the exit at the bottom of exitCol.
 */
export function mapWalls(isOpen: (a: Cell, b: Cell) => boolean, exitCol: number, mazeKind: MazeKind = DEFAULT_KIND): MapWalls {
  const { cols, rows } = GRIDS[mazeKind];
  const walls: MapWalls = [];
  for (let c = 0; c < cols; c++) walls.push([c, 0, c + 1, 0]);
  for (let r = 0; r < rows; r++) walls.push([0, r, 0, r + 1]);
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      if (!(c + 1 < cols && isOpen([c, r], [c + 1, r]))) walls.push([c + 1, r, c + 1, r + 1]);
      const exit = c === exitCol && r === rows - 1;
      if (!exit && !(r + 1 < rows && isOpen([c, r], [c, r + 1]))) walls.push([c, r + 1, c + 1, r + 1]);
    }
  }
  return walls;
}
