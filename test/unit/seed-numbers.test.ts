// Every seed gets a number of moves, and no seed is left over.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAZE_KINDS } from '../../src/domain/maze-design/grid.ts';
import { movesFor, SEED_COUNT, SEED_SHARES } from '../../src/domain/maze-design/seed-numbers.ts';

for (const mazeKind of MAZE_KINDS) {
  test(`${mazeKind}: the shares add up to every seed, and each number of moves gets the seeds it is due`, () => {
    const shares = SEED_SHARES[mazeKind];
    assert.equal(SEED_COUNT, 65536);
    assert.equal(shares.reduce((n, { seeds }) => n + seeds, 0), 65536);
    const given = new Map<number, number>();
    for (let seed = 0; seed < 65536; seed++) given.set(movesFor(seed, mazeKind), (given.get(movesFor(seed, mazeKind)) ?? 0) + 1);
    assert.equal(given.size, shares.length);
    for (const { moves, seeds } of shares) assert.equal(given.get(moves), seeds, `${moves} moves`);
  });

  test(`${mazeKind}: neighbouring seeds make mazes with different numbers of moves`, () => {
    // A Maker who tries the next seed should get something new.
    for (let seed = 0; seed < 65535; seed++) {
      assert.notEqual(movesFor(seed, mazeKind), movesFor(seed + 1, mazeKind), `seeds ${seed} and ${seed + 1}`);
    }
  });
}
