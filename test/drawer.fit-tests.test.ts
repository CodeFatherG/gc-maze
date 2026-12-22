// Every fit test runs, and each one catches a drawer or box with its fault, so no faulty drawer is released.
// Each fault breaks a good seed 11893 drawer (or the box) in one way, as the STL acceptance suite's
// test_checks_catch_faults.py does; other tests may fail too, but the named one must.
import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { layOutMaze, COLS, ROWS, type Cell, type LaidOutMaze } from '../src/maze/maze.ts';
import { loadEngine } from '../src/drawer/engine.ts';
import { buildDrawer, buildShell, type ShellParts } from '../src/drawer/drawer.ts';
import { toBinaryStl } from '../src/drawer/stl.ts';
import { runFitTests, FIT_TESTS, type FitTestName, type FitTestParts, type FitTestReport } from '../src/drawer/fit-tests.ts';
import { colX, rowY, FLOOR, SLOT_TOP, GROOVE_D, PANEL_T, PIN_Y, W } from './support/stl-check.ts';

const NAMES = [
  'Logic',
  'Route clear',
  'Exit clear',
  'Walls block',
  'No sideways escape',
  'No second exit',
  'No over-push',
  'First pull clear',
  'No lift',
  'Closed mesh',
];
const BODY_L = 92.5;

let M: ManifoldToplevel;
let maze: LaidOutMaze;
let drawer: Manifold;
let box: ShellParts;
let stl: Uint8Array;

before(async () => {
  M = await loadEngine();
  maze = layOutMaze(11893);
  drawer = buildDrawer(M, maze);
  box = buildShell(M);
  stl = toBinaryStl(M, drawer, maze.seed);
});

/** Box in the drawer's own frame (panel front y = 0, centred on x = 0). */
const block = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => M.Manifold.cube([x1 - x0, y1 - y0, z1 - z0]).translate([x0, y0, z0]);

function check(parts: Partial<FitTestParts>): FitTestReport {
  return runFitTests(M, { maze, drawer, shell: box.shell, stl, ...parts }, { stopAtFirstFailure: false });
}

function assertCaught(result: FitTestReport, name: FitTestName): void {
  const entry = result.results.find((r) => r.name === name);
  assert.ok(entry, `"${name}" is reported`);
  assert.equal(entry.passed, false, `"${name}" catches the fault`);
  assert.equal(result.passed, false, 'the drawer is not released');
}

test('the fit tests are the reference generator\'s, in its order', () => {
  assert.deepEqual([...FIT_TESTS], NAMES);
});

test('every fit test passes on the seed 11893 drawer with 56 walls', () => {
  const result = check({});
  assert.equal(result.passed, true);
  assert.equal(result.failedTest, null);
  assert.equal(result.wallsBlocked, 56);
  assert.deepEqual(result.results.map((r) => r.name), NAMES);
  assert.ok(result.results.every((r) => r.passed), JSON.stringify(result.results));
});

test('Logic catches an extra opening', () => {
  let extra: Cell | null = null;
  for (let r = 0; r < ROWS && !extra; r++) {
    for (let c = 0; c < COLS - 1 && !extra; c++) {
      if (!maze.isOpen([c, r], [c + 1, r])) extra = [c, r];
    }
  }
  const gap = extra!; // seed 11893 has closed walls, so one is always found
  const same = (a: Cell, b: Cell) => a[0] === b[0] && a[1] === b[1];
  const isOpen = (a: Cell, b: Cell) => {
    const right: Cell = [gap[0] + 1, gap[1]];
    if ((same(a, gap) && same(b, right)) || (same(a, right) && same(b, gap))) return true;
    return maze.isOpen(a, b);
  };
  assertCaught(check({ maze: { ...maze, isOpen } }), 'Logic');
});

test('Route clear catches a blocked groove', () => {
  const [a, b] = [maze.route[5], maze.route[6]];
  const mx = (colX(a[0]) + colX(b[0])) / 2;
  const my = (rowY(a[1]) + rowY(b[1])) / 2;
  const bad = drawer.add(block(mx - 2.2, my - 2.2, 0, mx + 2.2, my + 2.2, GROOVE_D + 0.1));
  assertCaught(check({ drawer: bad }), 'Route clear');
});

test('Exit clear catches a blocked exit channel', () => {
  const x = colX(maze.exitCol);
  const y = rowY(ROWS - 1) + 4;
  const bad = drawer.add(block(x - 2.2, y, 0, x + 2.2, y + 3, GROOVE_D + 0.1));
  assertCaught(check({ drawer: bad }), 'Exit clear');
});

test('Walls block catches a box with no pin', () => {
  const pin = M.Manifold.cylinder(3, 2.0, 2.0, 32).translate([0, PIN_Y, FLOOR]);
  assertCaught(check({ shell: box.shell.subtract(pin) }), 'Walls block');
});

test('No sideways escape catches missing side walls', () => {
  const band = block(-W, -50, FLOOR, W, 150, SLOT_TOP);
  assertCaught(check({ shell: box.shell.subtract(band) }), 'No sideways escape');
});

test('No second exit catches an extra exit channel', () => {
  const c = [0, 1, 3, 4].find((col) => col !== maze.exitCol)!; // four exit columns, one taken
  const x = colX(c);
  const y = rowY(ROWS - 1);
  const bad = drawer.subtract(block(x - 2, y - 2, -1, x + 2, PANEL_T + BODY_L + 1, GROOVE_D));
  assertCaught(check({ drawer: bad }), 'No second exit');
});

test('No over-push catches missing stops', () => {
  const band = block(-W, -50, FLOOR, W, 150, SLOT_TOP);
  assertCaught(check({ shell: box.shell.subtract(band) }), 'No over-push');
});

test('First pull clear catches a blocked first step', () => {
  const y = (rowY(0) + rowY(1)) / 2;
  const bad = drawer.add(block(-2.2, y - 2.2, 0, 2.2, y + 2.2, GROOVE_D + 0.1));
  assertCaught(check({ drawer: bad }), 'First pull clear');
});

test('No lift catches a missing box top', () => {
  assertCaught(check({ shell: box.lower }), 'No lift');
});

test('Closed mesh catches a missing triangle', () => {
  const view = new DataView(stl.buffer, stl.byteOffset, stl.byteLength);
  const count = view.getUint32(80, true);
  const holed = new Uint8Array(stl.subarray(0, 84 + 50 * (count - 1)));
  new DataView(holed.buffer).setUint32(80, count - 1, true);
  assertCaught(check({ stl: holed }), 'Closed mesh');
});

test('stopping at the first failure names that test', () => {
  const pin = M.Manifold.cylinder(3, 2.0, 2.0, 32).translate([0, PIN_Y, FLOOR]);
  const result = runFitTests(M, { maze, drawer, shell: box.shell.subtract(pin), stl });
  assert.equal(result.passed, false);
  assert.equal(result.failedTest, 'Walls block');
});

test("a drawer whose first pull isn't required passes without First pull clear, and fails it when it is required", () => {
  // Seed 2's first move is a slide, not a pull: its first step is walled, which only First pull clear objects to.
  const noPull = layOutMaze(2);
  const noPullDrawer = buildDrawer(M, noPull);
  try {
    const parts = { maze: noPull, drawer: noPullDrawer, shell: box.shell, stl: toBinaryStl(M, noPullDrawer, noPull.seed) };
    const optional = runFitTests(M, parts, { stopAtFirstFailure: false, firstPullRequired: false });
    assert.equal(optional.passed, true, JSON.stringify(optional.results));
    assert.deepEqual(optional.results.map((r) => r.name), NAMES.filter((n) => n !== 'First pull clear'));
    const required = runFitTests(M, parts, { stopAtFirstFailure: false });
    assert.equal(required.passed, false);
    assert.equal(required.failedTest, 'First pull clear');
  } finally {
    noPullDrawer.delete();
  }
});
