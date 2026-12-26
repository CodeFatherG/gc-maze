// The algorithm's published examples: a seed must keep giving the same maze, or a reprinted drawer or a noted seed would
// no longer match the present it was made for.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layOutMaze } from '../src/domain/maze-design/maze.ts';
import { publishedMazes } from './support/published-mazes.ts';

/** The first and last seeds, ordinary ones, one that needed looser limits, and the one that takes the most tries. */
const COVERED = { sparse: [0, 1, 42, 70, 12345, 65535, 131, 64743], dense: [0, 1, 42, 70, 12345, 65535, 272, 53006] };

for (const mazeKind of ['sparse', 'dense'] as const) {
  const { examples } = publishedMazes[mazeKind];
  test(`the ${mazeKind} examples cover the first, the last and the slowest seeds`, () => {
    assert.deepEqual(examples.map((e) => e.seed), COVERED[mazeKind]);
  });

  for (const example of examples) {
    test(`seed ${example.seed} makes its published ${mazeKind} maze`, () => {
      const maze = layOutMaze(example.seed, mazeKind);
      assert.equal(maze.difficulty.dial, example.dial, 'dial');
      assert.equal(maze.attempt, example.try, 'try');
      assert.equal(maze.exitCol, example.exitCol, 'exit column');
      assert.equal(maze.moveSequence, example.route, 'move sequence');
      assert.deepEqual(maze.stats, { moves: example.moves, pushes: example.pushes, wrongSlides: example.wrongSlides });
    });
  }
}
