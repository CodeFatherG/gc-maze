// Maze Design: turns a seed into its hidden maze, and picks a seed for a difficulty. Pure: no page, no geometry.
// The same seed must give the same maze everywhere and for good, since Makers note seeds to print a maze again.
// docs/maze-algorithm.md explains the algorithm; a change that changes any maze must update it.
import { CELLS, COLS, EXIT_COLUMNS, MAX_SEED, ROWS, START_CELL, cellOf, onGrid, type Cell } from './grid.ts';
import { DEEP, fits, isAllowedDifficulty, noSeedFits, qualityFor, type Difficulty, type NoSeedFits } from './difficulty.ts';
import { countRoutes, drawRoute, routeTables } from './routes.ts';
import { SEED_COUNT, movesFor } from './seed-numbers.ts';

export { COLS, MAX_SEED, ROWS, START, type Cell } from './grid.ts';
export {
  FEWEST_MOVES, MOST_MOVES, PRESETS, isAllowedDifficulty, noSeedFits, rangeOf, type Difficulty, type Meaning, type NoSeedFits,
  type Preset,
} from './difficulty.ts';

export interface MazeStats {
  /** Slides in one direction, however far each goes. */
  moves: number;
  /** The moves that push the drawer back in. */
  pushes: number;
  /** Positions on the route with a wrong way to go. */
  wrongTurns: number;
  /** Positions with one opening, not counting the start and the exit. */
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

/** An accepted maze: a typed seed's maze, or a picked maze that fits the difficulty. */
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
/** The moves asked for are below the fewest any maze has, or not a whole number. */
export interface InvalidDifficulty {
  kind: 'invalid-difficulty';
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

/** Open the route, then dig false paths off it until every position can be reached: first the planned ones, then the rest. */
function growMaze(rnd: () => number, route: readonly number[], planned: number): Maze {
  const maze = { right: new Uint8Array(CELLS), down: new Uint8Array(CELLS) };
  const seen = new Uint8Array(CELLS);
  route.forEach((cell, i) => {
    seen[cell] = 1;
    if (i > 0) open(maze, route[i - 1], cell);
  });
  /** The ends still being dug, newest last. */
  const digging: number[] = [];
  const dig = (from: number): boolean => {
    const free = NEIGHBOURS[from].filter((cell) => !seen[cell]);
    if (!free.length) return false;
    const cell = free[Math.floor(rnd() * free.length)];
    seen[cell] = 1;
    open(maze, from, cell);
    digging.push(cell);
    return true;
  };
  // Always from the newest end, so false paths run deep instead of stopping after a step.
  const digOn = () => { while (digging.length) if (!dig(digging[digging.length - 1])) digging.pop(); };

  // Shuffled, so false paths don't gather at one end. The start and the exit come last, for pockets only they reach.
  const places = route.slice(1, -1);
  for (let i = places.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [places[i], places[j]] = [places[j], places[i]];
  }
  let left = planned;
  for (const place of places) if (left > 0 && dig(place)) left--;
  digOn();
  for (const place of [...places, route[route.length - 1], START_CELL]) while (dig(place)) digOn();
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

/** The way to an exit: its moves, its push-backs and the longest slide, in positions. */
function countMoves(before: Int16Array, exitCol: number): { moves: number; pushes: number; longest: number } {
  let [moves, pushes, longest, slide, stepAfter] = [0, 0, 0, 0, 0];
  for (let cell = cellOf(exitCol, ROWS - 1); cell !== START_CELL; cell = before[cell]) {
    const step = cell - before[cell];
    if (step !== stepAfter) {
      moves++;
      if (step === -COLS) pushes++;
      slide = 0;
    }
    longest = Math.max(longest, ++slide);
    stepAfter = step;
  }
  return { moves, pushes, longest };
}

/** The exit with the most moves and push-backs together wins; a tie goes to the lowest column. */
function bestExit(before: Int16Array): number {
  const score = (exitCol: number) => {
    const { moves, pushes } = countMoves(before, exitCol);
    return moves + pushes;
  };
  return EXIT_COLUMNS.reduce((best, exitCol) => (score(exitCol) > score(best) ? exitCol : best));
}

/**
 * How far a player can go wrong at each place on the route that has a wrong way: its longest false path, in positions.
 * The exit doesn't count: the drawer is out by then, so a wrong way there never misleads anyone.
 */
function wrongTurnDepths(maze: Maze, route: readonly number[]): number[] {
  const onRoute = new Set(route);
  const ways = (cell: number, from: number) => NEIGHBOURS[cell].filter((next) => next !== from && isJoined(maze, cell, next));
  const depth = (cell: number, from: number): number => 1 + Math.max(0, ...ways(cell, from).map((next) => depth(next, cell)));
  return route.slice(0, -1)
    .map((place) => Math.max(0, ...ways(place, -1).filter((next) => !onRoute.has(next)).map((next) => depth(next, place))))
    .filter((deepest) => deepest > 0);
}

function countDeadEnds(maze: Maze, end: number): number {
  let deadEnds = 0;
  for (let cell = 0; cell < CELLS; cell++) {
    if (cell === START_CELL || cell === end) continue;
    if (NEIGHBOURS[cell].filter((next) => isJoined(maze, cell, next)).length === 1) deadEnds++;
  }
  return deadEnds;
}

/** A maze's route is one of at least this many of its length, so hardly any two seeds share their way out. */
const ENOUGH_ROUTES = 100_000;
/** How many steps longer than the shortest such length a route may be. More would only make its slides longer. */
const SPARE_STEPS = 2;

/** The lengths, in steps, that a route with this many moves is drawn from. */
function routeLengths(moves: number): number[] {
  const routes = (steps: number) => countRoutes(steps, moves - 1).reduce((a, b) => a + b, 0);
  let shortest = moves;
  while (routes(shortest) < ENOUGH_ROUTES) shortest++;
  return Array.from({ length: SPARE_STEPS + 1 }, (_, i) => shortest + i).filter((steps) => routes(steps) >= ENOUGH_ROUTES);
}

/** Far more than any seed needs (194), so a fault in the algorithm ends in an error, not an endless run. */
const MOST_ATTEMPTS = 20000;

/** The maze for a seed (assumed valid). */
export function layOutMaze(seed: number): LaidOutMaze {
  const moves = movesFor(seed);
  const quality = qualityFor(moves);
  const rnd = mulberry32(seed); // runs on through every attempt
  const lengths = routeLengths(moves);
  const steps = lengths[Math.floor(rnd() * lengths.length)];
  for (let attempt = 0; attempt < MOST_ATTEMPTS; attempt++) {
    const route = drawRoute(rnd, steps, moves - 1);
    const maze = growMaze(rnd, route, quality.planned);
    const end = route[route.length - 1];
    const exitCol = end % COLS;
    const before = waysOut(maze);
    // A false path may lead to another exit that scores higher; then the route drawn isn't the one that counts.
    if (bestExit(before) !== exitCol) continue;
    const { pushes, longest } = countMoves(before, exitCol);
    if (longest > quality.longestSlide) continue;
    const depths = wrongTurnDepths(maze, route);
    if (depths.length < quality.wrongTurns || depths.filter((depth) => depth >= DEEP).length < quality.deepWrongTurns) continue;
    return {
      seed,
      exitCol,
      route: route.map((cell): Cell => [cell % COLS, Math.floor(cell / COLS)]),
      moveSequence: route.slice(1).map((cell, i) => LETTERS[cell - route[i]]).join(''),
      stats: { moves, pushes, wrongTurns: depths.length, deadEnds: countDeadEnds(maze, end) },
      isOpen: makeIsOpen(maze.right, maze.down),
    };
  }
  throw new Error(`seed ${seed} made no maze`);
}

/** Build everything mazes are made from, so the first maze is quick. Slow: for the maze worker only. */
export function prepareMazes(): void {
  routeTables();
}

export function isValidSeed(seed: number): boolean {
  return Number.isInteger(seed) && seed >= 0 && seed <= MAX_SEED;
}

/**
 * One maze request. A typed seed is laid out as it is. A pick by difficulty goes through the seeds from `start`, wrapping
 * from 65535 to 0, and takes the first whose maze fits the difficulty; only that maze is made.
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
  const none = noSeedFits(difficulty);
  if (none) return none;
  for (let i = 0; i < SEED_COUNT; i++) {
    const seed = (start + i) % SEED_COUNT;
    if (fits(movesFor(seed), difficulty)) return { kind: 'accepted', seedUsed: seed, maze: layOutMaze(seed) };
  }
  throw new Error(`no seed has moves that fit ${JSON.stringify(difficulty)}`);
}
