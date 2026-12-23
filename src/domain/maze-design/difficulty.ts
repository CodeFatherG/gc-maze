// Maze Design: how hard a maze can be asked to be, and how hard one can get.

/** A maze's number of moves and push-backs. */
export interface Size {
  moves: number;
  pushes: number;
}

/** What the numbers asked for mean: a maze close to them, or one with at least that many. */
export type Meaning = 'close' | 'at-least';

/** The moves and push-backs a Maker asks for, and what they mean. */
export interface Difficulty extends Size {
  meaning: Meaning;
}

// The presets also decide which sizes of maze get the most seeds (seed-numbers.ts), so changing one changes the maze that
// nearly every seed makes.
export const EASY: Readonly<Size> = Object.freeze({ moves: 30, pushes: 0 });
export const NORMAL: Readonly<Size> = Object.freeze({ moves: 45, pushes: 5 });
export const HARD: Readonly<Size> = Object.freeze({ moves: 50, pushes: 7 });
export type Preset = 'easy' | 'normal' | 'hard';
export const PRESETS: Readonly<Record<Preset, Readonly<Size>>> = Object.freeze({ easy: EASY, normal: NORMAL, hard: HARD });

/** The most moves and push-backs a maze can have. One maze has both, so asking for at least any numbers up to them finds one. */
export const MOST_MOVES = 74;
export const MOST_PUSH_BACKS = 27;

/** How far from the numbers asked for a maze may be and still be close to them. */
const CLOSE_MOVES = 2;
const CLOSE_PUSH_BACKS = 1;

/** Numbers the Maker may ask for: whole, never below Easy, no upper limit. */
export function isAllowedDifficulty({ moves, pushes }: Size): boolean {
  return Number.isInteger(moves) && Number.isInteger(pushes) && moves >= EASY.moves && pushes >= EASY.pushes;
}

/** Whether a maze of this size is what was asked for. No maze has under 30 moves, so close to 30 never gives fewer. */
export function fits(size: Size, { moves, pushes, meaning }: Difficulty): boolean {
  if (meaning === 'at-least') return size.moves >= moves && size.pushes >= pushes;
  return Math.abs(size.moves - moves) <= CLOSE_MOVES && Math.abs(size.pushes - pushes) <= CLOSE_PUSH_BACKS;
}
