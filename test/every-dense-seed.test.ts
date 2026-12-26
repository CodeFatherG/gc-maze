// Every dense maze there is, so no Maker is ever told a seed can't be used.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { Worker } from 'node:worker_threads';
import type { CheckedSeeds, SeedShareToCheck } from './support/check-dense-seeds.ts';

const SHARES = 4;

const checkShare = (workerData: SeedShareToCheck): Promise<CheckedSeeds> =>
  new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./support/check-dense-seeds.ts', import.meta.url), { workerData });
    worker.once('message', resolve);
    worker.once('error', reject);
    worker.once('exit', () => reject(new Error('the check stopped without a result')));
  });

const problems: string[] = [];
const seedsPerMoves = new Map<number, number>();
const seedsPerRoute = new Map<string, number>();
const count = <K>(counts: Map<K, number>, key: K) => counts.set(key, (counts.get(key) ?? 0) + 1);

before(async () => {
  const shares = await Promise.all(Array.from({ length: SHARES }, (_, first) => checkShare({ first, of: SHARES })));
  for (const share of shares) {
    problems.push(...share.problems);
    for (const moves of share.moves) count(seedsPerMoves, moves);
    for (const route of share.routes) count(seedsPerRoute, route);
  }
});

test('every seed makes a solvable dense maze that starts with a pull of two steps or more', () => {
  assert.equal(problems.length, 0, `${problems.length} seeds are wrong, such as:\n${problems.slice(0, 5).join('\n')}`);
  assert.equal([...seedsPerMoves.values()].reduce((a, b) => a + b, 0), 65536);
});

test('every number of moves from 40 to 100 has seeds, and those near a preset have the most', () => {
  const near = (moves: number) => [50, 70, 90].some((preset) => Math.abs(moves - preset) <= 2);
  assert.deepEqual([...seedsPerMoves.keys()].sort((a, b) => a - b), Array.from({ length: 61 }, (_, i) => 40 + i));
  for (const [moves, seeds] of seedsPerMoves) {
    if (near(moves)) assert.ok(seeds === 2835 || seeds === 2836, `${moves} moves has ${seeds} seeds`);
    else assert.equal(seeds, 500, `${moves} moves has ${seeds} seeds`);
  }
});

test('hardly any two seeds share a way out', () => {
  // Someone who has solved one present should not know the way out of the next.
  const counts = [...seedsPerRoute.values()];
  const alone = counts.filter((seeds) => seeds === 1).length;
  assert.ok(alone >= 0.99 * 65536, `only ${alone} seeds have a way out of their own`);
});
