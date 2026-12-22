// Maze Design: turns a seed into the hidden maze the reference generator makes, and decides
// whether it is acceptable. Pure: no page, no geometry. Must match the reference exactly
// (same random stream, same order of random calls), which the golden mazes prove.

/** A position in the maze: column (0 = left as you look at the front) and row (0 = the start row). */
export type Cell = readonly [col: number, row: number];

export interface MazeStats {
  moves: number;
  pushes: number;
  turns: number;
  deadEnds: number;
}

/** A maze laid out for a seed, accepted or not. */
export interface LaidOutMaze {
  seed: number;
  exitCol: number;
  route: Cell[];
  moveSequence: string;
  stats: MazeStats;
  firstPull: boolean;
  isOpen(a: Cell, b: Cell): boolean;
}

/** An accepted maze: a typed seed's maze, or a picked maze that met the difficulty (and the first pull, if asked). */
export type AcceptedMaze = LaidOutMaze;

export interface Difficulty {
  minMoves: number;
  minPushes: number;
}

/** Why the gate turns a maze away. */
type RejectReason = 'too-easy' | 'no-first-pull';

/**
 * Maze Accepted: the typed seed, or the seed a pick by difficulty settled on. `firstPullRequired` says whether the
 * drawer must pass First pull clear: only for a pick that asked for a first pull.
 */
export interface MazeAccepted {
  kind: 'accepted';
  seedUsed: number;
  firstPullRequired: boolean;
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
/** No Seed Fits: every seed was tried (or none could reach the demand) and none met it. */
export interface NoSeedFits {
  kind: 'no-seed-fits';
  difficulty: Difficulty;
  firstPull: boolean;
}
export type MazeOutcome = MazeAccepted | InvalidSeed | InvalidDifficulty | NoSeedFits;

/** A maze request: a typed seed used as it is, or a pick by difficulty that tries every seed once from `start`. */
export type MazeRequest =
  | { by: 'seed'; seed: number }
  | { by: 'difficulty'; start: number; difficulty: Difficulty; firstPull: boolean };
export interface MazeRequestOptions {
  /** Called with each seed tried, before it is laid out (Seed Skipped progress). */
  onTry?: (seed: number) => void;
}

type Dir = readonly [dc: number, dr: number, letter: string];
type Openings = Uint8Array;

export const COLS = 5;
export const ROWS = 15;
export const MAX_SEED = 65535;
export const START: Cell = Object.freeze([2, 0] as const);
export const EASY: Readonly<Difficulty> = Object.freeze({ minMoves: 30, minPushes: 0 });
export const NORMAL: Readonly<Difficulty> = Object.freeze({ minMoves: 45, minPushes: 5 });
export const HARD: Readonly<Difficulty> = Object.freeze({ minMoves: 50, minPushes: 7 });
export type Preset = 'easy' | 'normal' | 'hard';
export const PRESETS: Readonly<Record<Preset, Readonly<Difficulty>>> = Object.freeze({ easy: EASY, normal: NORMAL, hard: HARD });
/** The most moves and push-backs any seed 0..65535 reaches (seeds 37204 and 18042): no seed can meet more. */
export const MOST_MOVES = 64;
export const MOST_PUSH_BACKS = 13;
const SEED_COUNT = MAX_SEED + 1;

const CELLS = COLS * ROWS;
const START_CELL = cellOf(START[0], START[1]);
// Neighbour order matters for the random calls: right, left, out (pull), in (push).
const DIRS: readonly Dir[] = [[1, 0, 'R'], [-1, 0, 'L'], [0, 1, 'O'], [0, -1, 'I']];
const EXIT_COLUMNS = [0, 1, 3, 4]; // never straight ahead

function cellOf(c: number, r: number): number {
  return r * COLS + c;
}
function onGrid(c: number, r: number): boolean {
  return c >= 0 && c < COLS && r >= 0 && r < ROWS;
}

/** mulberry32, bit-for-bit as in the reference. */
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
function generate(seed: number): { right: Openings; down: Openings } {
  const rnd = mulberry32(seed);
  const choice = <T>(arr: readonly T[]): T => arr[Math.floor(rnd() * arr.length)];
  const right = new Uint8Array(CELLS);
  const down = new Uint8Array(CELLS);
  const seen = new Uint8Array(CELLS);
  seen[START_CELL] = 1;
  const stack = [START_CELL];
  const nb: number[] = [];
  while (stack.length) {
    const cur = rnd() < 0.75 ? stack[stack.length - 1] : choice(stack);
    const c = cur % COLS;
    const r = (cur - c) / COLS;
    nb.length = 0;
    for (const [dc, dr] of DIRS) {
      const nc = c + dc;
      const nr = r + dr;
      if (onGrid(nc, nr) && !seen[cellOf(nc, nr)]) nb.push(cellOf(nc, nr));
    }
    if (!nb.length) {
      stack.splice(stack.indexOf(cur), 1);
      continue;
    }
    const n = choice(nb);
    seen[n] = 1;
    open(right, down, cur, n);
    stack.push(n);
  }
  return { right, down };
}

function open(right: Openings, down: Openings, a: number, b: number): void {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (hi - lo === 1) right[lo] = 1;
  else down[lo] = 1;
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

/** Unique route from START to `goal` (breadth-first search over openings). */
function solve(isOpen: (a: Cell, b: Cell) => boolean, goal: number): Cell[] {
  const prev = new Int16Array(CELLS).fill(-1);
  prev[START_CELL] = START_CELL;
  const queue = [START_CELL];
  for (let i = 0; i < queue.length; i++) {
    const x = queue[i];
    const c = x % COLS;
    const r = (x - c) / COLS;
    for (const [dc, dr] of DIRS) {
      const nc = c + dc;
      const nr = r + dr;
      if (!isOpen([c, r], [nc, nr])) continue;
      const n = cellOf(nc, nr);
      if (prev[n] === -1) {
        prev[n] = x;
        queue.push(n);
      }
    }
  }
  const route: Cell[] = [];
  for (let x = goal; ; x = prev[x]) {
    route.push([x % COLS, Math.floor(x / COLS)]);
    if (x === START_CELL) break;
  }
  return route.reverse();
}

function routeStats(isOpen: (a: Cell, b: Cell) => boolean, route: Cell[]): MazeStats {
  let pushes = 0;
  let turns = 0;
  for (let i = 1; i < route.length; i++) if (route[i][1] < route[i - 1][1]) pushes++;
  for (let i = 2; i < route.length; i++) {
    const [a, b, c] = [route[i - 2], route[i - 1], route[i]];
    if (b[0] - a[0] !== c[0] - b[0] || b[1] - a[1] !== c[1] - b[1]) turns++;
  }
  const [ec, er] = route[route.length - 1];
  let deadEnds = 0;
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      if ((c === START[0] && r === START[1]) || (c === ec && r === er)) continue;
      let openings = 0;
      for (const [dc, dr] of DIRS) if (isOpen([c, r], [c + dc, r + dr])) openings++;
      if (openings === 1) deadEnds++;
    }
  }
  return { moves: route.length - 1, pushes, turns, deadEnds };
}

function moveLetters(route: Cell[]): string {
  let s = '';
  for (let i = 1; i < route.length; i++) {
    const dc = route[i][0] - route[i - 1][0];
    const dr = route[i][1] - route[i - 1][1];
    // Each route step joins two neighbours (solve walks openings only), so it is always one of DIRS.
    s += DIRS.find(([x, y]) => x === dc && y === dr)![2];
  }
  return s;
}

/** Lay out the maze for a seed (assumed valid). Deterministic, identical to the reference. */
export function layOutMaze(seed: number): LaidOutMaze {
  const { right, down } = generate(seed);
  const isOpen = makeIsOpen(right, down);
  let best: { score: number; ec: number; route: Cell[]; stats: MazeStats } | null = null;
  for (const ec of EXIT_COLUMNS) {
    const route = solve(isOpen, cellOf(ec, ROWS - 1));
    const stats = routeStats(isOpen, route);
    const score = stats.moves + 3 * stats.pushes + stats.turns;
    if (!best || score > best.score) best = { score, ec, route, stats };
  }
  if (!best) throw new Error('no exit column'); // EXIT_COLUMNS is never empty
  return {
    seed,
    exitCol: best.ec,
    route: best.route,
    moveSequence: moveLetters(best.route),
    stats: best.stats,
    firstPull: isOpen(START, [START[0], START[1] + 1]),
    isOpen,
  };
}

/** Gate: difficulty first, then (unless not asked for) the first pull. */
export function judge(
  maze: LaidOutMaze,
  difficulty: Difficulty = NORMAL,
  { firstPull = true }: { firstPull?: boolean } = {},
): { accepted: true; reason: null } | { accepted: false; reason: RejectReason } {
  const { moves, pushes } = maze.stats;
  if (moves < difficulty.minMoves || pushes < difficulty.minPushes) {
    return { accepted: false, reason: 'too-easy' };
  }
  if (firstPull && !maze.firstPull) return { accepted: false, reason: 'no-first-pull' };
  return { accepted: true, reason: null };
}

/** A difficulty the Maker may ask for: whole numbers, never below Easy, no upper limit. */
export function isAllowedDifficulty({ minMoves, minPushes }: Difficulty): boolean {
  return Number.isInteger(minMoves) && Number.isInteger(minPushes) && minMoves >= EASY.minMoves && minPushes >= EASY.minPushes;
}

export function isValidSeed(seed: number): boolean {
  return Number.isInteger(seed) && seed >= 0 && seed <= MAX_SEED;
}

/**
 * One maze request. A typed seed is laid out as it is. A pick by difficulty tries start, start + 1, ..., wrapping
 * from 65535 to 0, each seed once, and takes the first that meets the difficulty (and has a first pull, if asked).
 */
export function requestMaze(request: MazeRequest, { onTry }: MazeRequestOptions = {}): MazeOutcome {
  if (request.by === 'seed') {
    const { seed } = request;
    if (!isValidSeed(seed)) return { kind: 'invalid-seed', seedEntered: seed };
    if (onTry) onTry(seed);
    return { kind: 'accepted', seedUsed: seed, firstPullRequired: false, maze: layOutMaze(seed) };
  }
  const { start, difficulty, firstPull } = request;
  if (!isValidSeed(start)) return { kind: 'invalid-seed', seedEntered: start };
  if (!isAllowedDifficulty(difficulty)) return { kind: 'invalid-difficulty', difficulty };
  const noneFits: NoSeedFits = { kind: 'no-seed-fits', difficulty, firstPull };
  if (difficulty.minMoves > MOST_MOVES || difficulty.minPushes > MOST_PUSH_BACKS) return noneFits;
  for (let i = 0; i < SEED_COUNT; i++) {
    const s = (start + i) % SEED_COUNT;
    if (onTry) onTry(s);
    const maze = layOutMaze(s);
    if (judge(maze, difficulty, { firstPull }).accepted) {
      return { kind: 'accepted', seedUsed: s, firstPullRequired: firstPull, maze };
    }
  }
  return noneFits;
}
