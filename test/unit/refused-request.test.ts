// A request no maze fits is refused without a run: nothing old may stay on screen looking like its answer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialRun, runReducer } from '../../src/domain/maker-session/run-state.ts';
import { noSeedFits } from '../../src/domain/maze-design/difficulty.ts';

test('a refused request clears earlier output without running and says what to ask for instead', () => {
  const outcome = noSeedFits({ moves: 51, meaning: 'close' });
  assert.ok(outcome);
  const before = { ...initialRun, status: 'Done. Using seed 70.', alert: { text: 'old', tone: 'notice' } } as const;
  const s = runReducer(before, { type: 'refused', outcome });
  assert.deepEqual(s, {
    running: false, started: true, status: '', result: null,
    alert: { text: 'No maze has close to 51 moves. Try 48 moves.', tone: 'problem' },
  });
});
