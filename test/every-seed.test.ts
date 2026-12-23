// Every seed there is, so no Maker is ever told a seed can't be used. The mazes are checked here from their openings
// alone, with none of the site's own route finding, so a mistake there can't hide itself.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { layOutMaze, type LaidOutMaze } from '../src/domain/maze-design/maze.ts';

const COLS = 5;
const ROWS = 15;
const CELLS = COLS * ROWS;
const START = 2;

/**
 * What each maze must offer for its moves: no slide longer than this, at least this many places on the route where the
 * player can go wrong, and at least this many where a wrong way goes on for 3 positions or more.
 */
function demands(moves: number): { longestSlide: number; wrongTurns: number; deep: number } {
  if (moves <= 24) return { longestSlide: 6, wrongTurns: 4, deep: 1 };
  if (moves <= 35) return { longestSlide: 5, wrongTurns: 6, deep: 2 };
  return { longestSlide: 4, wrongTurns: 8, deep: 3 };
}

/**
 * What is wrong with a maze, or null: solvable everywhere by one route, starts with a pull, 18 to 48 moves, hard enough
 * for its moves, right exit and stats. A move is one slide in one direction, however far.
 */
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
  const best = [0, 1, 3, 4].reduce((a, b) => (score(b) > score(a) ? b : a));
  if (maze.exitCol !== best) return `exit ${maze.exitCol}, but ${best} scores highest`;

  const route = [end(best)];
  while (route[0] !== START) route.unshift(from[route[0]]);
  if (route[1] !== START + COLS) return 'the first move is not a pull';
  const count = moves[end(best)];
  if (count < 18 || count > 48) return `${count} moves`;
  const demand = demands(count);
  const longest = Math.max(...route.map((cell) => slide[cell]));
  if (longest > demand.longestSlide) return `a slide of ${longest} positions with ${count} moves`;
  const depth = (cell: number): number => 1 + Math.max(0, ...next[cell].filter((n) => n !== from[cell]).map(depth));
  const wrongWays = route.slice(0, -1).map((cell) => next[cell].filter((n) => !route.includes(n))).filter((ways) => ways.length);
  if (wrongWays.length < demand.wrongTurns) return `${wrongWays.length} places to go wrong with ${count} moves`;
  const deep = wrongWays.filter((ways) => ways.some((way) => depth(way) >= 3)).length;
  if (deep < demand.deep) return `${deep} deep places to go wrong with ${count} moves`;
  const deadEnds = next.filter((n, cell) => n.length === 1 && cell !== START && cell !== end(best)).length;
  const counted = [count, pushes[end(best)], wrongWays.length, deadEnds];
  const { stats } = maze;
  if (String([stats.moves, stats.pushes, stats.wrongTurns, stats.deadEnds]) !== String(counted)) return `stats ${JSON.stringify(stats)}, but ${counted} counted`;
  if (String(maze.route.map(([c, r]) => r * COLS + c)) !== String(route)) return 'the route shown is not the way out';
  return null;
}

const problems: string[] = [];
const seedsPerMoves = new Map<number, number>();
const seedsPerRoute = new Map<string, number>();

before(() => {
  for (let seed = 0; seed < 65536; seed++) {
    const maze = layOutMaze(seed);
    const wrong = maze.seed === seed ? problem(maze) : `says it is seed ${maze.seed}`;
    if (wrong) problems.push(`seed ${seed}: ${wrong}`);
    seedsPerMoves.set(maze.stats.moves, (seedsPerMoves.get(maze.stats.moves) ?? 0) + 1);
    const route = maze.route.join(' ');
    seedsPerRoute.set(route, (seedsPerRoute.get(route) ?? 0) + 1);
  }
});

test('every seed makes a solvable maze that starts with a pull', () => {
  assert.equal(problems.length, 0, `${problems.length} seeds are wrong, such as:\n${problems.slice(0, 5).join('\n')}`);
});

test('every number of moves from 18 to 48 has seeds, and those near a preset have the most', () => {
  const near = (moves: number) => [20, 30, 40].some((preset) => Math.abs(moves - preset) <= 2);
  assert.deepEqual([...seedsPerMoves.keys()].sort((a, b) => a - b), Array.from({ length: 31 }, (_, i) => 18 + i));
  for (const [moves, seeds] of seedsPerMoves) {
    if (near(moves)) assert.ok(seeds === 3302 || seeds === 3303, `${moves} moves has ${seeds} seeds`);
    else assert.equal(seeds, 1000, `${moves} moves has ${seeds} seeds`);
  }
});

test('hardly any two seeds share a way out', () => {
  // Someone who has solved one present should not know the way out of the next.
  const counts = [...seedsPerRoute.values()];
  const alone = counts.filter((seeds) => seeds === 1).length;
  assert.ok(alone >= 0.99 * 65536, `only ${alone} seeds have a way out of their own`);
  assert.ok(Math.max(...counts) <= 3, `${Math.max(...counts)} seeds share one way out`);
});
