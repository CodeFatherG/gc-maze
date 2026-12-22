// What step 2 shows during and after a maze run (one run at a time; messages from the Maker Session).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialRun, runReducer, type RunAction } from '../../src/run/run-state.ts';
import type { MazeAcceptedView } from '../../src/worker/protocol.ts';

const STATS = { moves: 46, pushes: 6, turns: 28, deadEnds: 13 };
// No map: the result then shows none, which the reducer must cope with.
const accepted = (seedUsed: number): MazeAcceptedView =>
  ({ kind: 'accepted', seedUsed, firstPullRequired: true, stats: STATS, exitCol: 1, moveSequence: '' });
const after = (...actions: RunAction[]) => actions.reduce(runReducer, initialRun);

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

test('progress says which seed is being tried', () => {
  assert.equal(after({ type: 'start' }, { type: 'progress', seed: 12 }).status, 'Building maze… (trying seed 12)');
});

test('an accepted seed shows its stats and announces the seed used', () => {
  const s = after({ type: 'start' }, { type: 'finish', outcome: accepted(70) });
  assert.equal(s.running, false);
  assert.deepEqual(s.result, {
    seedUsed: 70, stats: STATS, label: '', summary: null, released: false, map: null, routeShown: false,
  });
  assert.equal(s.status, 'Done. Using seed 70.');
  assert.equal(s.alert, null);
});

test('no seed found and a failed run are problems', () => {
  const none = after({ type: 'start' }, {
    type: 'finish', outcome: { kind: 'no-seed-fits', difficulty: { minMoves: 65, minPushes: 5 }, firstPull: true },
  });
  assert.deepEqual(none.alert, {
    text: 'No seed has at least 65 moves and 5 push-backs with a first pull. Lower the minimums.', tone: 'problem',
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
  const outcome = { ...accepted(11893), label: '0010 1110 0111 0101', drawer: { released: true, wallsBlocked: 56, firstPullTested: true, files: [] } } satisfies MazeAcceptedView;
  const s = after({ type: 'start' }, { type: 'finish', outcome });
  assert.equal(s.result?.label, '0010 1110 0111 0101');
  assert.equal(s.result?.summary,
    "Route clear · Exit clear · All 56 walls block · No sideways escape · Can't lift or over-push · First pull clear");
  assert.equal(s.result?.released, true);
  assert.equal(s.alert, null);
});

test("a released drawer whose first pull wasn't tested leaves it out of the summary", () => {
  const outcome = { ...accepted(2), firstPullRequired: false, label: 'x',
    drawer: { released: true, wallsBlocked: 56, firstPullTested: false, files: [] } } satisfies MazeAcceptedView;
  const s = after({ type: 'start' }, { type: 'finish', outcome });
  assert.equal(s.result?.summary, "Route clear · Exit clear · All 56 walls block · No sideways escape · Can't lift or over-push");
  assert.equal(s.result?.released, true);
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
