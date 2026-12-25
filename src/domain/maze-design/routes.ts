// Maze Design: counts every route a sparse maze could have, and draws one of them at random with an exact number of steps
// and corners, a row at a time (row-patterns.ts). docs/maze-algorithm.md explains how; a change here that changes any maze
// must update it.
import { DIFFICULTIES } from './difficulty.ts';
import { GRIDS } from './grid.ts';
import { routeThrough, rowOptions, type RowOption, type RowOptions } from './row-patterns.ts';

const GRID = GRIDS.sparse;
const ROWS = GRID.rows;

/** The longest route drawn, in steps, and the most corners. Longer routes are not counted, which keeps the tables small. */
const MOST_STEPS = 54;
const MOST_CORNERS = DIFFICULTIES.sparse.most - 1;

/** How many ways there are to finish a route with exactly this many more steps and corners. */
type Finishes = Float64Array;
const CORNERS = MOST_CORNERS + 1;
const finishesWith = (table: Finishes, steps: number, corners: number): number =>
  steps < 0 || corners < 0 || corners >= CORNERS ? 0 : (table[steps * CORNERS + corners] ?? 0);

interface RouteTables extends RowOptions {
  /** By exit, then row, then the pattern below the row. */
  finishes: Finishes[][][];
}

function build(): RouteTables {
  const options = rowOptions(GRID);
  const { patterns, middle, last } = options;
  const finishes = last.map((lastRow) => {
    const rows: Finishes[][] = [];
    for (let row = ROWS - 1; row >= 1; row--) {
      // The rows left can't hold more steps than they have positions, so no more are kept (it halves the memory).
      const mostSteps = Math.min(MOST_STEPS, (ROWS - row) * GRID.cols);
      rows[row] = Array.from({ length: patterns }, (_, below) => {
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
  return { ...options, finishes };
}

let built: RouteTables | null = null;
/** The route tables, built on first use: it takes long enough to freeze a page, so only the maze worker may ask. */
export function routeTables(): RouteTables {
  built ??= build();
  return built;
}

/** How many routes have exactly these steps and corners, for each of the grid's exit columns. Every count is exact. */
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
  const rows: RowOption[] = [];
  let [stepsLeft, cornersLeft, pattern] = [steps, corners, -1];
  for (let row = 0; row < ROWS; row++) {
    const isLast = row === ROWS - 1;
    const options = row === 0 ? first : isLast ? last[exit][pattern] : middle[pattern];
    const option = options[pick(rnd, options.map((o) => (isLast
      ? Number(o.steps === stepsLeft && o.corners === cornersLeft)
      : finishesWith(finishes[exit][row + 1][o.to], stepsLeft - o.steps, cornersLeft - o.corners))))];
    rows.push(option);
    stepsLeft -= option.steps;
    cornersLeft -= option.corners;
    pattern = option.to;
  }

  return routeThrough(GRID, rows, GRID.exitColumns[exit]);
}
