// Maze Design: which sizes of maze exist, so the page can say at once what a request will give, or what to ask for instead.
// routes.ts can count them, but its tables are too slow to build on the page. Tests check this list against every seed.
import { EASY, MOST_MOVES, MOST_PUSH_BACKS, fits, type Difficulty, type Size } from './difficulty.ts';

/** The fewest and most push-backs of a maze with 30 moves, 31 moves and so on, up to 74. */
const PUSH_BACKS: ReadonlyArray<readonly [fewest: number, most: number]> = [
  [0, 7], [0, 7], [0, 8], [0, 8], [0, 9], [0, 9], [0, 10], [0, 10], [0, 11], [0, 11], // 30 to 39 moves
  [0, 12], [0, 12], [0, 13], [0, 13], [0, 14], [0, 13], [0, 14], [0, 14], [0, 14], [0, 14], // 40 to 49
  [0, 15], [0, 15], [0, 16], [0, 16], [0, 17], [0, 17], [0, 18], [0, 18], [0, 19], [0, 19], // 50 to 59
  [0, 20], [0, 20], [0, 21], [0, 21], [0, 22], [0, 22], [0, 23], [0, 23], [0, 24], [1, 24], // 60 to 69
  [1, 25], [2, 25], [2, 26], [3, 26], [3, 27], // 70 to 74
];

/** Every count from the fewest to the most is possible, except that a maze with 74 moves has an odd number of push-backs. */
const SIZES: readonly Size[] = PUSH_BACKS.flatMap(([fewest, most], i) => {
  const moves = EASY.moves + i;
  const counts = Array.from({ length: most - fewest + 1 }, (_, n) => fewest + n);
  return counts.filter((pushes) => moves < MOST_MOVES || pushes % 2 === 1).map((pushes) => ({ moves, pushes }));
});

/** Every size of maze there is, by moves then push-backs. */
export const possibleSizes = (): readonly Size[] => SIZES;

/** The fewest and most moves and push-backs a request can give. */
export interface SizeRange {
  fewest: Size;
  most: Size;
}

/** What a request can give, or null when no maze fits it. */
export function rangeOf(difficulty: Difficulty): SizeRange | null {
  const fitting = SIZES.filter((size) => fits(size, difficulty));
  if (!fitting.length) return null;
  const moves = fitting.map((size) => size.moves);
  const pushes = fitting.map((size) => size.pushes);
  return {
    fewest: { moves: Math.min(...moves), pushes: Math.min(...pushes) },
    most: { moves: Math.max(...moves), pushes: Math.max(...pushes) },
  };
}

/** No Seed Fits: no maze is what was asked for. The suggestion is, when asked for with the same meaning. */
export interface NoSeedFits {
  kind: 'no-seed-fits';
  difficulty: Difficulty;
  suggestion: Size;
}

/** No Seed Fits for this request, or null when some maze fits it. */
export function noSeedFits(difficulty: Difficulty): NoSeedFits | null {
  if (SIZES.some((size) => fits(size, difficulty))) return null;
  return { kind: 'no-seed-fits', difficulty, suggestion: suggest(difficulty) };
}

/** Keeps the moves asked for as far as mazes go, with the nearest push-backs that work; the fewer of two equally near. */
function suggest(asked: Difficulty): Size {
  const moves = Math.min(asked.moves, MOST_MOVES);
  // Also keeps the distances below exact: a huge number would round them all to the same.
  const pushes = Math.min(asked.pushes, MOST_PUSH_BACKS);
  if (asked.meaning === 'at-least') return { moves, pushes };
  return SIZES.filter((size) => size.moves === moves)
    .reduce((best, size) => (Math.abs(size.pushes - pushes) < Math.abs(best.pushes - pushes) ? size : best));
}
