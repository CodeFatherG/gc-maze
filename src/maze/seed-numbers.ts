// Maze Design: gives every seed the moves and push-backs its maze has. Sizes close to a preset get the most seeds; every
// other possible size gets a few. docs/maze-algorithm.md explains how; a change here changes mazes and must update it.
import { EASY, MOST_MOVES, MOST_PUSH_BACKS, PRESETS, type Size } from './difficulty.ts';
import { MAX_SEED } from './grid.ts';
import { countRoutes } from './routes.ts';

/** A size of maze, and how many seeds make one. */
export interface SeedShare extends Size {
  seeds: number;
}

export const SEED_COUNT = MAX_SEED + 1;
/** The seeds every possible size gets. */
const FEWEST_SEEDS = 20;
/** Seeds are spread over the sizes by this step. It is odd, so stepping through 65536 slots reaches each one once. */
const SPREAD = 40503;

// Kept apart from what "close to" means to a Maker (difficulty.ts): that may change, but a seed's maze must not.
const isPopular = (moves: number, pushes: number): boolean =>
  Object.values(PRESETS).some((preset) => Math.abs(moves - preset.moves) <= 2 && Math.abs(pushes - preset.pushes) <= 1);

function share(): SeedShare[] {
  const shares: SeedShare[] = [];
  for (let moves = EASY.moves; moves <= MOST_MOVES; moves++) {
    for (let pushes = 0; pushes <= MOST_PUSH_BACKS; pushes++) {
      if (countRoutes(moves, pushes).some(Boolean)) shares.push({ moves, pushes, seeds: FEWEST_SEEDS });
    }
  }
  const popular = shares.filter(({ moves, pushes }) => isPopular(moves, pushes));
  const spare = SEED_COUNT - FEWEST_SEEDS * shares.length;
  const each = Math.floor(spare / popular.length);
  popular.forEach((size, i) => { size.seeds += each + (i < spare % popular.length ? 1 : 0); });
  return shares;
}

let built: { shares: readonly SeedShare[]; slots: readonly SeedShare[] } | null = null;
function tables() {
  if (!built) {
    const shares = share();
    built = { shares, slots: shares.flatMap((size) => new Array<SeedShare>(size.seeds).fill(size)) };
  }
  return built;
}

/** Every possible size of maze from Easy up, by moves then push-backs, with its number of seeds. */
export const seedShares = (): readonly SeedShare[] => tables().shares;

/** The moves and push-backs of a seed's maze, without making the maze. */
export const numbersFor = (seed: number): Readonly<Size> => tables().slots[(seed * SPREAD) % SEED_COUNT];
