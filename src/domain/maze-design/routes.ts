// Maze Design: counts every route a maze could have, and draws one of them at random with an exact number of steps and
// corners. docs/maze-algorithm.md explains how; a change here that changes any maze must update it.
//
// Routes are counted a row at a time. All that has to be remembered between two rows is the crossing pattern: which
// columns the route crosses there, which way, and which crossings belong to the same piece of route. A pattern has one
// label per column:
//   0       not crossed
//   1       the piece that holds the start goes out here
//   2k      loop k (a piece joined up further in) comes back in here
//   2k + 1  loop k goes out again here
// Loops are numbered from 1 in the order they first appear from column 0.
import { CELLS, COLS, EXIT_COLUMNS, ROWS, START, START_CELL, cellOf } from './grid.ts';
import { MOST_MOVES } from './difficulty.ts';

type Pattern = readonly number[];
const OUT_FROM_START = 1;
const isOut = (label: number): boolean => (label & 1) === 1;
const isBack = (label: number): boolean => label > 0 && !isOut(label);
const loopOf = (label: number): number => label >> 1;

/** One way for the route to pass through a row. */
interface RowOption {
  /** Bit c is set when the route joins columns c and c + 1 in this row. */
  joins: number;
  /** The crossings to the next row out. */
  up: Pattern;
  /** Those crossings read as a base 3 number, column 0 first (0 none, 1 out, 2 back), to put options in a fixed order. */
  order: number;
  /** Which pattern `up` is, or -1 in the last row. */
  to: number;
  /** Steps (from one position to the next) in this row plus the crossings to the next, and the corners in this row. */
  steps: number;
  corners: number;
}

type RowKind = { row: 'first' } | { row: 'middle' } | { row: 'last'; exitCol: number };

/** The patterns met so far, each with a number, in the order they were met. */
class Patterns {
  readonly all: Pattern[] = [];
  #ids = new Map<string, number>();

  idOf(labels: Pattern): number {
    const names = new Map<number, number>();
    const tidy = labels.map((label) => {
      if (label <= OUT_FROM_START) return label;
      const loop = loopOf(label);
      if (!names.has(loop)) names.set(loop, names.size + 1);
      return 2 * names.get(loop)! + (label & 1); // named on the line above
    });
    const key = tidy.join();
    const known = this.#ids.get(key);
    if (known !== undefined) return known;
    this.#ids.set(key, this.all.length);
    this.all.push(tidy);
    return this.all.length - 1;
  }
}

/** A row being laid, run by run: crossings from below not yet used, crossings to the next row, and whether the exit is reached. */
interface Laying {
  low: number[];
  up: number[];
  ended: boolean;
}

/** The runs of columns joined in a row, as [first, last] columns; an unjoined column is a run of one. */
function runsOf(joins: number): Array<[number, number]> {
  const runs: Array<[number, number]> = [];
  for (let c = 0; c < COLS; c++) {
    const from = c;
    while (c < COLS - 1 && (joins >> c) & 1) c++;
    runs.push([from, c]);
  }
  return runs;
}

/** Every way to lay the run of columns a..b on top of what is laid so far. `newLoop` numbers a loop started here. */
function layRun(laying: Laying, [a, b]: [number, number], kind: RowKind, newLoop: number): Laying[] {
  const exitCol = kind.row === 'last' ? kind.exitCol : -1;
  const { low } = laying;
  const change = (apply: (next: Laying) => void): Laying => {
    const next = { low: low.slice(), up: laying.up.slice(), ended: laying.ended };
    apply(next);
    return next;
  };

  // The route passes straight along the middle of a run, so nothing else can open there.
  for (let c = a + 1; c < b; c++) if (low[c] || (kind.row === 'first' && c === START[0]) || c === exitCol) return [];

  if (kind.row === 'first' && (a === START[0] || b === START[0])) {
    // The first move is always a pull, so the start is never joined sideways.
    return a === b ? [change((next) => { next.up[a] = OUT_FROM_START; })] : [];
  }
  if (a === exitCol || b === exitCol) {
    const from = a === exitCol ? b : a;
    return low[from] === OUT_FROM_START ? [change((next) => { next.low[from] = 0; next.ended = true; })] : [];
  }
  if (a === b) return [change((next) => { next.up[a] = low[a]; next.low[a] = 0; })]; // straight on, or not visited
  if (low[a] && low[b]) {
    // Two pieces meet: one must be going out and the other coming back, and not both ends of one loop.
    const [out, back] = isOut(low[a]) ? [low[a], low[b]] : [low[b], low[a]];
    if (!isOut(out) || !isBack(back) || loopOf(out) === loopOf(back)) return [];
    return [change((next) => {
      next.low[a] = next.low[b] = 0;
      // The joined piece goes on from where the loop goes out again.
      for (const labels of [next.low, next.up]) for (let c = 0; c < COLS; c++) if (labels[c] === back + 1) labels[c] = out;
    })];
  }
  if (low[a] || low[b]) {
    const [from, to] = low[a] ? [a, b] : [b, a];
    return [change((next) => { next.up[to] = low[from]; next.low[from] = 0; })];
  }
  // A new loop, which the route can go round either way.
  return [0, 1].map((flip) => change((next) => {
    next.up[a] = 2 * newLoop + flip;
    next.up[b] = 2 * newLoop + 1 - flip;
  }));
}

/** A route turns a corner where it crosses a row boundary on one side only and is joined to one side only. */
function cornersIn(joins: number, below: Pattern, up: Pattern): number {
  let corners = 0;
  for (let c = 0; c < COLS; c++) {
    const left = c > 0 ? (joins >> (c - 1)) & 1 : 0;
    const right = (joins >> c) & 1;
    if (left !== right && Boolean(below[c]) !== Boolean(up[c])) corners++;
  }
  return corners;
}

/** Every way to lay one row on the pattern below it, in the order a draw goes through them. */
function layRow(below: Pattern, kind: RowKind, patterns: Patterns): RowOption[] {
  const options: RowOption[] = [];
  for (let joins = 0; joins < 1 << (COLS - 1); joins++) {
    const runs = runsOf(joins);
    if (kind.row === 'last') {
      // The run holding the exit is laid last, once every other piece in the row has been joined up.
      const holdsExit = ([a, b]: [number, number]) => Number(a <= kind.exitCol && kind.exitCol <= b);
      runs.sort((x, y) => holdsExit(x) - holdsExit(y));
    }
    let ways: Laying[] = [{ low: [...below], up: new Array<number>(COLS).fill(0), ended: false }];
    // Loops started in this row are numbered from COLS + 1, above any from below; idOf renumbers them.
    runs.forEach((run, i) => { ways = ways.flatMap((way) => layRun(way, run, kind, COLS + 1 + i)); });

    for (const { low, up, ended } of ways) {
      const crossings = up.filter(Boolean).length;
      const complete = kind.row === 'last' ? ended && crossings === 0 : crossings > 0;
      if (low.some(Boolean) || !complete) continue;
      options.push({
        joins,
        up,
        order: up.reduce((n, label) => n * 3 + (label === 0 ? 0 : isOut(label) ? 1 : 2), 0),
        to: kind.row === 'last' ? -1 : patterns.idOf(up),
        steps: runs.reduce((n, [a, b]) => n + b - a, 0) + crossings,
        corners: cornersIn(joins, below, up),
      });
    }
  }
  return options.sort((x, y) => x.joins - y.joins || x.order - y.order);
}

/** The longest route drawn, in steps, and the most corners. Longer routes are not counted, which keeps the tables small. */
const MOST_STEPS = 54;
const MOST_CORNERS = MOST_MOVES - 1;

/** How many ways there are to finish a route with exactly this many more steps and corners. */
type Finishes = Float64Array;
const CORNERS = MOST_CORNERS + 1;
const finishesWith = (table: Finishes, steps: number, corners: number): number =>
  steps < 0 || corners < 0 || corners >= CORNERS ? 0 : (table[steps * CORNERS + corners] ?? 0);

interface RouteTables {
  first: RowOption[];
  /** By the pattern below the row. */
  middle: RowOption[][];
  /** By exit (as in EXIT_COLUMNS), then the pattern below the row. */
  last: RowOption[][][];
  /** By exit, then row, then the pattern below the row. */
  finishes: Finishes[][][];
}

function build(): RouteTables {
  const patterns = new Patterns();
  const first = layRow(new Array<number>(COLS).fill(0), { row: 'first' }, patterns);
  const middle: RowOption[][] = [];
  for (let i = 0; i < patterns.all.length; i++) middle.push(layRow(patterns.all[i], { row: 'middle' }, patterns)); // laying a row can add patterns
  const last = EXIT_COLUMNS.map((exitCol) => patterns.all.map((below) => layRow(below, { row: 'last', exitCol }, patterns)));

  const finishes = last.map((lastRow) => {
    const rows: Finishes[][] = [];
    for (let row = ROWS - 1; row >= 1; row--) {
      // The rows left can't hold more steps than they have positions, so no more are kept (it halves the memory).
      const mostSteps = Math.min(MOST_STEPS, (ROWS - row) * COLS);
      rows[row] = patterns.all.map((_, below) => {
        const table = new Float64Array((mostSteps + 1) * CORNERS);
        if (row === ROWS - 1) {
          for (const option of lastRow[below]) table[option.steps * CORNERS + option.corners] += 1;
          return table;
        }
        for (const option of middle[below]) {
          const after = rows[row + 1][option.to];
          for (let at = 0; at < after.length; at++) {
            if (!after[at]) continue;
            const corners = (at % CORNERS) + option.corners;
            const steps = Math.floor(at / CORNERS) + option.steps;
            if (steps <= mostSteps && corners < CORNERS) table[steps * CORNERS + corners] += after[at];
          }
        }
        return table;
      });
    }
    return rows;
  });
  return { first, middle, last, finishes };
}

let built: RouteTables | null = null;
/** The route tables, built on first use: it takes long enough to freeze a page, so only the maze worker may ask. */
export function routeTables(): RouteTables {
  built ??= build();
  return built;
}

/** How many routes have exactly these steps and corners, for each exit in EXIT_COLUMNS. Every count is exact. */
export function countRoutes(steps: number, corners: number): number[] {
  const { first, finishes } = routeTables();
  return finishes.map((rows) =>
    first.reduce((n, option) => n + finishesWith(rows[1][option.to], steps - option.steps, corners - option.corners), 0));
}

/** Pick an index at random, weighted. Always uses one random number, even when there is one choice. */
function pick(rnd: () => number, weights: number[]): number {
  let left = rnd() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < weights.length; i++) {
    if (left < weights[i]) return i;
    left -= weights[i];
  }
  throw new Error('no route has these steps and corners');
}

/** Draw a route (as cells, start to exit) with exactly these steps and corners; each such route is equally likely. */
export function drawRoute(rnd: () => number, steps: number, corners: number): number[] {
  const { first, middle, last, finishes } = routeTables();
  const exit = pick(rnd, countRoutes(steps, corners));
  const joined: number[][] = Array.from({ length: CELLS }, () => []);
  const join = (a: number, b: number) => {
    joined[a].push(b);
    joined[b].push(a);
  };

  let [stepsLeft, cornersLeft, pattern] = [steps, corners, -1];
  for (let row = 0; row < ROWS; row++) {
    const isLast = row === ROWS - 1;
    const options = row === 0 ? first : isLast ? last[exit][pattern] : middle[pattern];
    const option = options[pick(rnd, options.map((o) => (isLast
      ? Number(o.steps === stepsLeft && o.corners === cornersLeft)
      : finishesWith(finishes[exit][row + 1][o.to], stepsLeft - o.steps, cornersLeft - o.corners))))];
    for (let c = 0; c < COLS; c++) {
      if ((option.joins >> c) & 1) join(cellOf(c, row), cellOf(c + 1, row));
      if (option.up[c]) join(cellOf(c, row), cellOf(c, row + 1));
    }
    stepsLeft -= option.steps;
    cornersLeft -= option.corners;
    pattern = option.to;
  }

  const end = cellOf(EXIT_COLUMNS[exit], ROWS - 1);
  const route = [START_CELL];
  for (let at = START_CELL, before = -1; at !== end;) {
    const next = joined[at].find((cell) => cell !== before)!; // the row choices join the start to the exit
    route.push(next);
    [before, at] = [at, next];
  }
  return route;
}
