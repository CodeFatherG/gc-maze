// Maze Design: the grid every maze is made on, and the seeds. The page takes these from here, not from maze.ts, which
// would bring in the route tables.

/** The highest seed: 16 bits, so it fits the engraved label. */
export const MAX_SEED = 65535;

/** A position in the maze: column (0 = left as you look at the front) and row (0 = the start row). */
export type Cell = readonly [col: number, row: number];

export const COLS = 5;
export const ROWS = 15;
export const START: Cell = Object.freeze([2, 0] as const);
export const EXIT_COLUMNS: readonly number[] = Object.freeze([0, 1, 3, 4]); // never straight ahead

// Inside Maze Design a position is one number, row by row, so a step sideways is 1 and a step out is COLS.
export const CELLS = COLS * ROWS;
export const START_CELL = cellOf(START[0], START[1]);

export function cellOf(c: number, r: number): number {
  return r * COLS + c;
}
export function onGrid(c: number, r: number): boolean {
  return c >= 0 && c < COLS && r >= 0 && r < ROWS;
}
