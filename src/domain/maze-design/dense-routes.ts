// Maze Design: draws a dense maze's route. There are too many dense routes to keep a count for every number of steps and
// corners, as routes.ts does: the tables would take about 5 GB. Instead every step and every corner has a weight, a route
// is drawn row by row in proportion to its weights multiplied together, and a draw with the wrong corners or steps is
// thrown away. Routes with the same steps and corners weigh the same, so each of them is equally likely.
// docs/maze-algorithm.md explains how; a change here that changes any maze must update it.
import { DIFFICULTIES } from './difficulty.ts';
import { GRIDS } from './grid.ts';
import { routeThrough, rowOptions, type RowOption } from './row-patterns.ts';

const GRID = GRIDS.dense;
const START_COL = GRID.start[0];
const LAST_ROW = GRID.rows - 1;

/**
 * The weight of a step and of a corner, for each number of moves from the fewest up. They were solved for once, so that draws
 * most often have the corners and steps wanted. They are written out, never worked out here, because browsers may round a
 * logarithm differently and would then make different mazes.
 */
const WEIGHTS: ReadonlyArray<readonly [step: number, corner: number]> = [
  [0.1149, 5.336], [0.1154, 5.469], [0.1154, 5.610], [0.1152, 5.756], [0.1147, 5.906], [0.1140, 6.060], [0.1132, 6.217],
  [0.1124, 6.377], [0.1114, 6.539], [0.1103, 6.704], [0.0639, 11.991], [0.0632, 12.312], [0.0624, 12.636],
  [0.0617, 12.963], [0.0609, 13.293], [0.0601, 13.625], [0.0594, 13.958], [0.0586, 14.294], [0.0579, 14.630],
  [0.0571, 14.968], [0.0564, 15.307], [0.0557, 15.646], [0.0550, 15.986], [0.0544, 16.325], [0.0537, 16.665],
  [0.0531, 17.004], [0.0525, 17.343], [0.0519, 17.681], [0.0514, 18.018], [0.0508, 18.354], [0.0503, 18.688],
  [0.0498, 19.021], [0.0493, 19.352], [0.0489, 19.680], [0.0484, 20.007], [0.0480, 20.330], [0.0476, 20.651],
  [0.0472, 20.969], [0.0468, 21.284], [0.0465, 21.595], [0.0462, 21.902], [0.0459, 22.205], [0.0456, 22.504],
  [0.0453, 22.799], [0.0451, 23.088], [0.0449, 23.373], [0.0447, 23.652], [0.0445, 23.925], [0.0443, 24.193],
  [0.0442, 24.454], [0.0441, 24.708], [0.0440, 24.956], [0.0440, 25.197], [0.0439, 25.429], [0.0439, 25.654],
  [0.0439, 25.871], [0.0440, 26.079], [0.0441, 26.278], [0.0442, 26.468], [0.0444, 26.648], [0.0446, 26.819],
];

/** The steps a route with this many moves may have: this many, or one fewer or more. More would only make its slides longer. */
const stepsFor = (moves: number): number => moves + (moves < 50 ? 6 : 4);
const SPARE_STEPS = 1;

/** A way through a row, and the exit it leads to when the row is the last. */
type Option = RowOption & { exitCol: number };
interface Rows {
  first: Option[];
  /** By the pattern below the row. In the second row the drawer is still on its first pull, so the start's column goes on. */
  second: Option[][];
  middle: Option[][];
  /** Every exit's options together. */
  last: Option[][];
}

function build(): Rows {
  const { patterns, first, middle, last } = rowOptions(GRID);
  const inside = (option: RowOption): Option => ({ ...option, exitCol: -1 });
  const straightOn = ({ joins }: RowOption) => !((joins >> START_COL) & 1) && !((joins >> (START_COL - 1)) & 1);
  return {
    first: first.map(inside),
    second: middle.map((options) => options.filter(straightOn).map(inside)),
    middle: middle.map((options) => options.map(inside)),
    last: Array.from({ length: patterns }, (_, below) =>
      GRID.exitColumns.flatMap((exitCol, exit) => last[exit][below].map((option) => ({ ...option, exitCol })))),
  };
}
let built: Rows | null = null;
/** Every row's options, built on first use: it takes long enough to freeze a page, so only the maze worker may ask. */
function denseRows(): Rows {
  built ??= build();
  return built;
}
const optionsAt = ({ second, middle, last }: Rows, row: number): Option[][] => (row === LAST_ROW ? last : row === 1 ? second : middle);

/** What a draw with some number of moves needs. */
interface Weighing {
  /** The weight of 0, 1, 2 ... steps, and of 0, 1, 2 ... corners. */
  steps: number[];
  corners: number[];
  /** By row, then the pattern below it: the weight of every way to finish the route from there, added up. */
  finishes: Float64Array[];
}
const powers = (of: number, most: number): number[] => {
  const all = [1];
  while (all.length <= most) all.push(all[all.length - 1] * of);
  return all;
};

function weigh(rows: Rows, moves: number): Weighing {
  const [step, corner] = WEIGHTS[moves - DIFFICULTIES.dense.fewest];
  // A row has at most a step between each two columns and a crossing in each, and a corner in each.
  const [steps, corners] = [powers(step, 2 * GRID.cols), powers(corner, GRID.cols)];
  const finishes: Float64Array[] = [];
  for (let row = LAST_ROW; row >= 1; row--) {
    const after = finishes[row + 1];
    finishes[row] = Float64Array.from(optionsAt(rows, row), (options) =>
      options.reduce((sum, option) => sum + steps[option.steps] * corners[option.corners] * (row === LAST_ROW ? 1 : after[option.to]), 0));
  }
  return { steps, corners, finishes };
}
const weighings = new Map<number, Weighing>();
function weighingFor(rows: Rows, moves: number): Weighing {
  const known = weighings.get(moves);
  if (known) return known;
  const made = weigh(rows, moves);
  weighings.set(moves, made);
  return made;
}

/** Far more than any seed needs (660), so a fault ends in an error, not an endless run. */
const MOST_DRAWS = 100_000;

/** Draw a route (as cells, start to exit) with exactly this many moves, whose first is a pull of two steps or more. */
export function drawDenseRoute(rnd: () => number, moves: number): number[] {
  const rows = denseRows();
  const { steps, corners, finishes } = weighingFor(rows, moves);
  const firstTotal = rows.first.reduce((sum, option) => sum + steps[option.steps] * corners[option.corners] * finishes[1][option.to], 0);
  for (let draw = 0; draw < MOST_DRAWS; draw++) {
    const drawn: Option[] = [];
    let [stepCount, cornerCount, below] = [0, 0, -1];
    for (let row = 0; row <= LAST_ROW; row++) {
      const options = row === 0 ? rows.first : optionsAt(rows, row)[below];
      const after = finishes[row + 1];
      let left = rnd() * (row === 0 ? firstTotal : finishes[row][below]);
      // Rounding may leave a little over at the end; the last option takes it.
      let i = 0;
      for (; i < options.length - 1; i++) {
        const weight = steps[options[i].steps] * corners[options[i].corners] * (row === LAST_ROW ? 1 : after[options[i].to]);
        if (left < weight) break;
        left -= weight;
      }
      const option = options[i];
      drawn.push(option);
      stepCount += option.steps;
      cornerCount += option.corners;
      below = option.to;
    }
    if (cornerCount !== moves - 1 || Math.abs(stepCount - stepsFor(moves)) > SPARE_STEPS) continue;
    return routeThrough(GRID, drawn, drawn[LAST_ROW].exitCol);
  }
  throw new Error(`no route drawn with ${moves} moves`);
}
