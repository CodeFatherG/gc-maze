// Makes the mazes of one share of the seeds and checks each from its openings alone, with none of the site's own route
// finding, so a mistake there can't hide itself. It runs as a worker: there can be 65,536 mazes to check.
import { parentPort, workerData } from 'node:worker_threads';
import { layOutMaze, type LaidOutMaze, type MazeKind } from '../../src/domain/maze-design/maze.ts';
import { fingerprintLine } from './fingerprint.ts';
import { countWrongSlides } from './wrong-slides.ts';

/** Which seeds to check: every `step`th one, starting at `first`. */
export interface SeedShareToCheck {
  mazeKind: MazeKind;
  first: number;
  step: number;
}
export interface CheckedSeed {
  seed: number;
  problem: string | null;
  dial: number;
  route: string;
  line: string;
}

const { mazeKind, first, step }: SeedShareToCheck = workerData;
const [COLS, ROWS] = mazeKind === 'dense' ? [7, 22] : [5, 15];
const CELLS = COLS * ROWS;
const START = (COLS - 1) / 2;

/** What is wrong with a maze, or null. A move is one slide in one direction, however far. */
function problem(maze: LaidOutMaze): string | null {
  const next: number[][] = Array.from({ length: CELLS }, () => []);
  let openings = 0;
  const join = (a: number, b: number) => { next[a].push(b); next[b].push(a); openings++; };
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (maze.isOpen([c, r], [c + 1, r])) join(r * COLS + c, r * COLS + c + 1);
      if (maze.isOpen([c, r], [c, r + 1])) join(r * COLS + c, (r + 1) * COLS + c);
    }
  }
  if (openings !== CELLS - 1) return `${openings} openings`;

  const from = new Array<number>(CELLS).fill(-1);
  const queue = [START];
  from[START] = START;
  for (const a of queue) {
    for (const b of next[a]) {
      if (from[b] !== -1) continue;
      from[b] = a;
      queue.push(b);
    }
  }
  if (queue.length !== CELLS) return `${queue.length} positions reached`;

  // One step (4 mm) leaves part of a dense drawer's seed label under the box, so it must be able to come out two.
  if (!next[START].includes(START + COLS) || !next[START + COLS].includes(START + 2 * COLS)) return 'it does not open with two pulls';
  if (maze.exitCol === START || maze.exitCol < 0 || maze.exitCol >= COLS) return `exit ${maze.exitCol}`;
  const route = [(ROWS - 1) * COLS + maze.exitCol];
  while (route[0] !== START) route.unshift(from[route[0]]);
  if (route[1] !== START + COLS) return 'the first move is not a pull';
  if (String(maze.route.map(([c, r]) => r * COLS + c)) !== String(route)) return 'the route shown is not the way out';

  const steps = route.slice(1).map((cell, i) => cell - route[i]);
  const slides = steps.filter((by, i) => by !== steps[i - 1]);
  const { moves, pushes, wrongSlides } = maze.stats;
  const counted = [slides.length, slides.filter((by) => by === -COLS).length, countWrongSlides(maze)];
  if (String([moves, pushes, wrongSlides]) !== String(counted)) return `stats ${JSON.stringify(maze.stats)}, but ${counted} counted`;
  return null;
}

const checked: CheckedSeed[] = [];
for (let seed = first; seed < 65536; seed += step) {
  const maze = layOutMaze(seed, mazeKind);
  const wrong = maze.seed === seed && maze.mazeKind === mazeKind ? problem(maze) : `says it is ${maze.mazeKind} seed ${maze.seed}`;
  checked.push({ seed, problem: wrong, dial: maze.difficulty.dial, route: maze.moveSequence, line: fingerprintLine(maze) });
}
parentPort!.postMessage(checked); // always run as a worker
