// Solution Guide: the solution sheet as a list of drawing calls, in the reference generator's order and at
// its positions, sizes and colours (its solution_sheet()). Infrastructure paints it into a PNG.
import { GRIDS, difficultyName, type AcceptedMaze, type Cell, type MazeKind } from '../maze-design/index.ts';
import { stepLists, loadingNote, mapWalls, type StepLists, type Wall } from './solution.ts';

/** What the solution sheet reads from an accepted maze. */
export type MazeForSheet = Pick<AcceptedMaze, 'seed' | 'mazeKind' | 'exitCol' | 'route' | 'difficulty' | 'stats' | 'isOpen'>;

/** The seed label as the drawer engraves it: its text, and whether it is dots the sheet must explain. */
export interface EngravedLabel {
  text: string;
  dots: boolean;
}

/** The sheet file Solution Guide publishes, named after its kind of maze and the seed used (BR-18). */
export const sheetFileName = (seed: number, mazeKind: MazeKind): string => `Solution_sheet_${mazeKind}_seed${seed}.png`;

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
// The map: its top-left corner at (100, 300), with 62 px cells, or smaller where more rows have to leave room for the notes.
const MOST_CELL = 62;
const MAP_HEIGHT = 1300;
const OX = 100;
const OY = 300;
const LISTS: ReadonlyArray<readonly [title: string, key: keyof StepLists]> = [
  ['To open', 'opening'],
  ['To close (for you)', 'closing'],
];
/** Where each list goes. A maze with more moves than this has each of its lists in two columns, so the sheet still prints on one page. */
const MOST_IN_ONE_COLUMN = 48;
const ONE_COLUMN = [[640], [1200]];
const TWO_COLUMNS = [[640, 925], [1215, 1500]];

/** How far a step moves the drawer: its pitch (Drawer Production), which the Maker can compare with something at hand. */
const STEP_SIZE: Readonly<Record<MazeKind, string>> = {
  sparse: '1 step = 6 mm (about the width of a pencil).',
  dense: '1 step = 4 mm.',
};
/** The dense line is shorter, to stay clear of the step list beside it. */
const LABEL_SHOWS: Readonly<Record<MazeKind, string>> = {
  sparse: 'and shows when the drawer is pulled out 1 step:',
  dense: 'and shows when the drawer is out 2 steps:',
};

const text = (
  x: number,
  y: number,
  value: string,
  size: number,
  { bold = false, fill = BLACK }: { bold?: boolean; fill?: Rgb } = {},
): SheetOp => ({ op: 'text', x, y, text: value, size, bold, fill });

/**
 * maze: { seed, mazeKind, exitCol, route, difficulty, stats: { moves, pushes, wrongSlides }, isOpen }; label: the label as engraved;
 * licence: the line at the foot saying who to credit, as the sheet may be passed on alone.
 * → { width, height, ops }, ops being text, line and ellipse calls with (x, y) the top-left of a text's line box.
 */
export function sheetLayout(maze: MazeForSheet, label: EngravedLabel, licence: string): SheetLayout {
  const { seed, mazeKind, exitCol, route, difficulty, stats, isOpen } = maze;
  const { cols, rows } = GRIDS[mazeKind];
  const cell = Math.min(MOST_CELL, MAP_HEIGHT / rows);
  const px = (c: number, r: number): Point => [OX + c * cell, OY + r * cell];
  const centre = ([c, r]: Cell): Point => [OX + c * cell + cell / 2, OY + r * cell + cell / 2];
  const lists = stepLists(route);
  const ops: SheetOp[] = [
    text(60, 40, `Gift Card Slide & Seek: solution (${mazeKind} maze, seed ${seed})`, 46, { bold: true }),
    text(60, 110, "Keep this away from the person you're giving it to!", 28, { fill: WARNING }),
    text(1000, 112, `Difficulty: ${difficultyName(difficulty)}`, 26),
    text(60, 160, `Hold the box with the pull tab facing you. ${STEP_SIZE[mazeKind]}`, 26),
    text(
      60,
      195,
      `"Right" and "left" are as you look at the front.  ${stats.moves} moves, ${stats.pushes} ${stats.pushes === 1 ? 'push-back' : 'push-backs'}, `
        + `${stats.wrongSlides} ${stats.wrongSlides === 1 ? 'wrong slide' : 'wrong slides'} past a turn.`,
      26,
    ),
    text(OX, OY - 50, 'Maze map', 30, { bold: true }),
  ];

  // Walls: each cell's closed right and bottom edges, then the top and left borders as two long lines.
  const border = ([c1, r1, c2, r2]: Wall) => (r1 === 0 && r2 === 0) || (c1 === 0 && c2 === 0);
  for (const wall of mapWalls(isOpen, exitCol, mazeKind).filter((w) => !border(w))) {
    ops.push({ op: 'line', points: [px(wall[0], wall[1]), px(wall[2], wall[3])], fill: BLACK, width: 5, joint: null });
  }
  ops.push({ op: 'line', points: [px(0, 0), px(cols, 0)], fill: BLACK, width: 5, joint: null });
  ops.push({ op: 'line', points: [px(0, 0), px(0, rows)], fill: BLACK, width: 5, joint: null });

  // The route, out through the exit gap, and the start dot.
  const points: Point[] = [...route.map(centre), [OX + exitCol * cell + cell / 2, OY + rows * cell + 25]];
  ops.push({ op: 'line', points, fill: ROUTE, width: 7, joint: 'curve' });
  const [sx, sy] = points[0];
  ops.push({ op: 'ellipse', box: [sx - 12, sy - 12, sx + 12, sy + 12], fill: START_DOT });

  const notes = [
    'Green dot = closed.  Red line = way out.',
    'Down = drawer pulled further out.',
    'Across the map = drawer slid right.',
    '',
    ...loadingNote(exitCol, mazeKind),
    '',
    `Seed ${seed} is engraved behind the front panel`,
    LABEL_SHOWS[mazeKind],
    `  ${label.text}`,
    ...(label.dots ? ['  (big dot = 1, small dot = 0, MSB on the left)'] : []),
  ];
  notes.forEach((line, i) => ops.push(text(OX, OY + rows * cell + 40 + i * 30, line, 22)));

  // Read down the first column, then down the second; the last line goes on its own below both.
  const moves = lists.opening.length - 1;
  const inTwo = moves > MOST_IN_ONE_COLUMN;
  const perColumn = inTwo ? Math.ceil(moves / 2) : moves;
  LISTS.forEach(([title, key], list) => {
    const columns = (inTwo ? TWO_COLUMNS : ONE_COLUMN)[list];
    ops.push(text(columns[0], 250, title, 30, { bold: true }));
    lists[key].forEach((line, i) => {
      const [column, row] = i === moves ? [0, perColumn] : [Math.floor(i / perColumn), i % perColumn];
      ops.push(text(columns[column], 300 + row * 40, `${String(i + 1).padStart(2)}. ${line}`, 24));
    });
  });

  // The last step starts 80 px above the foot at the lowest and is under 30 px tall, so this line is clear of it.
  const height = Math.max(MIN_HEIGHT, 340 + 40 * (perColumn + 1));
  ops.push(text(60, height - 40, licence, 20));

  return { width: WIDTH, height, ops };
}
