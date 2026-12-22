// Every golden maze (from the reference generator) is laid out identically, so a seed gives the reference's maze.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { layOutMaze, COLS, ROWS } from '../src/maze/maze.ts';

const golden: Array<{ seed: number } & Record<string, unknown>> = JSON.parse(
  fs.readFileSync(new URL('./fixtures/golden-mazes.json', import.meta.url), 'utf8'),
);

test('the golden fixture has the reference seeds', () => {
  assert.deepEqual(
    golden.map((g) => g.seed),
    [0, 1, 2, 22, 42, 75, 1471, 9999, 65535],
  );
});

for (const g of golden) {
  test(`golden maze ${g.seed} matches the reference`, () => {
    const maze = layOutMaze(g.seed);
    assert.equal(maze.exitCol, g.exit_col, 'exit column');
    assert.equal(maze.stats.moves, g.moves, 'moves');
    assert.equal(maze.stats.pushes, g.pushes, 'push-backs');
    assert.equal(maze.stats.turns, g.turns, 'turns');
    assert.equal(maze.stats.deadEnds, g.dead_ends, 'dead ends');
    assert.equal(maze.moveSequence, g.moves_string, 'move sequence');

    let bits = '';
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        bits += maze.isOpen([c, r], [c + 1, r]) ? '1' : '0';
        bits += maze.isOpen([c, r], [c, r + 1]) ? '1' : '0';
      }
    }
    assert.equal(bits, g.open_bits, 'openings');
  });
}
