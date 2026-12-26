// What step 2 shows during and after a maze run (one run at a time; messages from the Maker Session).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  initialRun, runReducer, whyNoDownload, MAZE_IN_PROGRESS, NO_DRAWER, NO_MAZE_YET,
  type MazeAcceptedView, type OfferedFile, type RunAction,
} from '../../src/domain/maker-session/index.ts';

const STATS = { moves: 31, pushes: 2, wrongTurns: 7, deadEnds: 9 };
// No map: the result then shows none, which the reducer must cope with.
const accepted = (seedUsed: number): MazeAcceptedView =>
  ({ kind: 'accepted', seedUsed, mazeKind: 'sparse', stats: STATS, exitCol: 1, moveSequence: '' });
const after = (...actions: RunAction[]) => actions.reduce(runReducer, initialRun);
/** A released drawer comes with its own file, and the solution sheet as a separate outcome. */
const file = (kind: OfferedFile['kind'], name: string): OfferedFile => ({ kind, name, bytes: new ArrayBuffer(0) });
const releasedParts = (seed: number) => ({
  drawer: { released: true as const, wallsBlocked: 56, file: file('stl', `3_Card_drawer_sparse_seed${seed}.stl`) },
  sheet: { file: file('png', `Solution_sheet_sparse_seed${seed}.png`) },
});

test('the page starts idle with the hint showing', () => {
  assert.deepEqual(initialRun, { running: false, started: false, status: '', alert: null, result: null });
});

test('start: running, building, earlier output cleared, hint hidden', () => {
  const s = after({ type: 'start' }, { type: 'finish', outcome: accepted(70) }, { type: 'start' });
  assert.equal(s.running, true);
  assert.equal(s.started, true);
  assert.equal(s.status, 'Building maze…');
  assert.equal(s.alert, null);
  assert.equal(s.result, null);
});

test('an accepted seed shows its stats and announces the seed used', () => {
  const s = after({ type: 'start' }, { type: 'finish', outcome: accepted(70) });
  assert.equal(s.running, false);
  assert.deepEqual(s.result, {
    seedUsed: 70, mazeKind: 'sparse', stats: STATS, label: '', labelStyle: 'binary', summary: null, released: false, map: null, routeShown: false,
  });
  assert.equal(s.status, 'Done. Using seed 70.');
  assert.equal(s.alert, null);
});

test('a dense maze is shown as dense', () => {
  const s = after({ type: 'start' }, { type: 'finish', outcome: { ...accepted(70), mazeKind: 'dense' } });
  assert.equal(s.result?.mazeKind, 'dense');
});

test('no seed found and a failed run are problems', () => {
  const none = after({ type: 'start' }, {
    type: 'finish', outcome: { kind: 'no-seed-fits', difficulty: { moves: 49, meaning: 'at-least' }, suggestion: 48, mazeKind: 'sparse' },
  });
  assert.deepEqual(none.alert, {
    text: 'No maze has at least 49 moves. Try 48 moves.', tone: 'problem',
  });
  assert.equal(none.result, null);
  assert.equal(none.status, '');
  const failed = after({ type: 'start' }, { type: 'finish', outcome: { kind: 'error' } });
  assert.deepEqual(failed.alert, { text: 'Something went wrong while building the maze. Please try again.', tone: 'problem' });
  assert.equal(failed.running, false);
});

test('a bad seed is a notice, clears earlier output and hides the hint without running', () => {
  const s = after({ type: 'start' }, { type: 'finish', outcome: accepted(70) }, { type: 'invalid', seedEntered: 'abc' });
  assert.deepEqual(s.alert, { text: 'Seed must be a whole number from 0 to 65535.', tone: 'notice' });
  assert.equal(s.running, false);
  assert.equal(s.result, null);
  assert.equal(s.status, '');
  assert.equal(s.started, true);
});

test('choosing nothing is a notice that clears earlier output without running', () => {
  const s = after({ type: 'start' }, { type: 'finish', outcome: accepted(70) }, { type: 'nothing-chosen' });
  assert.deepEqual(s.alert, { text: 'Choose a difficulty or enter a seed.', tone: 'notice' });
  assert.equal(s.running, false);
  assert.equal(s.result, null);
  assert.equal(s.status, '');
  assert.equal(s.started, true);
});

test('the drawer phases replace the building message', () => {
  assert.equal(after({ type: 'start' }, { type: 'phase', phase: 'modelling' }).status, 'Modelling drawer…');
  assert.equal(after({ type: 'start' }, { type: 'phase', phase: 'testing' }).status, 'Testing fit…');
  // @ts-expect-error a phase the page doesn't know leaves the status as it was
  assert.equal(after({ type: 'start' }, { type: 'phase', phase: 'other' }).status, 'Building maze…');
});

test('a released drawer shows its label and fit summary and offers downloads', () => {
  const outcome = { ...accepted(11893), label: '0010 1110 0111 0101', ...releasedParts(11893) } satisfies MazeAcceptedView;
  const s = after({ type: 'start' }, { type: 'finish', outcome });
  assert.equal(s.result?.label, '0010 1110 0111 0101');
  assert.equal(s.result?.summary,
    "Route clear · Exit clear · All 56 walls block · No sideways escape · Can't lift or over-push · First pull clear");
  assert.equal(s.result?.released, true);
  assert.equal(s.alert, null);
});

test('the result keeps the style its drawer was engraved in', () => {
  const outcome = { ...accepted(70), label: '0046h', labelStyle: 'hex' } satisfies MazeAcceptedView;
  assert.equal(after({ type: 'start' }, { type: 'finish', outcome }).result?.labelStyle, 'hex');
});

test('a drawer that failed a fit test shows the maze but no downloads, as a problem', () => {
  const outcome = { ...accepted(70), label: 'x', drawer: { released: false, failedTest: 'Walls block' } } satisfies MazeAcceptedView;
  const s = after({ type: 'start' }, { type: 'finish', outcome });
  assert.equal(s.result?.released, false);
  assert.equal(s.result?.summary, null);
  assert.deepEqual(s.alert, {
    text: "Seed 70's drawer failed the fit test 'Walls block', so it can't be downloaded. Please try another seed.",
    tone: 'problem',
  });
});

const released70 = {
  ...accepted(70), label: '0000 0000 0100 0110', ...releasedParts(70),
} satisfies MazeAcceptedView;
const made70: RunAction[] = [{ type: 'start' }, { type: 'finish', outcome: released70 }];

test('restyling keeps the maze on screen and withdraws its drawer', () => {
  const before = after(...made70);
  const s = after(...made70, { type: 'restyle' });
  assert.equal(s.running, true);
  assert.equal(s.status, 'Modelling drawer…');
  assert.deepEqual(s.result, { ...before.result, released: false, summary: null });
  assert.equal(whyNoDownload(s), MAZE_IN_PROGRESS);
});

test('a restyled maze shows its new label and keeps its solution as it was', () => {
  const outcome = { ...released70, label: '0046h', labelStyle: 'hex' } satisfies MazeAcceptedView;
  const s = after(...made70, { type: 'toggle-route' }, { type: 'restyle' }, { type: 'finish', outcome });
  assert.equal(s.result?.label, '0046h');
  assert.equal(s.result?.labelStyle, 'hex');
  assert.equal(s.result?.released, true);
  assert.equal(s.result?.routeShown, true);
  assert.equal(after(...made70, { type: 'toggle-route' }, ...made70).result?.routeShown, false, 'a new maze hides its solution');
});

test('restyling that breaks keeps the maze, with its last label and nothing to download', () => {
  const s = after(...made70, { type: 'restyle' }, { type: 'finish', outcome: { kind: 'error' } });
  assert.equal(s.running, false);
  assert.equal(s.alert?.tone, 'problem');
  assert.equal(s.result?.seedUsed, 70);
  assert.equal(s.result?.label, '0000 0000 0100 0110');
  assert.equal(s.result?.released, false);
  assert.equal(whyNoDownload(s), NO_DRAWER);
  assert.equal(after(...made70, { type: 'restyle' }, { type: 'finish', outcome: { kind: 'error' } }, { type: 'restyle' }).alert, null);
});

test('there is nothing to restyle without a maze', () => {
  assert.deepEqual(after({ type: 'restyle' }), initialRun);
});

test('only a released drawer can be downloaded; anything else says why not', () => {
  const start: RunAction = { type: 'start' };
  const released = { ...accepted(70), ...releasedParts(70) } satisfies MazeAcceptedView;
  const failed = { ...accepted(70), drawer: { released: false, failedTest: 'Walls block' } } satisfies MazeAcceptedView;
  assert.equal(whyNoDownload(initialRun), NO_MAZE_YET);
  assert.equal(whyNoDownload(after(start)), MAZE_IN_PROGRESS);
  assert.equal(whyNoDownload(after(start, { type: 'finish', outcome: released })), null);
  assert.equal(whyNoDownload(after(start, { type: 'finish', outcome: released }, start)), MAZE_IN_PROGRESS);
  const noDrawer: RunAction[] = [
    { type: 'finish', outcome: failed },
    { type: 'finish', outcome: { kind: 'error' } },
    { type: 'invalid', seedEntered: 'abc' },
    { type: 'nothing-chosen' },
    { type: 'refused', outcome: { kind: 'no-seed-fits', difficulty: { moves: 51, meaning: 'close' }, suggestion: 48, mazeKind: 'sparse' } },
  ];
  for (const action of noDrawer) {
    assert.equal(whyNoDownload(after(start, { type: 'finish', outcome: released }, action)), NO_DRAWER, JSON.stringify(action));
  }
});
