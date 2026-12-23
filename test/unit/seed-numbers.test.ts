// Every seed gets a size of maze, and no seed is left over.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { numbersFor, seedShares } from '../../src/domain/maze-design/seed-numbers.ts';

test('the shares add up to every seed, and each size gets the seeds it is due', () => {
  const shares = seedShares();
  assert.equal(shares.reduce((n, { seeds }) => n + seeds, 0), 65536);
  const given = new Map<object, number>();
  for (let seed = 0; seed < 65536; seed++) given.set(numbersFor(seed), (given.get(numbersFor(seed)) ?? 0) + 1);
  for (const size of shares) assert.equal(given.get(size), size.seeds, `${size.moves}/${size.pushes}`);
});

test('neighbouring seeds make mazes of different sizes', () => {
  // A Maker who tries the next seed should get something new.
  for (let seed = 0; seed < 65535; seed++) assert.notEqual(numbersFor(seed), numbersFor(seed + 1), `seeds ${seed} and ${seed + 1}`);
});
