// The algorithm's published examples: a seed must keep giving the same maze, or a reprinted drawer or a noted seed would
// no longer match the present it was made for.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { layOutMaze } from '../src/domain/maze-design/maze.ts';

interface Example {
  seed: number;
  moves: number;
  pushes: number;
  exitCol: number;
  route: string;
}
const published: { examples: Example[]; dense: { examples: Example[] } } = JSON.parse(
  fs.readFileSync(new URL('./fixtures/seed-mazes.json', import.meta.url), 'utf8'),
);

for (const [mazeKind, examples] of [['sparse', published.examples], ['dense', published.dense.examples]] as const) {
  test(`the ${mazeKind} examples cover the first and last seeds`, () => {
    assert.deepEqual(examples.map((e) => e.seed), [0, 1, 42, 70, 11893, 65535]);
  });

  for (const example of examples) {
    test(`seed ${example.seed} makes its published ${mazeKind} maze`, () => {
      const maze = layOutMaze(example.seed, mazeKind);
      assert.equal(maze.exitCol, example.exitCol, 'exit column');
      assert.equal(maze.stats.moves, example.moves, 'moves');
      assert.equal(maze.stats.pushes, example.pushes, 'push-backs');
      assert.equal(maze.moveSequence, example.route, 'move sequence');
    });
  }
}
