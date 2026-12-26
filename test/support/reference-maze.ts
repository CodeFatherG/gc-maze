// Mazes the reference generator made, read from recorded data. The site's own seeds make different mazes, so tests that
// hold the drawer and the solution sheet to the reference start from the reference's maze.
import fs from 'node:fs';
import type { Cell, LaidOutMaze } from '../../src/domain/maze-design/index.ts';

interface Recorded {
  seed: number;
  exit_col: number;
  dead_ends: number;
  moves_string: string;
  /** For each position, row by row: is it open to its right, is it open one row further out. */
  open_bits: string;
}

const COLS = 5;
const ROWS = 15;
const STEPS: Record<string, readonly [dc: number, dr: number]> = { R: [1, 0], L: [-1, 0], O: [0, 1], I: [0, -1] };

const read = (name: string): Recorded[] => JSON.parse(fs.readFileSync(new URL(`../fixtures/${name}`, import.meta.url), 'utf8'));
const recorded = [...read('golden-mazes.json'), ...read('reference/mazes.json')];

/** The reference generator's maze for one of the recorded seeds. */
export function referenceMaze(seed: number): LaidOutMaze {
  const maze = recorded.find((m) => m.seed === seed);
  if (!maze) throw new Error(`no recorded reference maze for seed ${seed}`);
  const onGrid = ([c, r]: Cell) => c >= 0 && c < COLS && r >= 0 && r < ROWS;
  const route: Cell[] = [[2, 0]];
  for (const letter of maze.moves_string) {
    const [c, r] = route[route.length - 1];
    route.push([c + STEPS[letter][0], r + STEPS[letter][1]]);
  }
  const isOpen = (a: Cell, b: Cell): boolean => {
    if (!onGrid(a) || !onGrid(b)) return false;
    const [dc, dr] = [Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])];
    if (dc + dr !== 1) return false;
    const first = Math.min(a[1], b[1]) * COLS + Math.min(a[0], b[0]);
    return maze.open_bits[2 * first + dr] === '1';
  };
  // The recording counts every position moved, so what the site counts is worked out here: slides, and places to go wrong.
  const slides = maze.moves_string.match(/O+|I+|L+|R+/g) ?? [];
  const onRoute = new Set(route.map(String));
  const wrongWay = ([c, r]: Cell) =>
    Object.values(STEPS).some(([dc, dr]) => isOpen([c, r], [c + dc, r + dr]) && !onRoute.has(String([c + dc, r + dr])));
  return {
    seed,
    mazeKind: 'sparse',
    exitCol: maze.exit_col,
    route,
    moveSequence: maze.moves_string,
    stats: {
      moves: slides.length,
      pushes: slides.filter((slide) => slide[0] === 'I').length,
      wrongTurns: route.slice(0, -1).filter(wrongWay).length,
      deadEnds: maze.dead_ends,
    },
    isOpen,
  };
}
