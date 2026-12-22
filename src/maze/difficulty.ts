// Maze Design: how hard a maze can be asked to be, and how hard one can get.

/** The fewest moves and push-backs a maze may have. */
export interface Difficulty {
  minMoves: number;
  minPushes: number;
}

// The presets also decide which sizes of maze get the most seeds (seed-numbers.ts), so changing one changes the maze that
// nearly every seed makes.
export const EASY: Readonly<Difficulty> = Object.freeze({ minMoves: 30, minPushes: 0 });
export const NORMAL: Readonly<Difficulty> = Object.freeze({ minMoves: 45, minPushes: 5 });
export const HARD: Readonly<Difficulty> = Object.freeze({ minMoves: 50, minPushes: 7 });
export type Preset = 'easy' | 'normal' | 'hard';
export const PRESETS: Readonly<Record<Preset, Readonly<Difficulty>>> = Object.freeze({ easy: EASY, normal: NORMAL, hard: HARD });

/** The most moves and push-backs a maze can have. One maze has both, so any demand up to them is met by some seed. */
export const MOST_MOVES = 74;
export const MOST_PUSH_BACKS = 27;

/** A difficulty the Maker may ask for: whole numbers, never below Easy, no upper limit. */
export function isAllowedDifficulty({ minMoves, minPushes }: Difficulty): boolean {
  return Number.isInteger(minMoves) && Number.isInteger(minPushes) && minMoves >= EASY.minMoves && minPushes >= EASY.minPushes;
}
