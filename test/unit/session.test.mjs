import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseSeed,
  describeOutcome,
  outcomeTone,
  INVALID_SEED_MESSAGE,
  drawerFileName,
  bundleFileName,
  sheetFileName,
  fitSummary,
} from '../../site/session/session.js';

test('parseSeed accepts plain whole numbers 0..65535', () => {
  for (const [text, n] of [['70', 70], [' 70 ', 70], ['007', 7], ['0', 0], ['65535', 65535], ['\t11893\n', 11893], ['00000000070', 70], ['0'.repeat(40) + '65535', 65535], ['000', 0]]) {
    assert.equal(parseSeed(text), n, JSON.stringify(text));
  }
});

test('parseSeed refuses anything else', () => {
  for (const text of ['65536', '-1', '-0', '+5', '1e3', '12.5', '12.', 'abc', '', '  ', '0x10', '1 2', '٣', '99999999999999999999', '0'.repeat(30) + '65536', '1' + '0'.repeat(30), undefined, null]) {
    assert.equal(parseSeed(text), null, JSON.stringify(text));
  }
});

test('describeOutcome: accepted', () => {
  assert.deepEqual(describeOutcome({ kind: 'accepted', seedEntered: 70, seedUsed: 70 }), { alert: null, note: null });
  assert.deepEqual(describeOutcome({ kind: 'accepted', seedEntered: 2, seedUsed: 70 }), {
    alert: null, note: "Seed 2 didn't pass, so I used seed 70",
  });
});

test('describeOutcome: rejections, exhaustion and invalid seeds', () => {
  assert.deepEqual(describeOutcome({ kind: 'rejected', seedEntered: 42, reason: 'too-easy' }), {
    alert: 'Seed 42 is too easy. Turn on search or pick another seed.', note: null,
  });
  assert.deepEqual(describeOutcome({ kind: 'rejected', seedEntered: 2, reason: 'no-first-pull' }), {
    alert: "Seed 2's first move isn't a pull, so its number couldn't be seen. Turn on search or pick another seed.", note: null,
  });
  assert.deepEqual(describeOutcome({ kind: 'exhausted', seedEntered: 65482 }), {
    alert: 'No seed from 65482 to 65535 passed. Pick a lower seed.', note: null,
  });
  assert.deepEqual(describeOutcome({ kind: 'invalid-seed', seedEntered: -1 }), { alert: INVALID_SEED_MESSAGE, note: null });
  assert.equal(INVALID_SEED_MESSAGE, 'Seed must be a whole number from 0 to 65535.');
});

test('describeOutcome: unknown outcome is a plain failure, not a crash', () => {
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

test('describeOutcome: a drawer that failed a fit test names the test', () => {
  assert.deepEqual(
    describeOutcome({ kind: 'accepted', seedEntered: 2, seedUsed: 70, drawer: { released: false, failedTest: 'Walls block' } }),
    {
      alert: "Seed 70's drawer failed the fit test 'Walls block', so it can't be downloaded. Please try another seed.",
      note: "Seed 2 didn't pass, so I used seed 70",
    },
  );
  assert.deepEqual(
    describeOutcome({ kind: 'accepted', seedEntered: 70, seedUsed: 70, drawer: { released: true, wallsBlocked: 56 } }),
    { alert: null, note: null },
  );
});

test('outcomeTone: seeds that will not work are notices', () => {
  assert.equal(outcomeTone({ kind: 'rejected', seedEntered: 42, reason: 'too-easy' }), 'notice');
  assert.equal(outcomeTone({ kind: 'rejected', seedEntered: 2, reason: 'no-first-pull' }), 'notice');
  assert.equal(outcomeTone({ kind: 'invalid-seed', seedEntered: 'abc' }), 'notice');
});

test('outcomeTone: no seed found and failed runs are problems', () => {
  assert.equal(outcomeTone({ kind: 'exhausted', seedEntered: 65482 }), 'problem');
  assert.equal(outcomeTone({ kind: 'error' }), 'problem');
  assert.equal(outcomeTone({ kind: 'weird' }), 'problem');
});

test('outcomeTone: an accepted maze has no message tone', () => {
  assert.equal(outcomeTone({ kind: 'accepted', seedEntered: 2, seedUsed: 70 }), null);
});

test('outcomeTone: a drawer that failed a fit test is a problem', () => {
  assert.equal(
    outcomeTone({ kind: 'accepted', seedEntered: 70, seedUsed: 70, drawer: { released: false, failedTest: 'Walls block' } }),
    'problem',
  );
  assert.equal(outcomeTone({ kind: 'accepted', seedEntered: 70, seedUsed: 70, drawer: { released: true } }), null);
});
