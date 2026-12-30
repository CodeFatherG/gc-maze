// Maze Design: how hard a seed's maze is. The seed alone decides it, so the page can say so before any maze is made: this
// file must not import the code that makes mazes. docs/maze-algorithm.md explains the numbers.
import { DEFAULT_KIND, MAX_SEED, MAZE_KINDS, type MazeKind } from './grid.ts';

/** What the Maker chooses. A level is equally hard in both kinds of maze; only a dense one has room for Expert. */
export type Level = 'easy' | 'normal' | 'hard' | 'expert';
export const LEVELS: Readonly<Record<MazeKind, readonly Level[]>> = Object.freeze({
  sparse: Object.freeze(['easy', 'normal', 'hard'] as const),
  dense: Object.freeze(['easy', 'normal', 'hard', 'expert'] as const),
});
const LEVEL_NAMES: Readonly<Record<Level, string>> = { easy: 'Easy', normal: 'Normal', hard: 'Hard', expert: 'Expert' };

/** How hard a maze is: about how many slides a player needs to get out blind, and the level or the two levels it lies between. */
export interface Difficulty {
  readonly dial: number;
  readonly levels: readonly [Level] | readonly [below: Level, above: Level];
}

const LEVEL_DIALS: Readonly<Record<Level, number>> = { easy: 40, normal: 100, hard: 160, expert: 280 };
const EASIEST = LEVEL_DIALS.easy;
export const DIAL_STEP = 20;
/** Which step of the dial a difficulty is on, from 0 for Easy. */
export const dialStep = (dial: number): number => (dial - EASIEST) / DIAL_STEP;

export const SEED_COUNT = MAX_SEED + 1;
/** The seeds shared out among all difficulties between levels. The levels share the rest. */
const SEEDS_BETWEEN_LEVELS = 16384;
/** Spreads neighbouring seeds over the difficulties. It is odd, so every seed gets a slot of its own. */
const SPREAD = 40503;

/** Every difficulty of a kind, easiest first, each with the end of its run of slots. Both kinds divide evenly. */
function slotsOf(mazeKind: MazeKind): Array<{ difficulty: Difficulty; end: number }> {
  const levels = LEVELS[mazeKind];
  const hardest = LEVEL_DIALS[levels[levels.length - 1]];
  const between = dialStep(hardest) + 1 - levels.length;
  const seedsBetween = Math.floor(SEEDS_BETWEEN_LEVELS / between);
  const seedsPerLevel = (SEED_COUNT - between * seedsBetween) / levels.length;
  let end = 0;
  return Array.from({ length: dialStep(hardest) + 1 }, (_, i) => {
    const dial = EASIEST + i * DIAL_STEP;
    const above = levels.findIndex((level) => LEVEL_DIALS[level] >= dial);
    const isLevel = LEVEL_DIALS[levels[above]] === dial;
    end += isLevel ? seedsPerLevel : seedsBetween;
    return { difficulty: { dial, levels: isLevel ? [levels[above]] : [levels[above - 1], levels[above]] }, end };
  });
}
const SLOTS = Object.fromEntries(MAZE_KINDS.map((kind) => [kind, slotsOf(kind)])) as Record<MazeKind, ReturnType<typeof slotsOf>>;

/** How hard a seed's maze is (the seed is assumed valid). */
export function difficultyOf(seed: number, mazeKind: MazeKind = DEFAULT_KIND): Difficulty {
  const slot = (seed * SPREAD) % SEED_COUNT;
  return SLOTS[mazeKind].find(({ end }) => slot < end)!.difficulty; // the last run ends after the last slot
}

export const isLevel = ({ levels }: Difficulty, level: Level): boolean => levels.length === 1 && levels[0] === level;

export const levelName = (level: Level): string => LEVEL_NAMES[level];

/** "Normal", or "Between Easy and Normal". */
export const difficultyName = ({ levels: [level, above] }: Difficulty): string =>
  above ? `Between ${levelName(level)} and ${levelName(above)}` : levelName(level);

/** "Normal", or "Easy to Normal": for where there is little room. */
export const shortDifficultyName = ({ levels }: Difficulty): string => levels.map(levelName).join(' to ');
