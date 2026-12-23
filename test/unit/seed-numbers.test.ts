// Every seed gets a number of moves, and no seed is left over.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { movesFor, SEED_COUNT, SEED_SHARES } from '../../src/domain/maze-design/seed-numbers.ts';

test('the shares add up to every seed, and each number of moves gets the seeds it is due', () => {
  assert.equal(SEED_COUNT, 65536);
  assert.equal(SEED_SHARES.reduce((n, { seeds }) => n + seeds, 0), 65536);
  const given = new Map<number, number>();
  for (let seed = 0; seed < 65536; seed++) given.set(movesFor(seed), (given.get(movesFor(seed)) ?? 0) + 1);
  assert.equal(given.size, SEED_SHARES.length);
  for (const { moves, seeds } of SEED_SHARES) assert.equal(given.get(moves), seeds, `${moves} moves`);
});

test('neighbouring seeds make mazes with different numbers of moves', () => {
  // A Maker who tries the next seed should get something new.
  for (let seed = 0; seed < 65535; seed++) assert.notEqual(movesFor(seed), movesFor(seed + 1), `seeds ${seed} and ${seed + 1}`);
});
