// Maze Design: turns a seed into its hidden maze, and picks a seed for a difficulty. Pure: no page, no geometry.
// The same seed must give the same maze everywhere and for good, since Makers note seeds to print a maze again.
// docs/maze-algorithm.md explains the algorithm; a change that changes any maze must update it.
import { DEFAULT_KIND, GRIDS, MAX_SEED, cellOf, onGrid, type Cell, type Grid, type MazeKind } from './grid.ts';
import { DEEP, fits, isAllowedDifficulty, noSeedFits, qualityFor, type Difficulty, type NoSeedFits } from './difficulty.ts';
import { drawDenseRoute } from './dense-routes.ts';
import { countRoutes, drawRoute, routeTables } from './routes.ts';
import { SEED_COUNT, movesFor } from './seed-numbers.ts';

export { DEFAULT_KIND, GRIDS, MAX_SEED, MAZE_KINDS, type Cell, type Grid, type MazeKind } from './grid.ts';
export {
  DIFFICULTIES, isAllowedDifficulty, noSeedFits, rangeOf, type Difficulty, type DifficultyRange, type Meaning, type NoSeedFits,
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
  mazeKind: MazeKind;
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
  mazeKind: MazeKind;
}
export type MazeOutcome = MazeAccepted | InvalidSeed | InvalidDifficulty | NoSeedFits;

/**
 * A maze request: a typed seed used as it is, or a pick by difficulty that takes the first fitting seed from
 * `start`. The maze is sparse unless `mazeKind` says otherwise.
 */
export type MazeRequest =
  | { by: 'seed'; seed: number; mazeKind?: MazeKind }
  | { by: 'difficulty'; start: number; difficulty: Difficulty; mazeKind?: MazeKind };

type Openings = Uint8Array;

/** The letter for one step: right, left, out (pull) or in (push). */
const letterOf = (step: number, cols: number): string => ({ 1: 'R', [-1]: 'L', [cols]: 'O' })[step] ?? 'I';

/** A grid with what the steps below look up in it, worked out once. */
interface Board {
  grid: Grid;
  cells: number;
  start: number;
  /** Each cell's neighbours, right, left, out (pull), in (push): the order matters for the random calls. */
  neighbours: ReadonlyArray<readonly number[]>;
}
function makeBoard(grid: Grid): Board {
  const { cols, rows, start: [startCol, startRow] } = grid;
  const cells = cols * rows;
  const neighbours = Array.from({ length: cells }, (_, cell) => {
    const c = cell % cols;
    const r = (cell - c) / cols;
    return [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]]
      .filter(([nc, nr]) => onGrid(grid, nc, nr)).map(([nc, nr]) => cellOf(grid, nc, nr));
  });
  return { grid, cells, start: cellOf(grid, startCol, startRow), neighbours };
}
const boards: Partial<Record<MazeKind, Board>> = {};
const boardFor = (mazeKind: MazeKind): Board => (boards[mazeKind] ??= makeBoard(GRIDS[mazeKind]));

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
function growMaze({ cells, start, neighbours }: Board, rnd: () => number, route: readonly number[], planned: number): Maze {
  const maze = { right: new Uint8Array(cells), down: new Uint8Array(cells) };
  const seen = new Uint8Array(cells);
  route.forEach((cell, i) => {
    seen[cell] = 1;
    if (i > 0) open(maze, route[i - 1], cell);
  });
  /** The ends still being dug, newest last. */
  const digging: number[] = [];
  const dig = (from: number): boolean => {
    const free = neighbours[from].filter((cell) => !seen[cell]);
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
  for (const place of [...places, route[route.length - 1], start]) while (dig(place)) digOn();
  return maze;
}

function makeIsOpen(grid: Grid, { right, down }: Maze): (a: Cell, b: Cell) => boolean {
  return function isOpen(a: Cell, b: Cell): boolean {
    const [ac, ar] = a;
    const [bc, br] = b;
    if (!onGrid(grid, ac, ar) || !onGrid(grid, bc, br)) return false;
    if (ar === br && Math.abs(ac - bc) === 1) return right[cellOf(grid, Math.min(ac, bc), ar)] === 1;
    if (ac === bc && Math.abs(ar - br) === 1) return down[cellOf(grid, ac, Math.min(ar, br))] === 1;
    return false;
  };
}

/** The way from the start to every cell: the cell before it. The start comes before itself. */
function waysOut({ cells, start, neighbours }: Board, maze: Maze): Int16Array {
  const before = new Int16Array(cells).fill(-1);
  before[start] = start;
  const queue = [start];
  for (const from of queue) {
    for (const cell of neighbours[from]) {
      if (before[cell] !== -1 || !isJoined(maze, from, cell)) continue;
      before[cell] = from;
      queue.push(cell);
    }
  }
  return before;
}

/** The way to an exit: its moves, its push-backs and the longest slide, in positions. */
function countMoves({ grid, start }: Board, before: Int16Array, exitCol: number): { moves: number; pushes: number; longest: number } {
  let [moves, pushes, longest, slide, stepAfter] = [0, 0, 0, 0, 0];
  for (let cell = cellOf(grid, exitCol, grid.rows - 1); cell !== start; cell = before[cell]) {
    const step = cell - before[cell];
    if (step !== stepAfter) {
      moves++;
      if (step === -grid.cols) pushes++;
      slide = 0;
    }
    longest = Math.max(longest, ++slide);
    stepAfter = step;
  }
  return { moves, pushes, longest };
}

/** The exit with the most moves and push-backs together wins; a tie goes to the lowest column. */
function bestExit(board: Board, before: Int16Array): number {
  const score = (exitCol: number) => {
    const { moves, pushes } = countMoves(board, before, exitCol);
    return moves + pushes;
  };
  return board.grid.exitColumns.reduce((best, exitCol) => (score(exitCol) > score(best) ? exitCol : best));
}

/**
 * How far a player can go wrong at each place on the route that has a wrong way: its longest false path, in positions.
 * The exit doesn't count: the drawer is out by then, so a wrong way there never misleads anyone.
 */
function wrongTurnDepths({ neighbours }: Board, maze: Maze, route: readonly number[]): number[] {
  const onRoute = new Set(route);
  const ways = (cell: number, from: number) => neighbours[cell].filter((next) => next !== from && isJoined(maze, cell, next));
  const depth = (cell: number, from: number): number => 1 + Math.max(0, ...ways(cell, from).map((next) => depth(next, cell)));
  return route.slice(0, -1)
    .map((place) => Math.max(0, ...ways(place, -1).filter((next) => !onRoute.has(next)).map((next) => depth(next, place))))
    .filter((deepest) => deepest > 0);
}

function countDeadEnds({ cells, start, neighbours }: Board, maze: Maze, end: number): number {
  let deadEnds = 0;
  for (let cell = 0; cell < cells; cell++) {
    if (cell === start || cell === end) continue;
    if (neighbours[cell].filter((next) => isJoined(maze, cell, next)).length === 1) deadEnds++;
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

/** Draws the routes of one sparse seed's maze: all have the same length, picked at random first. */
function sparseRoutes(rnd: () => number, moves: number): () => number[] {
  const lengths = routeLengths(moves);
  const steps = lengths[Math.floor(rnd() * lengths.length)];
  return () => drawRoute(rnd, steps, moves - 1);
}

/** Far more than any seed needs (194), so a fault in the algorithm ends in an error, not an endless run. */
const MOST_ATTEMPTS = 20000;

/** The maze of one kind for a seed (assumed valid). */
export function layOutMaze(seed: number, mazeKind: MazeKind = DEFAULT_KIND): LaidOutMaze {
  const board = boardFor(mazeKind);
  const { cols } = board.grid;
  const moves = movesFor(seed, mazeKind);
  const quality = qualityFor(moves, mazeKind);
  const rnd = mulberry32(seed); // runs on through every attempt
  const nextRoute = mazeKind === 'dense' ? () => drawDenseRoute(rnd, moves) : sparseRoutes(rnd, moves);
  for (let attempt = 0; attempt < MOST_ATTEMPTS; attempt++) {
    const route = nextRoute();
    const maze = growMaze(board, rnd, route, quality.planned);
    const end = route[route.length - 1];
    const exitCol = end % cols;
    const before = waysOut(board, maze);
    // A false path may lead to another exit that scores higher; then the route drawn isn't the one that counts.
    if (bestExit(board, before) !== exitCol) continue;
    const { pushes, longest } = countMoves(board, before, exitCol);
    if (longest > quality.longestSlide) continue;
    const depths = wrongTurnDepths(board, maze, route);
    if (depths.length < quality.wrongTurns || depths.filter((depth) => depth >= DEEP).length < quality.deepWrongTurns) continue;
    return {
      seed,
      mazeKind,
      exitCol,
      route: route.map((cell): Cell => [cell % cols, Math.floor(cell / cols)]),
      moveSequence: route.slice(1).map((cell, i) => letterOf(cell - route[i], cols)).join(''),
      stats: { moves, pushes, wrongTurns: depths.length, deadEnds: countDeadEnds(board, maze, end) },
      isOpen: makeIsOpen(board.grid, maze),
    };
  }
  throw new Error(`seed ${seed} made no ${mazeKind} maze`);
}

/**
 * Build everything sparse mazes are made from, so the first one is quick. Slow: for the maze worker only. What dense mazes
 * need is built with the first of them.
 */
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
  const { mazeKind = DEFAULT_KIND } = request;
  if (request.by === 'seed') {
    const { seed } = request;
    if (!isValidSeed(seed)) return { kind: 'invalid-seed', seedEntered: seed };
    return { kind: 'accepted', seedUsed: seed, maze: layOutMaze(seed, mazeKind) };
  }
  const { start, difficulty } = request;
  if (!isValidSeed(start)) return { kind: 'invalid-seed', seedEntered: start };
  if (!isAllowedDifficulty(difficulty, mazeKind)) return { kind: 'invalid-difficulty', difficulty, mazeKind };
  const none = noSeedFits(difficulty, mazeKind);
  if (none) return none;
  for (let i = 0; i < SEED_COUNT; i++) {
    const seed = (start + i) % SEED_COUNT;
    if (fits(movesFor(seed, mazeKind), difficulty)) return { kind: 'accepted', seedUsed: seed, maze: layOutMaze(seed, mazeKind) };
  }
  throw new Error(`no ${mazeKind} seed has moves that fit ${JSON.stringify(difficulty)}`);
}
