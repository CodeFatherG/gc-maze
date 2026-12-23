// What the Maker asked for in step 1 becomes either a run, or a refusal the page shows at once without running: a
// request no maze fits, a seed that isn't one, or nothing chosen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseRun } from '../../src/application/maker-session/index.ts';

const never = () => assert.fail('no random start is drawn for this request');

test('a typed seed runs as that seed', () => {
  assert.deepEqual(chooseRun({ by: 'seed', seedText: ' 070 ' }, never), { kind: 'run', request: { by: 'seed', seed: 70 } });
});

test('a difficulty some maze fits runs from a random start', () => {
  const difficulty = { moves: 45, pushes: 5, meaning: 'close' } as const;
  assert.deepEqual(chooseRun({ by: 'difficulty', difficulty }, () => 71), {
    kind: 'run', request: { by: 'difficulty', start: 71, difficulty },
  });
});

test('a request that cannot run is refused with what the page shows', () => {
  assert.deepEqual(chooseRun({ by: 'nothing' }, never), { kind: 'refused', action: { type: 'nothing-chosen' } });
  assert.deepEqual(chooseRun({ by: 'seed', seedText: '70000' }, never), {
    kind: 'refused', action: { type: 'invalid', seedEntered: '70000' },
  });
  const refused = chooseRun({ by: 'difficulty', difficulty: { moves: 30, pushes: 12, meaning: 'close' } }, never);
  assert.equal(refused.kind === 'refused' && refused.action.type, 'refused');
  assert.deepEqual(refused.kind === 'refused' && refused.action.type === 'refused' && refused.action.outcome.suggestion, { moves: 30, pushes: 7 });
});
