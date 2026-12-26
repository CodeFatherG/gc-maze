// Maze Design: the two kinds of maze, the grid each is made on, and the seeds. The page takes these from here, not from
// maze.ts, which would bring in the code that makes mazes.

/** The highest seed: 16 bits, so it fits the engraved label. */
export const MAX_SEED = 65535;

/** A dense maze has about twice the positions of a sparse one, in a drawer of the same size. */
export type MazeKind = 'sparse' | 'dense';
export const MAZE_KINDS: readonly MazeKind[] = Object.freeze(['sparse', 'dense'] as const);
/** The kind a maze is when nobody says: links and notes made before there were two kinds mean this one. */
export const DEFAULT_KIND: MazeKind = 'sparse';

/** A position in the maze: column (0 = left as you look at the front) and row (0 = the start row). */
export type Cell = readonly [col: number, row: number];

export interface Grid {
  readonly cols: number;
  readonly rows: number;
  /** The middle column of the first row. */
  readonly start: Cell;
  /** Never straight ahead of the start. */
  readonly exitColumns: readonly number[];
  /** The fewest steps the first pull takes: enough to bring the whole seed label out of the box. */
  readonly firstPull: number;
}

function grid(cols: number, rows: number, firstPull: number): Grid {
  const middle = (cols - 1) / 2;
  const exitColumns = Array.from({ length: cols }, (_, c) => c).filter((c) => c !== middle);
  return Object.freeze({ cols, rows, start: Object.freeze([middle, 0] as const), exitColumns: Object.freeze(exitColumns), firstPull });
}
export const GRIDS: Readonly<Record<MazeKind, Grid>> = Object.freeze({ sparse: grid(5, 15, 1), dense: grid(7, 22, 2) });

// Inside Maze Design a position is one number, row by row, so a step sideways is 1 and a step out is the number of columns.
export const cellOf = ({ cols }: Grid, c: number, r: number): number => r * cols + c;
export const onGrid = ({ cols, rows }: Grid, c: number, r: number): boolean => c >= 0 && c < cols && r >= 0 && r < rows;
