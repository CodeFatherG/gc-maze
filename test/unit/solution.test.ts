// The Solution Guide's building blocks: the map's walls and the step lists at their edges.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapWalls, stepLists } from '../../src/domain/solution-guide/solution.ts';
import { layOutMaze, GRIDS, type Cell } from '../../src/domain/maze-design/maze.ts';
import type { Wall } from '../../src/domain/solution-guide/solution.ts';

const { cols: COLS, rows: ROWS } = GRIDS.sparse;
const key = ([c1, r1, c2, r2]: Wall) => `${c1},${r1}-${c2},${r2}`;

test('a maze with every edge closed has walls round every cell except the exit gap', () => {
  const walls = mapWalls(() => false, 3).map(key);
  // Each cell's right and bottom edges, plus the top and left borders, minus the exit gap.
  assert.equal(walls.length, COLS * ROWS * 2 + COLS + ROWS - 1);
  assert.ok(!walls.includes(key([3, 15, 4, 15])), 'no wall across the exit');
  assert.ok(walls.includes(key([2, 15, 3, 15])) && walls.includes(key([4, 15, 5, 15])), 'the rest of the bottom is closed');
  assert.ok(walls.includes(key([0, 0, 1, 0])) && walls.includes(key([0, 0, 0, 1])), 'top and left borders');
  assert.ok(walls.includes(key([5, 14, 5, 15])), 'right border');
  assert.equal(new Set(walls).size, walls.length, 'no wall twice');
});

test('an open edge has no wall', () => {
  const isOpen = ([ac, ar]: Cell, [bc, br]: Cell) => ac === 0 && ar === 0 && ((bc === 1 && br === 0) || (bc === 0 && br === 1));
  const walls = mapWalls(isOpen, 0).map(key);
  assert.ok(!walls.includes(key([1, 0, 1, 1])), 'between (0,0) and (1,0)');
  assert.ok(!walls.includes(key([0, 1, 1, 1])), 'between (0,0) and (0,1)');
  assert.ok(walls.includes(key([1, 1, 1, 2])), 'a closed edge elsewhere');
});

test('every wall of a real maze is a unit segment on the grid', () => {
  const m = layOutMaze(70);
  for (const [c1, r1, c2, r2] of mapWalls(m.isOpen, m.exitCol)) {
    assert.equal(Math.abs(c2 - c1) + Math.abs(r2 - r1), 1);
    for (const v of [c1, c2]) assert.ok(v >= 0 && v <= COLS);
    for (const v of [r1, r2]) assert.ok(v >= 0 && v <= ROWS);
  }
});

test('a one-move route has a singular step', () => {
  assert.deepEqual(stepLists([[2, 0], [2, 1]]), {
    opening: ['Pull out 1 step', 'Pull the drawer all the way out'],
    closing: ['Push in 1 step', 'Closed: drawer is flush with the front'],
  });
});

test('a route with no moves has only the last lines', () => {
  assert.deepEqual(stepLists([[2, 0]]), {
    opening: ['Pull the drawer all the way out'],
    closing: ['Closed: drawer is flush with the front'],
  });
});
