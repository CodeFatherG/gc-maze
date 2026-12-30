// Maker Session owns the run: it asks Maze Design for the maze, Drawer Production for the drawer and Solution Guide
// for the sheet, and hands the page one outcome. The drawer and the sheet arrive as separate outcomes, and a drawer
// that fails a fit test never gets a sheet, so nothing that might fail in the hand can be printed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runMaze } from '../../src/application/maker-session/run.ts';
import type { RunOutcome, RunPhase, RunRequest } from '../../src/domain/maker-session/index.ts';
import type { SheetLayout } from '../../src/domain/solution-guide/index.ts';
import { SHEET_LICENCE } from '../support/licence.ts';

const DOT_KEY = '  (big dot = 1, small dot = 0, MSB on the left)';
const PNG = [137, 80, 78, 71, 13, 10, 26, 10];

/** Runs one request with a painter that records each sheet it is asked to paint (Node has no canvas) and ends each with its number. */
async function run(request: RunRequest) {
  const phases: RunPhase[] = [];
  const painted: SheetLayout[] = [];
  const paint = async (layout: SheetLayout) => {
    painted.push(layout);
    return new Uint8Array([...PNG, painted.length]);
  };
  const outcome = await runMaze(request, { onPhase: (phase) => phases.push(phase), paint });
  return { outcome, phases, painted };
}

/** The accepted outcome, or undefined, so a wrong outcome fails the assertion that reads it. */
const accepted = (outcome: RunOutcome) => (outcome.kind === 'accepted' ? outcome : undefined);
const texts = (layout: SheetLayout | undefined) =>
  (layout?.ops ?? []).flatMap((op) => (op.op === 'text' ? [op.text] : []));

test('a released run gives the drawer once and its solution sheet twice, for a card and for cash, so changing the gift needs no new run', async () => {
  const { outcome, phases, painted } = await run({ by: 'seed', seed: 70 });
  assert.deepEqual(phases, ['modelling', 'testing']);
  const maze = accepted(outcome);
  assert.equal(maze?.seedUsed, 70);
  assert.equal(maze?.mazeKind, 'sparse');
  assert.deepEqual([maze?.map?.cols, maze?.map?.rows], [5, 15]);
  assert.deepEqual(maze?.difficulty.levels, ['easy', 'normal']);
  assert.deepEqual(maze?.stats, { moves: 12, pushes: 1, wrongSlides: 14 });
  const drawer = maze?.drawer;
  assert.equal(drawer?.released, true);
  assert.equal(drawer?.released && drawer.wallsBlocked, 56);
  assert.equal(drawer?.released && drawer.file.kind, 'stl');
  assert.equal(drawer?.released && drawer.file.name, '3_Card_drawer_sparse_seed70.stl');
  assert.ok(drawer?.released && drawer.file.bytes instanceof ArrayBuffer, 'the drawer file can be handed to the page');
  assert.match(
    new TextDecoder().decode(drawer?.released ? drawer.file.bytes.slice(0, 80) : new ArrayBuffer(0)),
    /^Gift Card Slide & Seek drawer seed 70 /,
  );
  assert.equal(maze?.sheet?.file.kind, 'png');
  assert.equal(maze?.sheet?.file.name, 'Solution_sheet_sparse_seed70.png');
  assert.equal(maze?.sheet?.cashFile.kind, 'png');
  assert.equal(maze?.sheet?.cashFile.name, 'Solution_sheet_sparse_seed70.png');
  for (const [i, file] of [maze?.sheet?.file, maze?.sheet?.cashFile].entries()) {
    assert.ok(file?.bytes instanceof ArrayBuffer, 'the sheet file can be handed to the page');
    assert.deepEqual([...new Uint8Array(file.bytes)], [...PNG, i + 1]);
  }
  assert.equal(painted.length, 2);
  for (const sheet of painted) assert.ok(texts(sheet).includes(SHEET_LICENCE), 'the sheet says who to credit and under which licence');
  assert.deepEqual(painted.map((sheet) => texts(sheet).some((text) => text.includes("card's front end"))), [true, false]);
  assert.deepEqual(painted.map((sheet) => texts(sheet).some((text) => text.includes('fold the note'))), [false, true]);
});

test('a dense run gives a dense maze, drawer, sheet and map', async () => {
  const { outcome, painted } = await run({ by: 'seed', seed: 70, mazeKind: 'dense' });
  const maze = accepted(outcome);
  assert.equal(maze?.mazeKind, 'dense');
  assert.equal(maze?.drawer?.released && maze.drawer.wallsBlocked, 126);
  assert.equal(maze?.drawer?.released && maze.drawer.file.name, '3_Card_drawer_dense_seed70.stl');
  assert.equal(maze?.sheet?.file.name, 'Solution_sheet_dense_seed70.png');
  assert.deepEqual([maze?.map?.cols, maze?.map?.rows], [7, 22]);
  assert.equal(maze?.map?.walls.length, 126 + 2 * (7 + 22) - 1, 'the walls inside and the border, open at the exit');
  assert.ok(texts(painted[0]).some((text) => text.includes('dense maze, seed 70')));
});

test('a drawer that fails a fit test gets no solution sheet', async () => {
  const { outcome, painted } = await run({ by: 'seed', seed: 70, fault: 'no-pin' });
  const maze = accepted(outcome);
  assert.deepEqual(maze?.drawer, { released: false, failedTest: 'Walls block' });
  assert.equal(maze?.sheet, undefined);
  assert.equal(painted.length, 0);
});

test('a request Maze Design refuses never reaches the drawer', async () => {
  const invalid = await run({ by: 'seed', seed: 70000 });
  assert.equal(invalid.outcome.kind, 'invalid-seed');
  assert.deepEqual(invalid.phases, []);
  assert.equal(invalid.painted.length, 0);
});

test('the sheet shows the label the drawer was engraved with', async () => {
  const { outcome, painted } = await run({ by: 'seed', seed: 70, labelStyle: 'hex' });
  assert.equal(accepted(outcome)?.label, '0046h');
  assert.equal(accepted(outcome)?.labelStyle, 'hex');
  assert.ok(texts(painted[0]).includes('  0046h'), 'the sheet shows the hex label');
  assert.ok(!texts(painted[0]).includes(DOT_KEY), 'a hex label has no dots to explain');
});

test('a run picked by level uses the seed it settled on', async () => {
  const { outcome } = await run({ by: 'level', start: 71, level: 'normal' });
  const maze = accepted(outcome);
  assert.equal(maze?.seedUsed, 72);
  assert.deepEqual(maze?.difficulty.levels, ['normal']);
  assert.equal(maze?.drawer?.released && maze.drawer.file.name, '3_Card_drawer_sparse_seed72.stl');
  assert.equal(maze?.sheet?.file.name, 'Solution_sheet_sparse_seed72.png');
});
