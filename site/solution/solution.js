// Solution Guide: what the Maker needs to load, close and open the box, derived from the accepted route.
// Matches the reference generator's solution_sheet() word for word.
import { COLS, ROWS } from '../../src/maze/maze.ts';

const MOVES = [
  [0, 1, 'Pull out'],
  [0, -1, 'Push in'],
  [1, 0, 'Slide right'],
  [-1, 0, 'Slide left'],
];
const INVERSE = { 'Pull out': 'Push in', 'Push in': 'Pull out', 'Slide right': 'Slide left', 'Slide left': 'Slide right' };

const LAST_OPEN = 'Pull the drawer all the way out';
const LAST_CLOSE = 'Closed: drawer is flush with the front';

const steps = (n) => `${n} step${n > 1 ? 's' : ''}`;

/** route ([c, r] cells) → runs of identical moves: [{ move, n }] */
function runs(route) {
  const out = [];
  for (let i = 1; i < route.length; i++) {
    const dc = route[i][0] - route[i - 1][0];
    const dr = route[i][1] - route[i - 1][1];
    const move = MOVES.find(([c, r]) => c === dc && r === dr)[2];
    if (out.length && out.at(-1).move === move) out.at(-1).n += 1;
    else out.push({ move, n: 1 });
  }
  return out;
}

/** route → { opening, closing }: merged moves, closing reversed and inverted, each with its last line. */
export function stepLists(route) {
  const open = runs(route);
  const close = [...open].reverse().map(({ move, n }) => ({ move: INVERSE[move], n }));
  const line = ({ move, n }) => `${move} ${steps(n)}`;
  return {
    opening: [...open.map(line), LAST_OPEN],
    closing: [...close.map(line), LAST_CLOSE],
  };
}

/** The four lines telling the Maker how far to slide the drawer sideways before inserting it. */
export function loadingNote(exitCol) {
  const n = Math.abs(exitCol - 2);
  return [
    'To load it: put the card in the',
    `drawer. Slide the drawer ${steps(n)}`,
    `${exitCol > 2 ? 'right' : 'left'} of centre, push its back end into`,
    'the box, then follow "To close".',
  ];
}

/**
 * Closed edges as unit segments [c1, r1, c2, r2] in cell-corner coordinates: every cell's right and bottom
 * edges unless open, the top and left borders, and no wall across the exit at the bottom of exitCol.
 */
export function mapWalls(isOpen, exitCol) {
  const walls = [];
  for (let c = 0; c < COLS; c++) walls.push([c, 0, c + 1, 0]);
  for (let r = 0; r < ROWS; r++) walls.push([0, r, 0, r + 1]);
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      if (!(c + 1 < COLS && isOpen([c, r], [c + 1, r]))) walls.push([c + 1, r, c + 1, r + 1]);
      const exit = c === exitCol && r === ROWS - 1;
      if (!exit && !(r + 1 < ROWS && isOpen([c, r], [c, r + 1]))) walls.push([c, r + 1, c + 1, r + 1]);
    }
  }
  return walls;
}
