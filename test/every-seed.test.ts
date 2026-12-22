// Every seed there is, so no Maker is ever told a seed can't be used. The mazes are checked here from their openings
// alone, with none of the site's own route finding, so a mistake there can't hide itself.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { layOutMaze, type LaidOutMaze } from '../src/maze/maze.ts';
import { fingerprintLine } from './support/fingerprint.ts';

const COLS = 5;
const ROWS = 15;
const CELLS = COLS * ROWS;
const START = 2;
const read = (name: string) => fs.readFileSync(new URL(name, import.meta.url), 'utf8');

/** What is wrong with a maze, or null: solvable everywhere by one route, starts with a pull, long enough, right exit and stats. */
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

  // Walk out from the start, counting the moves, push-backs and turns on the way to each position.
  const from = new Array<number>(CELLS).fill(-1);
  const moves = new Array<number>(CELLS).fill(0);
  const pushes = new Array<number>(CELLS).fill(0);
  const turns = new Array<number>(CELLS).fill(0);
  const queue = [START];
  from[START] = START;
  for (const a of queue) {
    for (const b of next[a]) {
      if (from[b] !== -1) continue;
      from[b] = a;
      moves[b] = moves[a] + 1;
      pushes[b] = pushes[a] + (b - a === -COLS ? 1 : 0);
      turns[b] = turns[a] + (a !== START && b - a !== a - from[a] ? 1 : 0);
      queue.push(b);
    }
  }
  if (queue.length !== CELLS) return `${queue.length} positions reached`;

  const end = (col: number) => (ROWS - 1) * COLS + col;
  const score = (col: number) => moves[end(col)] + 3 * pushes[end(col)] + turns[end(col)];
  const best = [0, 1, 3, 4].reduce((a, b) => (score(b) > score(a) ? b : a));
  if (maze.exitCol !== best) return `exit ${maze.exitCol}, but ${best} scores highest`;

  const route = [end(best)];
  while (route[0] !== START) route.unshift(from[route[0]]);
  if (route[1] !== START + COLS) return 'the first move is not a pull';
  if (moves[end(best)] < 30) return `only ${moves[end(best)]} moves`;
  const deadEnds = next.filter((n, cell) => n.length === 1 && cell !== START && cell !== end(best)).length;
  const counted = [moves[end(best)], pushes[end(best)], turns[end(best)], deadEnds];
  const { stats } = maze;
  if (String([stats.moves, stats.pushes, stats.turns, stats.deadEnds]) !== String(counted)) return `stats ${JSON.stringify(stats)}, but ${counted} counted`;
  if (String(maze.route.map(([c, r]) => r * COLS + c)) !== String(route)) return 'the route shown is not the way out';
  return null;
}

const problems: string[] = [];
const seedsPerSize = new Map<string, number>();
let fingerprint = '';

before(() => {
  const hash = createHash('sha256');
  for (let seed = 0; seed < 65536; seed++) {
    const maze = layOutMaze(seed);
    const wrong = maze.seed === seed ? problem(maze) : `says it is seed ${maze.seed}`;
    if (wrong) problems.push(`seed ${seed}: ${wrong}`);
    const size = `${maze.stats.moves}/${maze.stats.pushes}`;
    seedsPerSize.set(size, (seedsPerSize.get(size) ?? 0) + 1);
    hash.update(fingerprintLine(maze));
  }
  fingerprint = hash.digest('hex');
});

test('every seed makes a solvable maze that starts with a pull', () => {
  assert.equal(problems.length, 0, `${problems.length} seeds are wrong, such as:\n${problems.slice(0, 5).join('\n')}`);
});

test('every possible maze size has seeds, and sizes near a preset have the most', () => {
  const presets = [[30, 0], [45, 5], [50, 7]];
  const near = (size: string) => {
    const [moves, pushes] = size.split('/').map(Number);
    return presets.some(([m, p]) => Math.abs(moves - m) <= 2 && Math.abs(pushes - p) <= 1);
  };
  const sizes = [...seedsPerSize];
  assert.equal(sizes.length, 763, 'moves and push-backs that some route can have');
  const popular = sizes.filter(([size]) => near(size));
  assert.equal(popular.length, 36);
  for (const [size, seeds] of popular) assert.ok(seeds === 1416 || seeds === 1417, `${size} has ${seeds} seeds`);
  for (const [size, seeds] of sizes) if (!near(size)) assert.equal(seeds, 20, `${size} has ${seeds} seeds`);
});

test('the algorithm doc describes the mazes the site makes', () => {
  // The doc carries the fingerprint, so changing any maze without revisiting the doc fails here.
  const doc = read('../docs/maze-algorithm.md');
  assert.deepEqual(doc.match(/\b[0-9a-f]{64}\b/g), [fingerprint], 'the one fingerprint in the doc');
  assert.equal(JSON.parse(read('./fixtures/seed-mazes.json')).fingerprint, fingerprint, 'the recorded fingerprint');
  assert.match(doc, /```mermaid\n/, 'it has a diagram');
  assert.match(read('../README.md'), /\(docs\/maze-algorithm\.md\)/, 'the README links to it');
});
