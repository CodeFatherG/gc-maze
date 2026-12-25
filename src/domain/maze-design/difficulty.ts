// Maze Design: how hard a maze can be asked to be, and what every maze with that many moves has to be like.
import { DEFAULT_KIND, type MazeKind } from './grid.ts';

/** What the number asked for means: a maze close to it, or one with at least that many moves. */
export type Meaning = 'close' | 'at-least';

/** The moves a Maker asks for, and what they mean. A move is one slide in one direction, however far. */
export interface Difficulty {
  moves: number;
  meaning: Meaning;
}

// The presets also decide which numbers of moves get the most seeds (seed-numbers.ts), so changing one changes the maze that
// nearly every seed makes.
export type Preset = 'easy' | 'normal' | 'hard';

/** Every maze of a kind has from `fewest` to `most` moves. */
export interface DifficultyRange {
  readonly fewest: number;
  readonly most: number;
  readonly presets: Readonly<Record<Preset, number>>;
}
export const DIFFICULTIES: Readonly<Record<MazeKind, DifficultyRange>> = Object.freeze({
  sparse: Object.freeze({ fewest: 18, most: 48, presets: Object.freeze({ easy: 20, normal: 30, hard: 40 }) }),
  dense: Object.freeze({ fewest: 40, most: 100, presets: Object.freeze({ easy: 50, normal: 70, hard: 90 }) }),
});

/** How far from the number asked for a maze may be and still be close to it. */
const CLOSE = 2;

/** Moves the Maker may ask for: a whole number, never below the fewest. There is no upper limit. */
export const isAllowedDifficulty = ({ moves }: Difficulty, mazeKind: MazeKind = DEFAULT_KIND): boolean =>
  Number.isInteger(moves) && moves >= DIFFICULTIES[mazeKind].fewest;

/** Whether a maze with this many moves is what was asked for. */
export const fits = (moves: number, asked: Difficulty): boolean =>
  asked.meaning === 'at-least' ? moves >= asked.moves : Math.abs(moves - asked.moves) <= CLOSE;

/** The fewest and most moves a request can give, or null when no maze fits it. */
export function rangeOf(asked: Difficulty, mazeKind: MazeKind = DEFAULT_KIND): { fewest: number; most: number } | null {
  const range = DIFFICULTIES[mazeKind];
  const fewest = Math.max(range.fewest, asked.meaning === 'close' ? asked.moves - CLOSE : asked.moves);
  const most = Math.min(range.most, asked.meaning === 'close' ? asked.moves + CLOSE : range.most);
  return fewest <= most ? { fewest, most } : null;
}

/** No Seed Fits: no maze is what was asked for. The suggestion is, when asked for with the same meaning. */
export interface NoSeedFits {
  kind: 'no-seed-fits';
  difficulty: Difficulty;
  suggestion: number;
  mazeKind: MazeKind;
}

/** No Seed Fits for an allowed request, or null when some maze fits it. Only asking for too many moves can fail. */
export const noSeedFits = (difficulty: Difficulty, mazeKind: MazeKind = DEFAULT_KIND): NoSeedFits | null =>
  rangeOf(difficulty, mazeKind) ? null : { kind: 'no-seed-fits', difficulty, suggestion: DIFFICULTIES[mazeKind].most, mazeKind };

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

export function qualityFor(moves: number, mazeKind: MazeKind): Readonly<Quality> {
  if (mazeKind === 'dense') {
    return { longestSlide: moves < 45 ? 6 : 5, wrongTurns: Math.ceil(moves / 8), deepWrongTurns: Math.floor(moves / 16), planned: 4 };
  }
  if (moves < 25) return { longestSlide: 6, wrongTurns: 4, deepWrongTurns: 1, planned: 2 };
  if (moves < 36) return { longestSlide: 5, wrongTurns: 6, deepWrongTurns: 2, planned: 4 };
  return { longestSlide: 4, wrongTurns: 8, deepWrongTurns: 3, planned: 4 };
}
