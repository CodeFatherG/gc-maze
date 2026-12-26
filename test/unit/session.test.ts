import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseSeed,
  describeOutcome,
  outcomeTone,
  checkMoves,
  presetOf,
  rangeText,
  INVALID_SEED_MESSAGE,
  NOTHING_CHOSEN,
  SEED_NOTE,
  movesNotWhole,
  movesTooFew,
  bundleFileName,
  PRINT_NOTES_FILE,
  fitSummary,
  type MazeAcceptedView,
  type OfferedFile,
} from '../../src/domain/maker-session/index.ts';

/** A released drawer's file; these messages never read its bytes. */
const drawerFile: OfferedFile = { kind: 'stl', name: '3_Card_drawer_sparse_seed70.stl', bytes: new ArrayBuffer(0) };

/** Maze Accepted as the page receives it; fields these messages don't read get plain values. */
const accepted = (fields: Pick<MazeAcceptedView, 'seedUsed'> & Partial<MazeAcceptedView>): MazeAcceptedView => ({
  kind: 'accepted',
  mazeKind: 'sparse',
  exitCol: 1,
  moveSequence: '',
  stats: { moves: 0, pushes: 0, wrongTurns: 0, deadEnds: 0 },
  map: { walls: [], route: [], exitCol: 1, cols: 5, rows: 15 },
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
    describeOutcome({ kind: 'no-seed-fits', difficulty: { moves: 49, meaning: 'at-least' }, suggestion: 48, mazeKind: 'sparse' }),
    { alert: 'No maze has at least 49 moves. Try 48 moves.' },
  );
  assert.deepEqual(
    describeOutcome({ kind: 'no-seed-fits', difficulty: { moves: 51, meaning: 'close' }, suggestion: 48, mazeKind: 'sparse' }),
    { alert: 'No maze has close to 51 moves. Try 48 moves.' },
  );
  assert.deepEqual(
    describeOutcome({ kind: 'invalid-difficulty', difficulty: { moves: 17, meaning: 'close' }, mazeKind: 'sparse' }),
    { alert: "Moves can't be below 18." },
  );
  assert.deepEqual(
    describeOutcome({ kind: 'no-seed-fits', difficulty: { moves: 103, meaning: 'close' }, suggestion: 100, mazeKind: 'dense' }),
    { alert: 'No maze has close to 103 moves. Try 100 moves.' },
  );
  assert.deepEqual(
    describeOutcome({ kind: 'invalid-difficulty', difficulty: { moves: 39, meaning: 'close' }, mazeKind: 'dense' }),
    { alert: "Moves can't be below 40." },
  );
  assert.deepEqual(describeOutcome({ kind: 'invalid-seed', seedEntered: -1 }), { alert: INVALID_SEED_MESSAGE });
  assert.equal(INVALID_SEED_MESSAGE, 'Seed must be a whole number from 0 to 65535.');
});

test('the page asks for a difficulty or a seed, and says how to make the maze again', () => {
  assert.equal(NOTHING_CHOSEN, 'Choose a difficulty or enter a seed.');
  assert.equal(SEED_NOTE, "To make this maze again, save this page's link, or note your seed and whether it is sparse or dense.");
});

test('moves below the fewest any maze has, or not whole, are refused', () => {
  assert.equal(movesTooFew('sparse'), "Moves can't be below 18.");
  assert.equal(movesNotWhole('sparse'), 'Moves must be a whole number, 18 or more.');
  assert.equal(movesTooFew('dense'), "Moves can't be below 40.");
  assert.equal(movesNotWhole('dense'), 'Moves must be a whole number, 40 or more.');
  assert.deepEqual(checkMoves('30'), { moves: 30, error: null });
  assert.deepEqual(checkMoves(' 18 '), { moves: 18, error: null });
  assert.deepEqual(checkMoves('1000'), { moves: 1000, error: null });
  assert.deepEqual(checkMoves('17'), { moves: null, error: movesTooFew('sparse') });
  assert.deepEqual(checkMoves('-5'), { moves: null, error: movesTooFew('sparse') });
  for (const bad of ['20.5', 'abc', '', '  ', '1e2', '+20']) {
    assert.deepEqual(checkMoves(bad), { moves: null, error: movesNotWhole('sparse') }, JSON.stringify(bad));
    assert.deepEqual(checkMoves(bad, 'dense'), { moves: null, error: movesNotWhole('dense') }, JSON.stringify(bad));
  }
  assert.deepEqual(checkMoves('39', 'dense'), { moves: null, error: movesTooFew('dense') });
  assert.deepEqual(checkMoves('40', 'dense'), { moves: 40, error: null });
});

test('a preset is chosen only while the number matches it', () => {
  assert.equal(presetOf('20'), 'easy');
  assert.equal(presetOf('30'), 'normal');
  assert.equal(presetOf('40'), 'hard');
  assert.equal(presetOf(' 040 '), 'hard');
  for (const moves of ['21', '48', '', 'abc']) assert.equal(presetOf(moves), null, moves);
  assert.deepEqual(['50', '70', '90', '20', '30', '40'].map((moves) => presetOf(moves, 'dense')), ['easy', 'normal', 'hard', null, null, null]);
});

test("the range is told in the Maker's words", () => {
  assert.equal(rangeText('30', 'close'), "You'll get 28 to 32 moves.");
  assert.equal(rangeText(' 18 ', 'close'), "You'll get 18 to 20 moves.");
  assert.equal(rangeText('40', 'at-least'), "You'll get 40 to 48 moves.");
  assert.equal(rangeText('50', 'close'), "You'll get 48 moves.");
  assert.equal(rangeText('48', 'at-least'), "You'll get 48 moves.");
  assert.equal(rangeText('51', 'close'), 'No maze has close to 51 moves. Try 48 moves.');
  assert.equal(rangeText('49', 'at-least'), 'No maze has at least 49 moves. Try 48 moves.');
  assert.equal(rangeText('70', 'close', 'dense'), "You'll get 68 to 72 moves.");
  assert.equal(rangeText('90', 'at-least', 'dense'), "You'll get 90 to 100 moves.");
  assert.equal(rangeText('103', 'close', 'dense'), 'No maze has close to 103 moves. Try 100 moves.');
  assert.equal(rangeText('39', 'close', 'dense'), '');
  for (const moves of ['17', '-1', '', 'abc', '30.5']) {
    assert.equal(rangeText(moves, 'close'), '', `${moves} is refused under its field instead`);
  }
});

test('describeOutcome: unknown outcome is a plain failure, not a crash', () => {
  // @ts-expect-error an outcome kind the page doesn't know must still give a message, not a crash
  assert.match(describeOutcome({ kind: 'weird' }).alert, /went wrong/);
});

// The drawer and the sheet are named by the contexts that make them; Maker Session names what it puts together.
test('the full download is named after its kind of maze and the seed used', () => {
  assert.equal(bundleFileName(70, 'sparse'), 'Gift_Card_Slide_and_Seek_sparse_seed70.zip');
  assert.equal(bundleFileName(11893, 'dense'), 'Gift_Card_Slide_and_Seek_dense_seed11893.zip');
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
  assert.equal(outcomeTone({ kind: 'invalid-difficulty', difficulty: { moves: 17, meaning: 'close' }, mazeKind: 'sparse' }), 'notice');
  assert.equal(outcomeTone({ kind: 'invalid-seed', seedEntered: 'abc' }), 'notice');
});

test('outcomeTone: no seed found and failed runs are problems', () => {
  assert.equal(outcomeTone({ kind: 'no-seed-fits', difficulty: { moves: 49, meaning: 'at-least' }, suggestion: 48, mazeKind: 'sparse' }), 'problem');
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
