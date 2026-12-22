import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseSeed,
  describeOutcome,
  outcomeTone,
  checkNumbers,
  presetOf,
  rangeText,
  INVALID_SEED_MESSAGE,
  NOTHING_CHOSEN,
  SEED_NOTE,
  MOVES_TOO_FEW,
  PUSHES_TOO_FEW,
  MOVES_NOT_WHOLE,
  PUSHES_NOT_WHOLE,
  bundleFileName,
  PRINT_NOTES_FILE,
  fitSummary,
  type MazeAcceptedView,
  type OfferedFile,
} from '../../src/domain/maker-session/index.ts';

/** A released drawer's file; these messages never read its bytes. */
const drawerFile: OfferedFile = { kind: 'stl', name: '3_Card_drawer_seed70.stl', bytes: new ArrayBuffer(0) };

/** Maze Accepted as the page receives it; fields these messages don't read get plain values. */
const accepted = (fields: Pick<MazeAcceptedView, 'seedUsed'> & Partial<MazeAcceptedView>): MazeAcceptedView => ({
  kind: 'accepted',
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
    describeOutcome({ kind: 'no-seed-fits', difficulty: { moves: 75, pushes: 5, meaning: 'at-least' }, suggestion: { moves: 74, pushes: 5 } }),
    { alert: 'No maze has at least 75 moves and 5 push-backs. Try 74 moves and 5 push-backs.' },
  );
  assert.deepEqual(
    describeOutcome({ kind: 'no-seed-fits', difficulty: { moves: 30, pushes: 12, meaning: 'close' }, suggestion: { moves: 30, pushes: 7 } }),
    { alert: 'No maze has close to 30 moves and 12 push-backs. Try 30 moves and 7 push-backs.' },
  );
  assert.deepEqual(
    describeOutcome({ kind: 'invalid-difficulty', difficulty: { moves: 29, pushes: 0, meaning: 'close' } }),
    { alert: "Moves can't be below 30 and push-backs can't be below 0, Easy's lowest." },
  );
  assert.deepEqual(describeOutcome({ kind: 'invalid-seed', seedEntered: -1 }), { alert: INVALID_SEED_MESSAGE });
  assert.equal(INVALID_SEED_MESSAGE, 'Seed must be a whole number from 0 to 65535.');
});

test('the page asks for a difficulty or a seed, and says how to make the maze again', () => {
  assert.equal(NOTHING_CHOSEN, 'Choose a difficulty or enter a seed.');
  assert.equal(SEED_NOTE, "To make this maze again, save this page's link or note your seed.");
});

test("numbers below Easy or not whole are refused, naming Easy's floor", () => {
  assert.equal(MOVES_TOO_FEW, "Moves can't be below 30, Easy's lowest.");
  assert.equal(PUSHES_TOO_FEW, "Push-backs can't be below 0, Easy's lowest.");
  assert.equal(MOVES_NOT_WHOLE, 'Moves must be a whole number, 30 or more.');
  assert.equal(PUSHES_NOT_WHOLE, 'Push-backs must be a whole number, 0 or more.');
  assert.deepEqual(checkNumbers('45', '5'), { size: { moves: 45, pushes: 5 }, moves: null, pushes: null });
  assert.deepEqual(checkNumbers(' 30 ', '0'), { size: { moves: 30, pushes: 0 }, moves: null, pushes: null });
  assert.deepEqual(checkNumbers('1000', '99'), { size: { moves: 1000, pushes: 99 }, moves: null, pushes: null });
  assert.deepEqual(checkNumbers('29', '5'), { size: null, moves: MOVES_TOO_FEW, pushes: null });
  assert.deepEqual(checkNumbers('45', '-1'), { size: null, moves: null, pushes: PUSHES_TOO_FEW });
  assert.deepEqual(checkNumbers('-5', '-1'), { size: null, moves: MOVES_TOO_FEW, pushes: PUSHES_TOO_FEW });
  for (const bad of ['12.5', 'abc', '', '  ', '1e2', '+5']) {
    assert.deepEqual(checkNumbers(bad, '5'), { size: null, moves: MOVES_NOT_WHOLE, pushes: null }, JSON.stringify(bad));
    assert.deepEqual(checkNumbers('45', bad), { size: null, moves: null, pushes: PUSHES_NOT_WHOLE }, JSON.stringify(bad));
  }
});

test('a preset is chosen only while the numbers match it', () => {
  assert.equal(presetOf('30', '0'), 'easy');
  assert.equal(presetOf('45', '5'), 'normal');
  assert.equal(presetOf('50', '7'), 'hard');
  assert.equal(presetOf(' 50 ', '07'), 'hard');
  for (const [m, p] of [['60', '5'], ['45', '6'], ['', ''], ['50', ''], ['abc', '7']]) assert.equal(presetOf(m, p), null, `${m}/${p}`);
});

test("the range is told in the Maker's words", () => {
  assert.equal(rangeText('45', '5', 'close'), "You'll get 43 to 47 moves and 4 to 6 push-backs.");
  assert.equal(rangeText(' 30 ', '00', 'close'), "You'll get 30 to 32 moves and 0 to 1 push-backs.");
  assert.equal(rangeText('60', '5', 'at-least'), "You'll get 60 to 74 moves and 5 to 27 push-backs.");
  assert.equal(rangeText('76', '5', 'close'), "You'll get 74 moves and 5 push-backs.");
  // Mazes this long have at least 1 push-back.
  assert.equal(rangeText('71', '0', 'close'), "You'll get 69 to 70 moves and 1 push-back.");
  assert.equal(rangeText('30', '12', 'close'), 'No maze has close to 30 moves and 12 push-backs. Try 30 moves and 7 push-backs.');
  assert.equal(rangeText('75', '1', 'at-least'), 'No maze has at least 75 moves and 1 push-back. Try 74 moves and 1 push-back.');
  for (const [moves, pushes] of [['29', '5'], ['45', '-1'], ['', '5'], ['45', ''], ['abc', '5'], ['45.5', '5']]) {
    assert.equal(rangeText(moves, pushes, 'close'), '', `${moves}/${pushes} is refused under its field instead`);
  }
});

test('describeOutcome: unknown outcome is a plain failure, not a crash', () => {
  // @ts-expect-error an outcome kind the page doesn't know must still give a message, not a crash
  assert.match(describeOutcome({ kind: 'weird' }).alert, /went wrong/);
});

// The drawer and the sheet are named by the contexts that make them; Maker Session names what it puts together.
test('the full download is named after the seed used', () => {
  assert.equal(bundleFileName(70), 'Gift_Card_Slide_and_Seek_seed70.zip');
  assert.equal(bundleFileName(11893), 'Gift_Card_Slide_and_Seek_seed11893.zip');
  assert.equal(PRINT_NOTES_FILE, 'Print_notes.txt');
});

test('the fit summary reports the walls that blocked', () => {
  assert.equal(
    fitSummary(56),
    "Route clear · Exit clear · All 56 walls block · No sideways escape · Can't lift or over-push · First pull clear",
  );
});

test('describeOutcome: a drawer that failed a fit test names the test', () => {
  assert.deepEqual(
    describeOutcome(accepted({ seedUsed: 70, drawer: { released: false, failedTest: 'Walls block' } })),
    { alert: "Seed 70's drawer failed the fit test 'Walls block', so it can't be downloaded. Please try another seed." },
  );
  assert.deepEqual(
    describeOutcome(accepted({ seedUsed: 70, drawer: { released: true, wallsBlocked: 56, file: drawerFile } })),
    { alert: null },
  );
});

test("outcomeTone: a request that can't run is a notice", () => {
  assert.equal(outcomeTone({ kind: 'invalid-difficulty', difficulty: { moves: 29, pushes: 0, meaning: 'close' } }), 'notice');
  assert.equal(outcomeTone({ kind: 'invalid-seed', seedEntered: 'abc' }), 'notice');
});

test('outcomeTone: no seed found and failed runs are problems', () => {
  assert.equal(outcomeTone({ kind: 'no-seed-fits', difficulty: { moves: 75, pushes: 5, meaning: 'at-least' }, suggestion: { moves: 74, pushes: 5 } }), 'problem');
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
  assert.equal(outcomeTone(accepted({ seedUsed: 70, drawer: { released: true, wallsBlocked: 0, file: drawerFile } })), null);
});
