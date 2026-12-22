// The verdict every timing check shares. Test machines stall now and then, so a verdict must survive a stall
// or two, yet still fail when most measurements are slow, and say what was measured.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assertMedianUnder } from '../support/timing.ts';

const judge = (...ms: number[]) => () => assertMedianUnder('ms from Generate to Done', 750, ms);
const failsAsTooSlow = { name: 'AssertionError', message: /ms from Generate to Done: median/ };

test('one or two stalls do not fail a timing check', () => {
  assert.doesNotThrow(judge(300, 310, 290, 305, 295), 'no stall');
  assert.doesNotThrow(judge(3000, 310, 290, 305, 295), 'stall first');
  assert.doesNotThrow(judge(300, 310, 290, 305, 3000), 'stall last');
  assert.doesNotThrow(judge(300, 3000, 290, 1005, 295), 'two stalls');
  assert.doesNotThrow(judge(0, 0, 929, 0, 0), 'nothing measured but one stall');
});

test('a slowdown in most measurements fails a timing check', () => {
  assert.throws(judge(800, 300, 810, 290, 790), failsAsTooSlow, 'three of five');
  assert.throws(judge(800, 820, 810, 805, 790), failsAsTooSlow, 'all five');
  assert.throws(judge(700, 700, 750, 800, 800), failsAsTooSlow, 'median exactly at the limit');
  assert.doesNotThrow(judge(700, 700, 749.9, 800, 800), 'median just under the limit');
  // Compared as numbers, not text: as text, "1000" sorts before "300".
  assert.throws(judge(1000, 1100, 1200, 300, 400), failsAsTooSlow, 'measurements of different lengths');
});

test('a failed timing check shows the limit and every measurement in the order taken', () => {
  assert.throws(judge(860.2, 300, 1005.3, 290.04, 790), {
    name: 'AssertionError',
    message: 'ms from Generate to Done: median 790 ms, limit 750 ms (measured 860.2, 300, 1005.3, 290, 790 ms)',
  });
});

test('a passing timing check shows its measurements too', (t) => {
  // Shows how close a healthy run is to the limit before it starts failing.
  const log = t.mock.method(console, 'log', () => {});
  judge(860.2, 300, 310, 290, 305)();
  assert.deepEqual(
    log.mock.calls.map((c) => c.arguments),
    [['ms from Generate to Done: median 305 ms, limit 750 ms (measured 860.2, 300, 310, 290, 305 ms)']],
  );
});

test('missing or invalid measurements never pass', () => {
  const named = /ms from Generate to Done/;
  assert.throws(judge(), named, 'none');
  assert.throws(judge(1, 2, 3, 4), named, 'too few');
  assert.throws(judge(1, 2, 3, 4, 5, 6), named, 'too many');
  for (const bad of [NaN, Infinity, -1]) assert.throws(judge(1, 2, bad, 4, 5), named, String(bad));
});
