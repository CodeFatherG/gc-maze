// Maze Design: every way a route can pass through one row of a grid. Routes are counted and drawn a row at a time
// (routes.ts, dense-routes.ts). docs/maze-algorithm.md explains how; a change here that changes any maze must update it.
//
// All that has to be remembered between two rows is the crossing pattern: which columns the route crosses there, which way,
// and which crossings belong to the same piece of route. A pattern has one label per column:
//   0       not crossed
//   1       the piece that holds the start goes out here
//   2k      loop k (a piece joined up further in) comes back in here
//   2k + 1  loop k goes out again here
// Loops are numbered from 1 in the order they first appear from column 0.
import { cellOf, type Grid } from './grid.ts';

type Pattern = readonly number[];
const OUT_FROM_START = 1;
const isOut = (label: number): boolean => (label & 1) === 1;
const isBack = (label: number): boolean => label > 0 && !isOut(label);
const loopOf = (label: number): number => label >> 1;

/** One way for the route to pass through a row. */
export interface RowOption {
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

/** The grid's shape, as the rows need it. */
type Shape = Pick<Grid, 'cols' | 'start'>;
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
function runsOf(joins: number, cols: number): Array<[number, number]> {
  const runs: Array<[number, number]> = [];
  for (let c = 0; c < cols; c++) {
    const from = c;
    while (c < cols - 1 && (joins >> c) & 1) c++;
    runs.push([from, c]);
  }
  return runs;
}

/** Every way to lay the run of columns a..b on top of what is laid so far. `newLoop` numbers a loop started here. */
function layRun(laying: Laying, [a, b]: [number, number], kind: RowKind, newLoop: number, startCol: number): Laying[] {
  const exitCol = kind.row === 'last' ? kind.exitCol : -1;
  const { low } = laying;
  const change = (apply: (next: Laying) => void): Laying => {
    const next = { low: low.slice(), up: laying.up.slice(), ended: laying.ended };
    apply(next);
    return next;
  };

  // The route passes straight along the middle of a run, so nothing else can open there.
  for (let c = a + 1; c < b; c++) if (low[c] || (kind.row === 'first' && c === startCol) || c === exitCol) return [];

  if (kind.row === 'first' && (a === startCol || b === startCol)) {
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
      for (const labels of [next.low, next.up]) for (let c = 0; c < labels.length; c++) if (labels[c] === back + 1) labels[c] = out;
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
  for (let c = 0; c < below.length; c++) {
    const left = c > 0 ? (joins >> (c - 1)) & 1 : 0;
    const right = (joins >> c) & 1;
    if (left !== right && Boolean(below[c]) !== Boolean(up[c])) corners++;
  }
  return corners;
}

/** Every way to lay one row on the pattern below it, in the order a draw goes through them. */
function layRow({ cols, start }: Shape, below: Pattern, kind: RowKind, patterns: Patterns): RowOption[] {
  const options: RowOption[] = [];
  for (let joins = 0; joins < 1 << (cols - 1); joins++) {
    const runs = runsOf(joins, cols);
    if (kind.row === 'last') {
      // The run holding the exit is laid last, once every other piece in the row has been joined up.
      const holdsExit = ([a, b]: [number, number]) => Number(a <= kind.exitCol && kind.exitCol <= b);
      runs.sort((x, y) => holdsExit(x) - holdsExit(y));
    }
    let ways: Laying[] = [{ low: [...below], up: new Array<number>(cols).fill(0), ended: false }];
    // Loops started in this row are numbered from cols + 1, above any from below; idOf renumbers them.
    runs.forEach((run, i) => { ways = ways.flatMap((way) => layRun(way, run, kind, cols + 1 + i, start[0])); });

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

/** Every way to lay each row of a grid. */
export interface RowOptions {
  /** How many patterns there are. */
  patterns: number;
  first: RowOption[];
  /** By the pattern below the row. */
  middle: RowOption[][];
  /** By exit (as in the grid's exit columns), then the pattern below the row. */
  last: RowOption[][][];
}

export function rowOptions(grid: Grid): RowOptions {
  const patterns = new Patterns();
  const first = layRow(grid, new Array<number>(grid.cols).fill(0), { row: 'first' }, patterns);
  const middle: RowOption[][] = [];
  for (let i = 0; i < patterns.all.length; i++) middle.push(layRow(grid, patterns.all[i], { row: 'middle' }, patterns)); // laying a row can add patterns
  const last = grid.exitColumns.map((exitCol) => patterns.all.map((below) => layRow(grid, below, { row: 'last', exitCol }, patterns)));
  return { patterns: patterns.all.length, first, middle, last };
}

/** The route (as cells, start to exit) that one option for each row, first row first, makes. */
export function routeThrough(grid: Grid, rows: readonly RowOption[], exitCol: number): number[] {
  const joined: number[][] = Array.from({ length: grid.cols * grid.rows }, () => []);
  const join = (a: number, b: number) => {
    joined[a].push(b);
    joined[b].push(a);
  };
  rows.forEach((option, row) => {
    for (let c = 0; c < grid.cols; c++) {
      if ((option.joins >> c) & 1) join(cellOf(grid, c, row), cellOf(grid, c + 1, row));
      if (option.up[c]) join(cellOf(grid, c, row), cellOf(grid, c, row + 1));
    }
  });
  const start = cellOf(grid, ...grid.start);
  const end = cellOf(grid, exitCol, grid.rows - 1);
  const route = [start];
  for (let at = start, before = -1; at !== end;) {
    const next = joined[at].find((cell) => cell !== before)!; // the row choices join the start to the exit
    route.push(next);
    [before, at] = [at, next];
  }
  return route;
}
