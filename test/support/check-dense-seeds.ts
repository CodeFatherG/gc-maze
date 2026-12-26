// Makes the dense maze of every seed in one share of them and checks each from its openings alone, with none of the
// site's own route finding, so a mistake there can't hide itself. It runs as a worker: there are 65,536 mazes to check.
import { parentPort, workerData } from 'node:worker_threads';
import { layOutMaze, type LaidOutMaze } from '../../src/domain/maze-design/maze.ts';

/** Which seeds to check: every `of`th one, starting at `first`. */
export interface SeedShareToCheck {
  first: number;
  of: number;
}
/** What was found: seeds with something wrong, each seed's number of moves, and each seed's way out. */
export interface CheckedSeeds {
  problems: string[];
  moves: number[];
  routes: string[];
}

const COLS = 7;
const ROWS = 22;
const CELLS = COLS * ROWS;
const START = 3;
const EXITS = [0, 1, 2, 4, 5, 6]; // never straight ahead

/** What is wrong with a dense maze, or null. A move is one slide in one direction, however far. */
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
  if (openings !== 153) return `${openings} openings`;

  // Walk out from the start, counting on the way to each position: moves, push-backs, and how far the last slide has come.
  const from = new Array<number>(CELLS).fill(-1);
  const moves = new Array<number>(CELLS).fill(0);
  const pushes = new Array<number>(CELLS).fill(0);
  const slide = new Array<number>(CELLS).fill(0);
  const queue = [START];
  from[START] = START;
  for (const a of queue) {
    for (const b of next[a]) {
      if (from[b] !== -1) continue;
      from[b] = a;
      const sameSlide = a !== START && b - a === a - from[a];
      moves[b] = moves[a] + (sameSlide ? 0 : 1);
      pushes[b] = pushes[a] + (!sameSlide && b - a === -COLS ? 1 : 0);
      slide[b] = sameSlide ? slide[a] + 1 : 1;
      queue.push(b);
    }
  }
  if (queue.length !== CELLS) return `${queue.length} positions reached`;

  const end = (col: number) => (ROWS - 1) * COLS + col;
  const score = (col: number) => moves[end(col)] + pushes[end(col)];
  const best = EXITS.reduce((a, b) => (score(b) > score(a) ? b : a));
  if (maze.exitCol !== best) return `exit ${maze.exitCol}, but ${best} scores highest`;

  const route = [end(best)];
  while (route[0] !== START) route.unshift(from[route[0]]);
  // One step (4 mm) leaves part of the seed label under the box, so the drawer must come out two before it turns.
  if (route[1] !== START + COLS || route[2] !== START + 2 * COLS) return 'the first move is not a pull of two steps or more';
  const count = moves[end(best)];
  if (count < 40 || count > 100) return `${count} moves`;
  const longest = Math.max(...route.map((cell) => slide[cell]));
  if (longest > (count < 45 ? 6 : 5)) return `a slide of ${longest} positions with ${count} moves`;
  const depth = (cell: number): number => 1 + Math.max(0, ...next[cell].filter((n) => n !== from[cell]).map(depth));
  const onRoute = new Set(route);
  const wrongWays = route.slice(0, -1).map((cell) => next[cell].filter((n) => !onRoute.has(n))).filter((ways) => ways.length);
  if (wrongWays.length < Math.ceil(count / 8)) return `${wrongWays.length} places to go wrong with ${count} moves`;
  const deep = wrongWays.filter((ways) => ways.some((way) => depth(way) >= 3)).length;
  if (deep < Math.floor(count / 16)) return `${deep} deep places to go wrong with ${count} moves`;
  const deadEnds = next.filter((n, cell) => n.length === 1 && cell !== START && cell !== end(best)).length;
  const counted = [count, pushes[end(best)], wrongWays.length, deadEnds];
  const { stats } = maze;
  if (String([stats.moves, stats.pushes, stats.wrongTurns, stats.deadEnds]) !== String(counted)) return `stats ${JSON.stringify(stats)}, but ${counted} counted`;
  if (String(maze.route.map(([c, r]) => r * COLS + c)) !== String(route)) return 'the route shown is not the way out';
  return null;
}

const { first, of }: SeedShareToCheck = workerData;
const found: CheckedSeeds = { problems: [], moves: [], routes: [] };
for (let seed = first; seed < 65536; seed += of) {
  const maze = layOutMaze(seed, 'dense');
  if (maze.mazeKind !== 'dense') throw new Error(`seed ${seed} made a ${maze.mazeKind} maze`); // nothing here is about sparse mazes
  const wrong = maze.seed === seed ? problem(maze) : `says it is seed ${maze.seed}`;
  if (wrong) found.problems.push(`seed ${seed}: ${wrong}`);
  found.moves.push(maze.stats.moves);
  found.routes.push(maze.moveSequence);
}
parentPort!.postMessage(found); // always run as a worker
