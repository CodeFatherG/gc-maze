// Solution Guide: the solution sheet as a list of drawing calls, in the reference generator's order and at
// its positions, sizes and colours (its solution_sheet()). Infrastructure paints it into a PNG.
import { COLS, ROWS, type AcceptedMaze, type Cell } from '../maze-design/index.ts';
import { stepLists, loadingNote, mapWalls, type StepLists, type Wall } from './solution.ts';

/** What the solution sheet reads from an accepted maze. */
export type MazeForSheet = Pick<AcceptedMaze, 'seed' | 'exitCol' | 'route' | 'stats' | 'isOpen'>;

/** The seed label as the drawer engraves it: its text, and whether it is dots the sheet must explain. */
export interface EngravedLabel {
  text: string;
  dots: boolean;
}

/** The sheet file Solution Guide publishes, named after the seed used (BR-18). */
export const sheetFileName = (seed: number): string => `Solution_sheet_seed${seed}.png`;

/** Solution Sheet Ready: the painted sheet for a released drawer, with the name it is published under. */
export interface SolutionSheetReady {
  seed: number;
  fileName: string;
  png: Uint8Array<ArrayBuffer>;
}

export type Rgb = readonly [r: number, g: number, b: number];
export type Point = readonly [x: number, y: number];
export type SheetOp =
  | { op: 'text'; x: number; y: number; text: string; size: number; bold: boolean; fill: Rgb }
  | { op: 'line'; points: Point[]; fill: Rgb; width: number; joint: 'curve' | null }
  | { op: 'ellipse'; box: readonly [x0: number, y0: number, x1: number, y1: number]; fill: Rgb };
export interface SheetLayout {
  width: number;
  height: number;
  ops: SheetOp[];
}

const WIDTH = 1800;
const MIN_HEIGHT = 2200;
const BLACK: Rgb = [0, 0, 0];
const WARNING: Rgb = [180, 0, 0];
const ROUTE: Rgb = [200, 0, 30];
const START_DOT: Rgb = [0, 140, 60];
// The map: 62 px cells with the top-left corner at (100, 300).
const CELL = 62;
const OX = 100;
const OY = 300;
const COLUMNS: ReadonlyArray<readonly [x: number, title: string, key: keyof StepLists]> = [
  [640, 'To open', 'opening'],
  [1200, 'To close (for you)', 'closing'],
];

const text = (
  x: number,
  y: number,
  value: string,
  size: number,
  { bold = false, fill = BLACK }: { bold?: boolean; fill?: Rgb } = {},
): SheetOp => ({ op: 'text', x, y, text: value, size, bold, fill });
const px = (c: number, r: number): Point => [OX + c * CELL, OY + r * CELL];
const centre = ([c, r]: Cell): Point => [OX + c * CELL + CELL / 2, OY + r * CELL + CELL / 2];

/**
 * maze: { seed, exitCol, route, stats: { moves, pushes, wrongTurns, deadEnds }, isOpen }; label: the label as engraved;
 * licence: the line at the foot saying who to credit, as the sheet may be passed on alone.
 * → { width, height, ops }, ops being text, line and ellipse calls with (x, y) the top-left of a text's line box.
 */
export function sheetLayout(maze: MazeForSheet, label: EngravedLabel, licence: string): SheetLayout {
  const { seed, exitCol, route, stats, isOpen } = maze;
  const lists = stepLists(route);
  const ops: SheetOp[] = [
    text(60, 40, `Gift Card Slide & Seek: solution (seed ${seed})`, 46, { bold: true }),
    text(60, 110, "Keep this away from the person you're giving it to!", 28, { fill: WARNING }),
    text(60, 160, 'Hold the box with the pull tab facing you. 1 step = 6 mm (about the width of a pencil).', 26),
    text(
      60,
      195,
      `"Right" and "left" are as you look at the front.  ${stats.moves} moves, ${stats.pushes} ${stats.pushes === 1 ? 'push-back' : 'push-backs'}, `
        + `${stats.wrongTurns} places to go wrong, ${stats.deadEnds} dead ends.`,
      26,
    ),
    text(OX, OY - 50, 'Maze map', 30, { bold: true }),
  ];

  // Walls: each cell's closed right and bottom edges, then the top and left borders as two long lines.
  const border = ([c1, r1, c2, r2]: Wall) => (r1 === 0 && r2 === 0) || (c1 === 0 && c2 === 0);
  for (const wall of mapWalls(isOpen, exitCol).filter((w) => !border(w))) {
    ops.push({ op: 'line', points: [px(wall[0], wall[1]), px(wall[2], wall[3])], fill: BLACK, width: 5, joint: null });
  }
  ops.push({ op: 'line', points: [px(0, 0), px(COLS, 0)], fill: BLACK, width: 5, joint: null });
  ops.push({ op: 'line', points: [px(0, 0), px(0, ROWS)], fill: BLACK, width: 5, joint: null });

  // The route, out through the exit gap, and the start dot.
  const points: Point[] = [...route.map(centre), [OX + exitCol * CELL + CELL / 2, OY + ROWS * CELL + 25]];
  ops.push({ op: 'line', points, fill: ROUTE, width: 7, joint: 'curve' });
  const [sx, sy] = points[0];
  ops.push({ op: 'ellipse', box: [sx - 12, sy - 12, sx + 12, sy + 12], fill: START_DOT });

  const notes = [
    'Green dot = closed.  Red line = way out.',
    'Down = drawer pulled further out.',
    'Across the map = drawer slid right.',
    '',
    ...loadingNote(exitCol),
    '',
    `Seed ${seed} is engraved behind the front panel`,
    'and shows when the drawer is pulled out 1 step:',
    `  ${label.text}`,
    ...(label.dots ? ['  (big dot = 1, small dot = 0, MSB on the left)'] : []),
  ];
  notes.forEach((line, i) => ops.push(text(OX, OY + ROWS * CELL + 40 + i * 30, line, 22)));

  for (const [x, title, key] of COLUMNS) {
    ops.push(text(x, 250, title, 30, { bold: true }));
    lists[key].forEach((line, i) => ops.push(text(x, 300 + i * 40, `${String(i + 1).padStart(2)}. ${line}`, 24)));
  }

  // The last step starts 80 px above the foot at the lowest and is under 30 px tall, so this line is clear of it.
  const height = Math.max(MIN_HEIGHT, 340 + 40 * lists.opening.length);
  ops.push(text(60, height - 40, licence, 20));

  return { width: WIDTH, height, ops };
}
