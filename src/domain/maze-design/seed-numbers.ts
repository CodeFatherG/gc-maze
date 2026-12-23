// Maze Design: gives every seed the moves its maze has. Numbers close to a preset get the most seeds; every other number
// gets some. docs/maze-algorithm.md explains how; a change here changes mazes and must update it.
import { FEWEST_MOVES, MOST_MOVES, PRESETS } from './difficulty.ts';
import { MAX_SEED } from './grid.ts';

/** A number of moves, and how many seeds make a maze with it. */
export interface SeedShare {
  moves: number;
  seeds: number;
}

export const SEED_COUNT = MAX_SEED + 1;
/** The seeds every number of moves gets. */
const FEWEST_SEEDS = 1000;
/** Seeds are spread over the numbers by this step. It is odd, so stepping through 65536 slots reaches each one once. */
const SPREAD = 40503;

// Kept apart from what "close to" means to a Maker (difficulty.ts): that may change, but a seed's maze must not.
const isPopular = (moves: number): boolean => Object.values(PRESETS).some((preset) => Math.abs(moves - preset) <= 2);

function shareSeeds(): SeedShare[] {
  const shares = Array.from({ length: MOST_MOVES - FEWEST_MOVES + 1 }, (_, i) => ({ moves: FEWEST_MOVES + i, seeds: FEWEST_SEEDS }));
  const popular = shares.filter(({ moves }) => isPopular(moves));
  const spare = SEED_COUNT - FEWEST_SEEDS * shares.length;
  popular.forEach((share, i) => { share.seeds += Math.floor(spare / popular.length) + (i < spare % popular.length ? 1 : 0); });
  return shares;
}

/** Every number of moves a maze can have, fewest first, with its number of seeds. */
export const SEED_SHARES: readonly Readonly<SeedShare>[] = shareSeeds();

/** The moves for each slot, built on first use. */
let slots: number[] | null = null;

/** The moves of a seed's maze, without making the maze. */
export function movesFor(seed: number): number {
  slots ??= SEED_SHARES.flatMap(({ moves, seeds }) => new Array<number>(seeds).fill(moves));
  return slots[(seed * SPREAD) % SEED_COUNT];
}
