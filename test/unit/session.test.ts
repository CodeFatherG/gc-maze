import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseSeed,
  describeOutcome,
  outcomeTone,
  checkMinimums,
  presetOf,
  INVALID_SEED_MESSAGE,
  NOTHING_CHOSEN,
  SEED_NOTE,
  MOVES_TOO_FEW,
  PUSHES_TOO_FEW,
  MOVES_NOT_WHOLE,
  PUSHES_NOT_WHOLE,
  drawerFileName,
  bundleFileName,
  sheetFileName,
  fitSummary,
} from '../../src/session/session.ts';
import type { MazeAcceptedView } from '../../src/worker/protocol.ts';

/** Maze Accepted as the page receives it; fields these messages don't read get plain values. */
const accepted = (fields: Pick<MazeAcceptedView, 'seedUsed'> & Partial<MazeAcceptedView>): MazeAcceptedView => ({
  kind: 'accepted',
  firstPullRequired: true,
  exitCol: 1,
  moveSequence: '',
  stats: { moves: 0, pushes: 0, turns: 0, deadEnds: 0 },
  map: { walls: [], route: [], exitCol: 1 },
  ...fields,
});

test('parseSeed accepts plain whole numbers 0..65535', () => {
  for (const [text, n] of [['70', 70], [' 70 ', 70], ['007', 7], ['0', 0], ['65535', 65535], ['\t11893\n', 11893], ['00000000070', 70], ['0'.repeat(40) + '65535', 65535], ['000', 0]] as const) {
    assert.equal(parseSeed(text), n, JSON.stringify(text));
  }
});

test('parseSeed refuses anything else', () => {
  for (const text of ['65536', '-1', '-0', '+5', '1e3', '12.5', '12.', 'abc', '', '  ', '0x10', '1 2', '٣', '99999999999999999999', '0'.repeat(30) + '65536', '1' + '0'.repeat(30), undefined, null]) {
    // @ts-expect-error the guard must also turn away a missing value, which the types already refuse
    assert.equal(parseSeed(text), null, JSON.stringify(text));
  }
});

test('describeOutcome: an accepted maze has nothing to warn about', () => {
  assert.deepEqual(describeOutcome(accepted({ seedUsed: 70 })), { alert: null });
});

test('describeOutcome: no seed fits, a refused difficulty and invalid seeds', () => {
  assert.deepEqual(
    describeOutcome({ kind: 'no-seed-fits', difficulty: { minMoves: 65, minPushes: 5 }, firstPull: true }),
    { alert: 'No seed has at least 65 moves and 5 push-backs with a first pull. Lower the minimums.' },
  );
  assert.deepEqual(
    describeOutcome({ kind: 'no-seed-fits', difficulty: { minMoves: 64, minPushes: 13 }, firstPull: false }),
    { alert: 'No seed has at least 64 moves and 13 push-backs. Lower the minimums.' },
  );
  assert.deepEqual(
    describeOutcome({ kind: 'invalid-difficulty', difficulty: { minMoves: 29, minPushes: 0 } }),
    { alert: "Moves can't be below 30 and push-backs can't be below 0, Easy's lowest." },
  );
  assert.deepEqual(describeOutcome({ kind: 'invalid-seed', seedEntered: -1 }), { alert: INVALID_SEED_MESSAGE });
  assert.equal(INVALID_SEED_MESSAGE, 'Seed must be a whole number from 0 to 65535.');
});

test('the page asks for a difficulty or a seed, and reminds the Maker to note the seed', () => {
  assert.equal(NOTHING_CHOSEN, 'Choose a difficulty or enter a seed.');
  assert.equal(SEED_NOTE, 'Note your seed to make this maze again.');
});

test("minimums below Easy or not whole are refused, naming Easy's floor", () => {
  assert.equal(MOVES_TOO_FEW, "Moves can't be below 30, Easy's lowest.");
  assert.equal(PUSHES_TOO_FEW, "Push-backs can't be below 0, Easy's lowest.");
  assert.equal(MOVES_NOT_WHOLE, 'Moves must be a whole number, 30 or more.');
  assert.equal(PUSHES_NOT_WHOLE, 'Push-backs must be a whole number, 0 or more.');
  assert.deepEqual(checkMinimums('45', '5'), { difficulty: { minMoves: 45, minPushes: 5 }, moves: null, pushes: null });
  assert.deepEqual(checkMinimums(' 30 ', '0'), { difficulty: { minMoves: 30, minPushes: 0 }, moves: null, pushes: null });
  assert.deepEqual(checkMinimums('1000', '99'), { difficulty: { minMoves: 1000, minPushes: 99 }, moves: null, pushes: null });
  assert.deepEqual(checkMinimums('29', '5'), { difficulty: null, moves: MOVES_TOO_FEW, pushes: null });
  assert.deepEqual(checkMinimums('45', '-1'), { difficulty: null, moves: null, pushes: PUSHES_TOO_FEW });
  assert.deepEqual(checkMinimums('-5', '-1'), { difficulty: null, moves: MOVES_TOO_FEW, pushes: PUSHES_TOO_FEW });
  for (const bad of ['12.5', 'abc', '', '  ', '1e2', '+5']) {
    assert.deepEqual(checkMinimums(bad, '5'), { difficulty: null, moves: MOVES_NOT_WHOLE, pushes: null }, JSON.stringify(bad));
    assert.deepEqual(checkMinimums('45', bad), { difficulty: null, moves: null, pushes: PUSHES_NOT_WHOLE }, JSON.stringify(bad));
  }
});

test('a preset is chosen only while the numbers match it', () => {
  assert.equal(presetOf('30', '0'), 'easy');
  assert.equal(presetOf('45', '5'), 'normal');
  assert.equal(presetOf('50', '7'), 'hard');
  assert.equal(presetOf(' 50 ', '07'), 'hard');
  for (const [m, p] of [['60', '5'], ['45', '6'], ['', ''], ['50', ''], ['abc', '7']]) assert.equal(presetOf(m, p), null, `${m}/${p}`);
});

test('describeOutcome: unknown outcome is a plain failure, not a crash', () => {
  // @ts-expect-error an outcome kind the page doesn't know must still give a message, not a crash
  assert.match(describeOutcome({ kind: 'weird' }).alert, /went wrong/);
});

test('files are named after the seed used', () => {
  assert.equal(drawerFileName(11893), '3_Card_drawer_seed11893.stl');
  assert.equal(bundleFileName(70), 'Gift_Card_Slide_and_Seek_seed70.zip');
  assert.equal(sheetFileName(70), 'Solution_sheet_seed70.png');
});

test('the fit summary reports the walls that blocked', () => {
  assert.equal(
    fitSummary(56),
    "Route clear · Exit clear · All 56 walls block · No sideways escape · Can't lift or over-push · First pull clear",
  );
});

test("the fit summary leaves out First pull clear when it wasn't tested", () => {
  assert.equal(
    fitSummary(56, { firstPull: false }),
    "Route clear · Exit clear · All 56 walls block · No sideways escape · Can't lift or over-push",
  );
});

test('describeOutcome: a drawer that failed a fit test names the test', () => {
  assert.deepEqual(
    describeOutcome(accepted({ seedUsed: 70, drawer: { released: false, failedTest: 'Walls block' } })),
    { alert: "Seed 70's drawer failed the fit test 'Walls block', so it can't be downloaded. Please try another seed." },
  );
  assert.deepEqual(
    describeOutcome(accepted({ seedUsed: 70, drawer: { released: true, wallsBlocked: 56, firstPullTested: true, files: [] } })),
    { alert: null },
  );
});

test("outcomeTone: a request that can't run is a notice", () => {
  assert.equal(outcomeTone({ kind: 'invalid-difficulty', difficulty: { minMoves: 29, minPushes: 0 } }), 'notice');
  assert.equal(outcomeTone({ kind: 'invalid-seed', seedEntered: 'abc' }), 'notice');
});

test('outcomeTone: no seed found and failed runs are problems', () => {
  assert.equal(outcomeTone({ kind: 'no-seed-fits', difficulty: { minMoves: 65, minPushes: 5 }, firstPull: true }), 'problem');
  assert.equal(outcomeTone({ kind: 'error' }), 'problem');
  // @ts-expect-error an outcome kind the page doesn't know is treated as a failed run
  assert.equal(outcomeTone({ kind: 'weird' }), 'problem');
});

test('outcomeTone: an accepted maze has no message tone', () => {
  assert.equal(outcomeTone(accepted({ seedUsed: 70 })), null);
});

test('outcomeTone: a drawer that failed a fit test is a problem', () => {
  assert.equal(
    outcomeTone(accepted({ seedUsed: 70, drawer: { released: false, failedTest: 'Walls block' } })),
    'problem',
  );
  assert.equal(outcomeTone(accepted({ seedUsed: 70, drawer: { released: true, wallsBlocked: 0, firstPullTested: true, files: [] } })), null);
});
