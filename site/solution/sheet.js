// Solution Guide: the solution sheet as a list of drawing calls, in the reference generator's order and at
// its positions, sizes and colours (solution_sheet() in maze_drawer.py). paint.js turns it into a PNG.
import { COLS, ROWS } from '../../src/maze/maze.ts';
import { stepLists, loadingNote, mapWalls } from './solution.js';

const WIDTH = 1800;
const MIN_HEIGHT = 2200;
const BLACK = [0, 0, 0];
const WARNING = [180, 0, 0];
const ROUTE = [200, 0, 30];
const START_DOT = [0, 140, 60];
// The map: 62 px cells with the top-left corner at (100, 300).
const CELL = 62;
const OX = 100;
const OY = 300;
const COLUMNS = [
  [640, 'To open', 'opening'],
  [1200, 'To close (for you)', 'closing'],
];

const text = (x, y, value, size, { bold = false, fill = BLACK } = {}) => ({ op: 'text', x, y, text: value, size, bold, fill });
const px = (c, r) => [OX + c * CELL, OY + r * CELL];
const centre = ([c, r]) => [OX + c * CELL + CELL / 2, OY + r * CELL + CELL / 2];

/**
 * maze: { seed, exitCol, route, stats: { moves, pushes, deadEnds }, isOpen }; label: the engraved label text.
 * → { width, height, ops }, ops being text, line and ellipse calls with (x, y) the top-left of a text's line box.
 */
export function sheetLayout(maze, label) {
  const { seed, exitCol, route, stats, isOpen } = maze;
  const lists = stepLists(route);
  const ops = [
    text(60, 40, `Secret Present Box: solution (seed ${seed})`, 46, { bold: true }),
    text(60, 110, "Keep this away from the person you're giving it to!", 28, { fill: WARNING }),
    text(60, 160, 'Hold the box with the pull tab facing you. 1 step = 6 mm (about the width of a pencil).', 26),
    text(
      60,
      195,
      `"Right" and "left" are as you look at the front.  ${stats.moves} moves, ${stats.pushes} push-backs, ${stats.deadEnds} dead ends.`,
      26,
    ),
    text(OX, OY - 50, 'Maze map', 30, { bold: true }),
  ];

  // Walls: each cell's closed right and bottom edges, then the top and left borders as two long lines.
  const border = ([c1, r1, c2, r2]) => (r1 === 0 && r2 === 0) || (c1 === 0 && c2 === 0);
  for (const wall of mapWalls(isOpen, exitCol).filter((w) => !border(w))) {
    ops.push({ op: 'line', points: [px(wall[0], wall[1]), px(wall[2], wall[3])], fill: BLACK, width: 5, joint: null });
  }
  ops.push({ op: 'line', points: [px(0, 0), px(COLS, 0)], fill: BLACK, width: 5, joint: null });
  ops.push({ op: 'line', points: [px(0, 0), px(0, ROWS)], fill: BLACK, width: 5, joint: null });

  // The route, out through the exit gap, and the start dot.
  const points = [...route.map(centre), [OX + exitCol * CELL + CELL / 2, OY + ROWS * CELL + 25]];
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
    `  ${label}`,
    '  (big dot = 1, small dot = 0, MSB on the left)',
  ];
  notes.forEach((line, i) => ops.push(text(OX, OY + ROWS * CELL + 40 + i * 30, line, 22)));

  for (const [x, title, key] of COLUMNS) {
    ops.push(text(x, 250, title, 30, { bold: true }));
    lists[key].forEach((line, i) => ops.push(text(x, 300 + i * 40, `${String(i + 1).padStart(2)}. ${line}`, 24)));
  }

  return { width: WIDTH, height: Math.max(MIN_HEIGHT, 340 + 40 * lists.opening.length), ops };
}
