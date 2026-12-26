// Maze Design: grows one random maze for a try of a seed. It follows the pin's path in the drawer, seen from above, as the
// published algorithm does; maze.ts turns the result into how the drawer moves. Slow over many tries: for the maze worker only.
import type { Grid } from './grid.ts';
import { EXIT, GROWING, makeRandomStream } from './random.ts';

// Directions are numbers, always tried in this order. The way back from d is (d + 2) & 3.
export const OUT = 0;
export const RIGHT = 1;
export const IN = 2;
export const LEFT = 3;
export const back = (direction: number): number => (direction + 2) & 3;
/** What each direction adds to a position. */
export const stepsOn = ({ cols }: Pick<Grid, 'cols'>): readonly number[] => [cols, 1, -cols, -1];

/** A grown maze. Growing the next one overwrites it. */
export interface GrownMaze {
  /** For each position, bit d is set if direction d is open. */
  readonly open: Uint8Array;
  /** The direction each position was reached by, on the only way there from the start. */
  readonly reachedBy: Uint8Array;
  exit: number;
}

/** How likely each way on is, against the others open at the time. */
const WEIGHT_ALONG = 12;
const WEIGHT_ACROSS = 10;
/** The percentage of the time that growing goes on from the newest position. */
const STAY_NEWEST = 90;

export function makeGrower(grid: Grid): (seed: number, attempt: number) => GrownMaze {
  const { cols, rows } = grid;
  const cells = cols * rows;
  const [start] = grid.start;
  const steps = stepsOn(grid);
  const random = makeRandomStream(grid);
  /** For each position, bit d is set if direction d stays on the grid. */
  const onGrid = Uint8Array.from({ length: cells }, (_, p) =>
    (p < cells - cols ? 1 << OUT : 0) | (p % cols < cols - 1 ? 1 << RIGHT : 0) | (p >= cols ? 1 << IN : 0) | (p % cols > 0 ? 1 << LEFT : 0));
  /** As onGrid, without the neighbours already reached. */
  const free = new Uint8Array(cells);
  // Each opening adds at most two positions at the back and one at the front, so the queue never outgrows this.
  const queue = new Int16Array(4 * cells);
  const maze: GrownMaze = { open: new Uint8Array(cells), reachedBy: new Uint8Array(cells), exit: 0 };
  const { open, reachedBy } = maze;

  /** No neighbour can open into this position any more. */
  const reach = (p: number): void => {
    const near = onGrid[p];
    for (let d = 0; d < 4; d++) if ((near >> d) & 1) free[p + steps[d]] &= ~(1 << back(d));
  };
  const openWay = (p: number, d: number): number => {
    const q = p + steps[d];
    open[p] |= 1 << d;
    open[q] |= 1 << back(d);
    reachedBy[q] = d;
    reach(q);
    return q;
  };

  return (seed, attempt) => {
    random.restart(seed, attempt, EXIT);
    const column = random.below(cols - 1);
    maze.exit = cells - cols + (column >= start ? column + 1 : column); // never straight ahead

    random.restart(seed, attempt, GROWING);
    open.fill(0);
    free.set(onGrid);
    reach(start);
    // The drawer can always come out two rows, which shows a dense drawer's whole seed label.
    const first = openWay(start, OUT);
    const second = openWay(first, OUT);
    let head = cells;
    let tail = head;
    queue[tail++] = second;
    queue[tail++] = first;
    let left = cells - 3;
    while (left > 0) {
      const p = queue[head++];
      const ways = free[p];
      if (!ways) continue;
      const outwards = ways & (1 << OUT) ? WEIGHT_ALONG : 0;
      const right = outwards + (ways & (1 << RIGHT) ? WEIGHT_ACROSS : 0);
      const inwards = right + (ways & (1 << IN) ? WEIGHT_ALONG : 0);
      const all = inwards + (ways & (1 << LEFT) ? WEIGHT_ACROSS : 0);
      const x = random.below(all);
      const q = openWay(p, x < outwards ? OUT : x < right ? RIGHT : x < inwards ? IN : LEFT);
      left--;
      // More than one way was free, so come back to this position later. It goes in the queue before the new one.
      if (ways & (ways - 1)) queue[tail++] = p;
      if (random.below(100) < STAY_NEWEST) queue[--head] = q;
      else queue[tail++] = q;
    }
    return maze;
  };
}
