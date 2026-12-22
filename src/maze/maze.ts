// Maze Design: turns a seed into its hidden maze, and picks a seed for a difficulty. Pure: no page, no geometry.
// The same seed must give the same maze everywhere and for good, since Makers note seeds to print a maze again.
// docs/maze-algorithm.md explains the algorithm; a change that changes any maze must update it.
import { CELLS, COLS, EXIT_COLUMNS, MAX_SEED, ROWS, START_CELL, cellOf, onGrid, type Cell } from './grid.ts';
import { MOST_MOVES, MOST_PUSH_BACKS, isAllowedDifficulty, type Difficulty } from './difficulty.ts';
import { drawRoute } from './routes.ts';
import { SEED_COUNT, numbersFor } from './seed-numbers.ts';

export { COLS, MAX_SEED, ROWS, START, type Cell } from './grid.ts';
export {
  EASY, NORMAL, HARD, PRESETS, MOST_MOVES, MOST_PUSH_BACKS, isAllowedDifficulty, type Difficulty, type Preset,
} from './difficulty.ts';

export interface MazeStats {
  moves: number;
  pushes: number;
  turns: number;
  deadEnds: number;
}

/** The maze laid out for a seed. Its route always starts with a pull. */
export interface LaidOutMaze {
  seed: number;
  exitCol: number;
  route: Cell[];
  moveSequence: string;
  stats: MazeStats;
  isOpen(a: Cell, b: Cell): boolean;
}

/** An accepted maze: a typed seed's maze, or a picked maze that meets the difficulty. */
export type AcceptedMaze = LaidOutMaze;

/** Maze Accepted: the typed seed, or the seed a pick by difficulty settled on. */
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
/** The difficulty is below Easy or not whole numbers. */
export interface InvalidDifficulty {
  kind: 'invalid-difficulty';
  difficulty: Difficulty;
}
/** No Seed Fits: the demand is beyond the hardest maze there is. */
export interface NoSeedFits {
  kind: 'no-seed-fits';
  difficulty: Difficulty;
}
export type MazeOutcome = MazeAccepted | InvalidSeed | InvalidDifficulty | NoSeedFits;

/** A maze request: a typed seed used as it is, or a pick by difficulty that takes the first fitting seed from `start`. */
export type MazeRequest =
  | { by: 'seed'; seed: number }
  | { by: 'difficulty'; start: number; difficulty: Difficulty };

type Openings = Uint8Array;

const LETTERS: Readonly<Record<number, string>> = { 1: 'R', [-1]: 'L', [COLS]: 'O', [-COLS]: 'I' };

/** Each cell's neighbours, right, left, out (pull), in (push): the order matters for the random calls. */
const NEIGHBOURS: ReadonlyArray<readonly number[]> = Array.from({ length: CELLS }, (_, cell) => {
  const c = cell % COLS;
  const r = (cell - c) / COLS;
  return [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]].filter(([nc, nr]) => onGrid(nc, nr)).map(([nc, nr]) => cellOf(nc, nr));
});

/** The random numbers for a seed (mulberry32): the same in every browser. */
function mulberry32(seed: number): () => number {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Openings as two bit arrays: right[cell] (cell ↔ cell to its right) and down[cell]
 * (cell ↔ cell one row further out).
 */
interface Maze {
  right: Openings;
  down: Openings;
}
function open({ right, down }: Maze, a: number, b: number): void {
  (Math.abs(a - b) === 1 ? right : down)[Math.min(a, b)] = 1;
}
function isJoined({ right, down }: Maze, a: number, b: number): boolean {
  return (Math.abs(a - b) === 1 ? right : down)[Math.min(a, b)] === 1;
}

/** Open the route, then grow false paths off it until every position can be reached. */
function growMaze(rnd: () => number, route: readonly number[]): Maze {
  const maze = { right: new Uint8Array(CELLS), down: new Uint8Array(CELLS) };
  const seen = new Uint8Array(CELLS);
  route.forEach((cell, i) => {
    seen[cell] = 1;
    if (i > 0) open(maze, route[i - 1], cell);
  });
  // Shuffled, so false paths don't gather at the exit.
  const growing = [...route];
  for (let i = growing.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [growing[i], growing[j]] = [growing[j], growing[i]];
  }
  while (growing.length) {
    const from = rnd() < 0.75 ? growing[growing.length - 1] : growing[Math.floor(rnd() * growing.length)];
    const free = NEIGHBOURS[from].filter((cell) => !seen[cell]);
    if (!free.length) {
      growing.splice(growing.indexOf(from), 1);
      continue;
    }
    const cell = free[Math.floor(rnd() * free.length)];
    seen[cell] = 1;
    open(maze, from, cell);
    growing.push(cell);
  }
  return maze;
}

function makeIsOpen(right: Openings, down: Openings): (a: Cell, b: Cell) => boolean {
  return function isOpen(a: Cell, b: Cell): boolean {
    const [ac, ar] = a;
    const [bc, br] = b;
    if (!onGrid(ac, ar) || !onGrid(bc, br)) return false;
    if (ar === br && Math.abs(ac - bc) === 1) return right[cellOf(Math.min(ac, bc), ar)] === 1;
    if (ac === bc && Math.abs(ar - br) === 1) return down[cellOf(ac, Math.min(ar, br))] === 1;
    return false;
  };
}

/** The way from the start to every cell: the cell before it. The start comes before itself. */
function waysOut(maze: Maze): Int16Array {
  const before = new Int16Array(CELLS).fill(-1);
  before[START_CELL] = START_CELL;
  const queue = [START_CELL];
  for (const from of queue) {
    for (const cell of NEIGHBOURS[from]) {
      if (before[cell] !== -1 || !isJoined(maze, from, cell)) continue;
      before[cell] = from;
      queue.push(cell);
    }
  }
  return before;
}

/** Moves, push-backs and turns on the way to an exit. */
function countSteps(before: Int16Array, exitCol: number): Omit<MazeStats, 'deadEnds'> {
  let moves = 0;
  let pushes = 0;
  let turns = 0;
  let stepAfter = 0;
  for (let cell = cellOf(exitCol, ROWS - 1); cell !== START_CELL; cell = before[cell]) {
    const step = cell - before[cell];
    moves++;
    if (step === -COLS) pushes++;
    if (stepAfter && step !== stepAfter) turns++;
    stepAfter = step;
  }
  return { moves, pushes, turns };
}

/** The exit with the highest score wins; a tie goes to the lowest column. */
function bestExit(maze: Maze): number {
  const before = waysOut(maze);
  const score = (exitCol: number) => {
    const { moves, pushes, turns } = countSteps(before, exitCol);
    return moves + 3 * pushes + turns;
  };
  return EXIT_COLUMNS.reduce((best, exitCol) => (score(exitCol) > score(best) ? exitCol : best));
}

function countDeadEnds(maze: Maze, end: number): number {
  let deadEnds = 0;
  for (let cell = 0; cell < CELLS; cell++) {
    if (cell === START_CELL || cell === end) continue;
    if (NEIGHBOURS[cell].filter((next) => isJoined(maze, cell, next)).length === 1) deadEnds++;
  }
  return deadEnds;
}

/** Far more than any seed needs (37), so a fault in the algorithm ends in an error, not an endless run. */
const MOST_ATTEMPTS = 1000;

/** The maze for a seed (assumed valid). */
export function layOutMaze(seed: number): LaidOutMaze {
  const { moves, pushes } = numbersFor(seed);
  const rnd = mulberry32(seed); // runs on through every attempt
  for (let attempt = 0; attempt < MOST_ATTEMPTS; attempt++) {
    const route = drawRoute(rnd, moves, pushes);
    const maze = growMaze(rnd, route);
    const end = route[route.length - 1];
    const exitCol = end % COLS;
    // A false path may lead to another exit that scores higher; then the route drawn isn't the one that counts.
    if (bestExit(maze) !== exitCol) continue;
    return {
      seed,
      exitCol,
      route: route.map((cell): Cell => [cell % COLS, Math.floor(cell / COLS)]),
      moveSequence: route.slice(1).map((cell, i) => LETTERS[cell - route[i]]).join(''),
      stats: { ...countSteps(waysOut(maze), exitCol), deadEnds: countDeadEnds(maze, end) },
      isOpen: makeIsOpen(maze.right, maze.down),
    };
  }
  throw new Error(`seed ${seed} made no maze`);
}

/** Build everything mazes are made from, so the first maze is quick. Slow: for the maze worker only. */
export function prepareMazes(): void {
  numbersFor(0);
}

export function isValidSeed(seed: number): boolean {
  return Number.isInteger(seed) && seed >= 0 && seed <= MAX_SEED;
}

/**
 * One maze request. A typed seed is laid out as it is. A pick by difficulty goes through the seeds from `start`, wrapping
 * from 65535 to 0, and takes the first whose maze meets the difficulty; only that maze is made.
 */
export function requestMaze(request: MazeRequest): MazeOutcome {
  if (request.by === 'seed') {
    const { seed } = request;
    if (!isValidSeed(seed)) return { kind: 'invalid-seed', seedEntered: seed };
    return { kind: 'accepted', seedUsed: seed, maze: layOutMaze(seed) };
  }
  const { start, difficulty } = request;
  if (!isValidSeed(start)) return { kind: 'invalid-seed', seedEntered: start };
  if (!isAllowedDifficulty(difficulty)) return { kind: 'invalid-difficulty', difficulty };
  if (difficulty.minMoves <= MOST_MOVES && difficulty.minPushes <= MOST_PUSH_BACKS) {
    for (let i = 0; i < SEED_COUNT; i++) {
      const seed = (start + i) % SEED_COUNT;
      const { moves, pushes } = numbersFor(seed);
      if (moves >= difficulty.minMoves && pushes >= difficulty.minPushes) return { kind: 'accepted', seedUsed: seed, maze: layOutMaze(seed) };
    }
  }
  return { kind: 'no-seed-fits', difficulty };
}
