// Maze Design: how hard a maze can be asked to be, and what every maze with that many moves has to be like.

/** What the number asked for means: a maze close to it, or one with at least that many moves. */
export type Meaning = 'close' | 'at-least';

/** The moves a Maker asks for, and what they mean. A move is one slide in one direction, however far. */
export interface Difficulty {
  moves: number;
  meaning: Meaning;
}

/** Every maze has from this many moves to that many. */
export const FEWEST_MOVES = 18;
export const MOST_MOVES = 48;

// The presets also decide which numbers of moves get the most seeds (seed-numbers.ts), so changing one changes the maze that
// nearly every seed makes.
export type Preset = 'easy' | 'normal' | 'hard';
export const PRESETS: Readonly<Record<Preset, number>> = Object.freeze({ easy: 20, normal: 30, hard: 40 });

/** How far from the number asked for a maze may be and still be close to it. */
const CLOSE = 2;

/** Moves the Maker may ask for: a whole number, never below the fewest. There is no upper limit. */
export const isAllowedDifficulty = ({ moves }: Difficulty): boolean => Number.isInteger(moves) && moves >= FEWEST_MOVES;

/** Whether a maze with this many moves is what was asked for. */
export const fits = (moves: number, asked: Difficulty): boolean =>
  asked.meaning === 'at-least' ? moves >= asked.moves : Math.abs(moves - asked.moves) <= CLOSE;

/** The fewest and most moves a request can give, or null when no maze fits it. */
export function rangeOf(asked: Difficulty): { fewest: number; most: number } | null {
  const fewest = Math.max(FEWEST_MOVES, asked.meaning === 'close' ? asked.moves - CLOSE : asked.moves);
  const most = Math.min(MOST_MOVES, asked.meaning === 'close' ? asked.moves + CLOSE : MOST_MOVES);
  return fewest <= most ? { fewest, most } : null;
}

/** No Seed Fits: no maze is what was asked for. The suggestion is, when asked for with the same meaning. */
export interface NoSeedFits {
  kind: 'no-seed-fits';
  difficulty: Difficulty;
  suggestion: number;
}

/** No Seed Fits for an allowed request, or null when some maze fits it. Only asking for too many moves can fail. */
export const noSeedFits = (difficulty: Difficulty): NoSeedFits | null =>
  rangeOf(difficulty) ? null : { kind: 'no-seed-fits', difficulty, suggestion: MOST_MOVES };

/** What a maze must be like to play as hard as its moves say. */
export interface Quality {
  /** The furthest one move may slide, in positions. */
  longestSlide: number;
  /** The fewest positions on the route with a wrong way to go. */
  wrongTurns: number;
  /** How many of those positions must have a wrong way that goes on for DEEP positions or more. */
  deepWrongTurns: number;
  /** Wrong ways opened first, each at its own place on the route, before the rest of the maze is filled in. */
  planned: number;
}
export const DEEP = 3;

export function qualityFor(moves: number): Readonly<Quality> {
  if (moves < 25) return { longestSlide: 6, wrongTurns: 4, deepWrongTurns: 1, planned: 2 };
  if (moves < 36) return { longestSlide: 5, wrongTurns: 6, deepWrongTurns: 2, planned: 4 };
  return { longestSlide: 4, wrongTurns: 8, deepWrongTurns: 3, planned: 4 };
}
