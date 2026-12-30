// Maze Design: turns a seed into its hidden maze, and picks a seed for a level. Pure: no page, no geometry.
// The same seed must give the same maze everywhere and for good, since Makers note seeds to print a maze again.
// docs/maze-algorithm.md explains the algorithm; a change that changes any maze must update it.
import { DEFAULT_KIND, GRIDS, MAX_SEED, cellOf, onGrid, type Cell, type Grid, type MazeKind } from './grid.ts';
import { makeGrower, stepsOn, OUT, RIGHT, type GrownMaze } from './grow.ts';
import { LEVELS, SEED_COUNT, difficultyOf, isLevel, type Difficulty, type Level } from './levels.ts';
import { makeMeasure, suits } from './measure.ts';

export { DEFAULT_KIND, GRIDS, MAX_SEED, MAZE_KINDS, type Cell, type Grid, type MazeKind } from './grid.ts';
export { LEVELS, difficultyName, difficultyOf, levelName, shortDifficultyName, type Difficulty, type Level } from './levels.ts';

export interface MazeStats {
  /** Slides in one direction, however far each goes. */
  moves: number;
  /** The moves that push the drawer back in. */
  pushes: number;
  /** Slides in the false paths that go straight on where the way out turns. */
  wrongSlides: number;
}

/** The maze laid out for a seed. Its route always starts with a pull. Columns and letters say where the drawer is and goes. */
export interface LaidOutMaze {
  seed: number;
  mazeKind: MazeKind;
  difficulty: Difficulty;
  /** Which of the seed's tries made this maze, from 0. */
  attempt: number;
  exitCol: number;
  route: Cell[];
  moveSequence: string;
  stats: MazeStats;
  isOpen(a: Cell, b: Cell): boolean;
}

/** An accepted maze: a typed seed's maze, or one picked for its level. */
export type AcceptedMaze = LaidOutMaze;

/** Maze Accepted: the typed seed, or the seed a pick by level settled on. */
export interface MazeAccepted {
  kind: 'accepted';
  seedUsed: number;
  maze: AcceptedMaze;
}
/** The seed (or a pick's start) is not a whole number in range. The page's own check reports the text the Maker typed. */
export interface InvalidSeed {
  kind: 'invalid-seed';
  seedEntered: number | string;
}
export type MazeOutcome = MazeAccepted | InvalidSeed;

/**
 * A maze request: a typed seed used as it is, or a pick by level that takes the first seed of that level from `start`.
 * The maze is sparse unless `mazeKind` says otherwise.
 */
export type MazeRequest =
  | { by: 'seed'; seed: number; mazeKind?: MazeKind }
  | { by: 'level'; start: number; level: Level; mazeKind?: MazeKind };

/** What makes mazes of one kind. It is kept, as each maze reuses the last one's memory. */
interface Workshop {
  grow: ReturnType<typeof makeGrower>;
  measure: ReturnType<typeof makeMeasure>;
}
const workshops: Partial<Record<MazeKind, Workshop>> = {};
const workshopFor = (mazeKind: MazeKind): Workshop =>
  (workshops[mazeKind] ??= { grow: makeGrower(GRIDS[mazeKind]), measure: makeMeasure(GRIDS[mazeKind]) });

/** The letter for how the drawer moves, by the pin's direction: the pin stands still, so its path goes left when the drawer goes right. */
const DRAWER_LETTERS = ['O', 'L', 'I', 'R'];

/** Far more than any seed needs (68,959), so a fault in the algorithm ends in an error, not an endless run. */
const MOST_ATTEMPTS = 1_000_000;

/** The maze of one kind for a seed (assumed valid): the first of its tries that suits its difficulty. */
export function layOutMaze(seed: number, mazeKind: MazeKind = DEFAULT_KIND): LaidOutMaze {
  const { grow, measure } = workshopFor(mazeKind);
  const difficulty = difficultyOf(seed, mazeKind);
  for (let attempt = 0; attempt < MOST_ATTEMPTS; attempt++) {
    const grown = grow(seed, attempt);
    const shape = measure(grown);
    if (!suits(shape, difficulty.dial, attempt)) continue;
    const { route, moveSequence } = wayOut(GRIDS[mazeKind], grown);
    return {
      seed,
      mazeKind,
      difficulty,
      attempt,
      exitCol: route[route.length - 1][0],
      route,
      moveSequence,
      stats: { moves: slidesIn(moveSequence), pushes: shape.pushes, wrongSlides: shape.wrongSlides },
      isOpen: makeIsOpen(GRIDS[mazeKind], grown),
    };
  }
  throw new Error(`seed ${seed} made no ${mazeKind} maze`);
}

/** The pull that takes the drawer out is not in the sequence, so it isn't counted here. */
const slidesIn = (moveSequence: string): number => moveSequence.match(/O+|I+|L+|R+/g)!.length; // a way out has at least one step

/** The way out as the drawer goes it, from the start to the exit. */
function wayOut(grid: Grid, { reachedBy, exit }: GrownMaze): { route: Cell[]; moveSequence: string } {
  const { cols, start: [startCol] } = grid;
  const steps = stepsOn(grid);
  const drawerAt = (p: number): Cell => [cols - 1 - (p % cols), Math.floor(p / cols)];
  const route = [drawerAt(exit)];
  let moveSequence = '';
  for (let p = exit; p !== startCol; ) {
    const direction = reachedBy[p];
    p -= steps[direction];
    route.unshift(drawerAt(p));
    moveSequence = DRAWER_LETTERS[direction] + moveSequence;
  }
  return { route, moveSequence };
}

/** Says whether the drawer can go between two neighbouring places. It keeps its own copy: the next maze overwrites the grown one. */
function makeIsOpen(grid: Grid, grown: GrownMaze): (a: Cell, b: Cell) => boolean {
  const open = grown.open.slice();
  const pinAt = (c: number, r: number) => cellOf(grid, grid.cols - 1 - c, r);
  return function isOpen([ac, ar]: Cell, [bc, br]: Cell): boolean {
    if (!onGrid(grid, ac, ar) || !onGrid(grid, bc, br)) return false;
    // The pin goes right from the place where the drawer is further right.
    if (ar === br && Math.abs(ac - bc) === 1) return ((open[pinAt(Math.max(ac, bc), ar)] >> RIGHT) & 1) === 1;
    if (ac === bc && Math.abs(ar - br) === 1) return ((open[pinAt(ac, Math.min(ar, br))] >> OUT) & 1) === 1;
    return false;
  };
}

export function isValidSeed(seed: number): boolean {
  return Number.isInteger(seed) && seed >= 0 && seed <= MAX_SEED;
}

/**
 * One maze request. A typed seed is laid out as it is. A pick by level goes through the seeds from `start`, wrapping from
 * 65535 to 0, and takes the first of that level; only that maze is made.
 */
export function requestMaze(request: MazeRequest): MazeOutcome {
  const { mazeKind = DEFAULT_KIND } = request;
  if (request.by === 'seed') {
    const { seed } = request;
    if (!isValidSeed(seed)) return { kind: 'invalid-seed', seedEntered: seed };
    return { kind: 'accepted', seedUsed: seed, maze: layOutMaze(seed, mazeKind) };
  }
  const { start, level } = request;
  if (!isValidSeed(start)) return { kind: 'invalid-seed', seedEntered: start };
  // The page offers only the levels a kind has, so this is a fault in the site, not something to tell the Maker.
  if (!LEVELS[mazeKind].includes(level)) throw new Error(`a ${mazeKind} maze can't be ${level}`);
  let seed = start;
  while (!isLevel(difficultyOf(seed, mazeKind), level)) seed = (seed + 1) % SEED_COUNT;
  return { kind: 'accepted', seedUsed: seed, maze: layOutMaze(seed, mazeKind) };
}
