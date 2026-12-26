// Maze Design: gives every seed the moves its maze has. Numbers close to a preset get the most seeds; every other number
// gets some. docs/maze-algorithm.md explains how; a change here changes mazes and must update it.
import { DIFFICULTIES } from './difficulty.ts';
import { DEFAULT_KIND, MAX_SEED, type MazeKind } from './grid.ts';

/** A number of moves, and how many seeds make a maze with it. */
export interface SeedShare {
  moves: number;
  seeds: number;
}

export const SEED_COUNT = MAX_SEED + 1;
/** The seeds every number of moves gets. Dense mazes have twice as many numbers to share them between. */
const FEWEST_SEEDS: Readonly<Record<MazeKind, number>> = { sparse: 1000, dense: 500 };
/** Seeds are spread over the numbers by this step. It is odd, so stepping through 65536 slots reaches each one once. */
const SPREAD = 40503;

// Kept apart from what "close to" means to a Maker (difficulty.ts): that may change, but a seed's maze must not.
const isPopular = (moves: number, presets: readonly number[]): boolean => presets.some((preset) => Math.abs(moves - preset) <= 2);

function shareSeeds(mazeKind: MazeKind): SeedShare[] {
  const { fewest, most, presets } = DIFFICULTIES[mazeKind];
  const seeds = FEWEST_SEEDS[mazeKind];
  const shares = Array.from({ length: most - fewest + 1 }, (_, i) => ({ moves: fewest + i, seeds }));
  const popular = shares.filter(({ moves }) => isPopular(moves, Object.values(presets)));
  const spare = SEED_COUNT - seeds * shares.length;
  popular.forEach((share, i) => { share.seeds += Math.floor(spare / popular.length) + (i < spare % popular.length ? 1 : 0); });
  return shares;
}

/** Every number of moves a maze of a kind can have, fewest first, with its number of seeds. */
export const SEED_SHARES: Readonly<Record<MazeKind, readonly Readonly<SeedShare>[]>> = {
  sparse: shareSeeds('sparse'),
  dense: shareSeeds('dense'),
};

/** The moves for each slot, built on first use. */
const slots: Partial<Record<MazeKind, number[]>> = {};

/** The moves of a seed's maze, without making the maze. */
export function movesFor(seed: number, mazeKind: MazeKind = DEFAULT_KIND): number {
  const row = (slots[mazeKind] ??= SEED_SHARES[mazeKind].flatMap(({ moves, seeds }) => new Array<number>(seeds).fill(moves)));
  return row[(seed * SPREAD) % SEED_COUNT];
}
