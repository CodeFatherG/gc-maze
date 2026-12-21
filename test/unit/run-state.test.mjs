// #17: what step 2 shows during and after a maze run (one run at a time; messages from the Maker Session).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialRun, runReducer } from '../../src/run/run-state.js';

const STATS = { moves: 46, pushes: 6, turns: 28, deadEnds: 13 };
const accepted = (seedEntered, seedUsed) => ({ kind: 'accepted', seedEntered, seedUsed, stats: STATS });
const after = (...actions) => actions.reduce(runReducer, initialRun);

test('the page starts idle with the hint showing', () => {
  assert.deepEqual(initialRun, { running: false, started: false, status: '', alert: null, result: null });
});

test('start: running, building, earlier output cleared, hint hidden', () => {
  const s = after({ type: 'start' }, { type: 'finish', outcome: accepted(70, 70) }, { type: 'start' });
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
  const s = after({ type: 'start' }, { type: 'finish', outcome: accepted(70, 70) });
  assert.equal(s.running, false);
  assert.deepEqual(s.result, { seedUsed: 70, stats: STATS, note: null });
  assert.equal(s.status, 'Done. Using seed 70.');
  assert.equal(s.alert, null);
});

test('a search that moved on says which seed it used', () => {
  const s = after({ type: 'start' }, { type: 'finish', outcome: accepted(2, 70) });
  assert.equal(s.result.note, "Seed 2 didn't pass, so I used seed 70");
});

test('a rejected seed is a notice, with no result', () => {
  const s = after({ type: 'start' }, { type: 'finish', outcome: { kind: 'rejected', reason: 'too-easy', seedEntered: 42 } });
  assert.deepEqual(s.alert, { text: 'Seed 42 is too easy. Turn on search or pick another seed.', tone: 'notice' });
  assert.equal(s.result, null);
  assert.equal(s.status, '');
  assert.equal(s.running, false);
});

test('no seed found and a failed run are problems', () => {
  const none = after({ type: 'start' }, { type: 'finish', outcome: { kind: 'exhausted', seedEntered: 65482 } });
  assert.deepEqual(none.alert, { text: 'No seed from 65482 to 65535 passed. Pick a lower seed.', tone: 'problem' });
  const failed = after({ type: 'start' }, { type: 'finish', outcome: { kind: 'error' } });
  assert.deepEqual(failed.alert, { text: 'Something went wrong while building the maze. Please try again.', tone: 'problem' });
  assert.equal(failed.running, false);
});

test('a bad seed is a notice, clears earlier output and hides the hint without running', () => {
  const s = after({ type: 'start' }, { type: 'finish', outcome: accepted(70, 70) }, { type: 'invalid', seedEntered: 'abc' });
  assert.deepEqual(s.alert, { text: 'Seed must be a whole number from 0 to 65535.', tone: 'notice' });
  assert.equal(s.running, false);
  assert.equal(s.result, null);
  assert.equal(s.status, '');
  assert.equal(s.started, true);
});
