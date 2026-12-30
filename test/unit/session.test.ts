import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseSeed,
  describeOutcome,
  outcomeTone,
  seedDifficulty,
  EXPERT_GONE,
  INVALID_SEED_MESSAGE,
  NOTHING_CHOSEN,
  SEED_NOTE,
  bundleFileName,
  PRINT_NOTES_FILE,
  fitSummary,
  type MazeAcceptedView,
  type OfferedFile,
} from '../../src/domain/maker-session/index.ts';
import { LABEL_STYLES, labelText } from '../../src/domain/drawer-production/index.ts';

/** A released drawer's file; these messages never read its bytes. */
const drawerFile: OfferedFile = { kind: 'stl', name: '3_Card_drawer_sparse_seed70.stl', bytes: new ArrayBuffer(0) };

/** Maze Accepted as the page receives it; fields these messages don't read get plain values. */
const accepted = (fields: Pick<MazeAcceptedView, 'seedUsed'> & Partial<MazeAcceptedView>): MazeAcceptedView => ({
  kind: 'accepted',
  mazeKind: 'sparse',
  exitCol: 1,
  moveSequence: '',
  difficulty: { dial: 100, levels: ['normal'] },
  stats: { moves: 0, pushes: 0, wrongSlides: 0 },
  map: { walls: [], route: [], exitCol: 1, cols: 5, rows: 15 },
  ...fields,
});

test('parseSeed accepts a whole number from 0 to 65535 in decimal', () => {
  for (const [text, n] of [['70', 70], [' 70 ', 70], ['007', 7], ['0', 0], ['65535', 65535], ['\t11893\n', 11893], ['00000000070', 70], ['0'.repeat(40) + '65535', 65535], ['000', 0], ['1010', 1010], ['0000000000000070', 70]] as const) {
    assert.equal(parseSeed(text), n, JSON.stringify(text));
  }
});

test('parseSeed reads sixteen ones and zeros as binary, however they are spaced', () => {
  for (const [text, n] of [
    ['0010 1110 0111 0101', 11893], ['0010111001110101', 11893], ['  00101110  01110101\n', 11893], ['0010\u00a01110 0111 0101', 11893],
    ['0000 0000 0000 0000', 0], ['1111 1111 1111 1111', 65535],
    // Also a decimal number, but a drawer's binary label always has sixteen digits.
    ['0000000000001010', 10],
  ] as const) {
    assert.equal(parseSeed(text), n, JSON.stringify(text));
  }
});

test('parseSeed reads a number marked with h or 0x as hex', () => {
  for (const [text, n] of [
    ['2E75h', 11893], ['h2E75', 11893], ['0x2E75', 11893], ['2e75H', 11893], ['H2e75', 11893], ['0X2e75', 11893], [' 2E75h ', 11893],
    ['0h', 0], ['0x10', 16], ['10h', 16], ['FFFFh', 65535], [`${'0'.repeat(40)}FFFFh`, 65535],
    ['0000000000000010h', 16],
  ] as const) {
    assert.equal(parseSeed(text), n, JSON.stringify(text));
  }
});

test('a seed reads back from its label in every style', () => {
  for (const style of LABEL_STYLES) {
    for (let seed = 0; seed <= 65535; seed++) {
      const text = labelText(seed, style);
      if (parseSeed(text) !== seed) assert.fail(`${text} (${style}) is seed ${seed}, but reads as ${parseSeed(text)}`);
    }
  }
});

test('parseSeed refuses anything else', () => {
  for (const text of [
    '65536', '-1', '-0', '+5', '1e3', '12.5', '12.', 'abc', '', '  ', '1 2', '٣', '99999999999999999999', '0'.repeat(30) + '65536', '1' + '0'.repeat(30),
    // Hex with nothing to mark it, no digits, two marks, a space inside, or too big.
    '2E75', 'FFFF', 'h', '0x', '0xh', 'hh', 'h2E75h', '0x2E75h', 'h0x2E75', '2E 75h', '2E75 h', '-1h', '2G75h', '10000h', '0x10000',
    // Not sixteen ones and zeros.
    '0010 1110', '0010 1110 0111 010', '0010 1110 0111 0101 0', '0010 1110 0111 0102', '1'.repeat(17), '0b0010111001110101',
    undefined, null,
  ]) {
    // @ts-expect-error the guard must also turn away a missing value, which the types already refuse
    assert.equal(parseSeed(text), null, JSON.stringify(text));
  }
});

test('describeOutcome: an accepted maze has nothing to warn about', () => {
  assert.deepEqual(describeOutcome(accepted({ seedUsed: 70 })), { alert: null });
});

test('describeOutcome: a seed that is not one', () => {
  assert.deepEqual(describeOutcome({ kind: 'invalid-seed', seedEntered: -1 }), { alert: INVALID_SEED_MESSAGE });
  assert.equal(INVALID_SEED_MESSAGE, 'Seed must be a whole number from 0 to 65535.');
});

test('the page asks for a difficulty or a seed, and says how to make the maze again', () => {
  assert.equal(NOTHING_CHOSEN, 'Choose a difficulty or enter a seed.');
  assert.equal(SEED_NOTE, "To make this maze again, save this page's link, or note your seed and whether it is sparse or dense.");
});

test("a typed seed's difficulty is told for the kind of maze chosen, and never for text that is not a seed", () => {
  assert.equal(seedDifficulty('70', 'sparse'), 'Difficulty: Between Easy and Normal');
  assert.equal(seedDifficulty('70', 'dense'), 'Difficulty: Normal');
  assert.equal(seedDifficulty(' 071 ', 'dense'), 'Difficulty: Expert');
  for (const text of ['', '  ', 'abc', '65536', '-1', '1.5']) assert.equal(seedDifficulty(text, 'sparse'), '', JSON.stringify(text));
});

test('a Maker who leaves dense with Expert chosen is told what happened to it', () => {
  assert.equal(EXPERT_GONE, 'Expert is only for dense mazes, so Hard is chosen.');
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
  assert.equal(outcomeTone({ kind: 'invalid-seed', seedEntered: 'abc' }), 'notice');
});

test('outcomeTone: failed runs are problems', () => {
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
