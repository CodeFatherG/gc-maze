// What the Maker asked for in step 1 becomes either a run, or a refusal the page shows at once without running: a
// request no maze fits, a seed that isn't one, or nothing chosen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseRun } from '../../src/application/maker-session/index.ts';

const never = () => assert.fail('no random start is drawn for this request');

test('a typed seed runs as that seed', () => {
  assert.deepEqual(chooseRun({ by: 'seed', seedText: ' 070 ', mazeKind: 'sparse' }, never), {
    kind: 'run', request: { by: 'seed', seed: 70, mazeKind: 'sparse' },
  });
});

test('a difficulty some maze fits runs from a random start', () => {
  const difficulty = { moves: 30, meaning: 'close' } as const;
  assert.deepEqual(chooseRun({ by: 'difficulty', difficulty, mazeKind: 'sparse' }, () => 71), {
    kind: 'run', request: { by: 'difficulty', start: 71, difficulty, mazeKind: 'sparse' },
  });
});

test('a dense maze is asked for as one, by seed or by a difficulty no sparse maze has', () => {
  assert.deepEqual(chooseRun({ by: 'seed', seedText: '70', mazeKind: 'dense' }, never), {
    kind: 'run', request: { by: 'seed', seed: 70, mazeKind: 'dense' },
  });
  const difficulty = { moves: 90, meaning: 'close' } as const;
  assert.deepEqual(chooseRun({ by: 'difficulty', difficulty, mazeKind: 'dense' }, () => 71), {
    kind: 'run', request: { by: 'difficulty', start: 71, difficulty, mazeKind: 'dense' },
  });
  assert.deepEqual(chooseRun({ by: 'difficulty', difficulty: { moves: 103, meaning: 'close' }, mazeKind: 'dense' }, never), {
    kind: 'refused',
    action: { type: 'refused', outcome: { kind: 'no-seed-fits', difficulty: { moves: 103, meaning: 'close' }, suggestion: 100, mazeKind: 'dense' } },
  });
});

test('a request that cannot run is refused with what the page shows', () => {
  assert.deepEqual(chooseRun({ by: 'nothing' }, never), { kind: 'refused', action: { type: 'nothing-chosen' } });
  assert.deepEqual(chooseRun({ by: 'seed', seedText: '70000', mazeKind: 'sparse' }, never), {
    kind: 'refused', action: { type: 'invalid', seedEntered: '70000' },
  });
  const refused = chooseRun({ by: 'difficulty', difficulty: { moves: 51, meaning: 'close' }, mazeKind: 'sparse' }, never);
  assert.equal(refused.kind === 'refused' && refused.action.type, 'refused');
  assert.equal(refused.kind === 'refused' && refused.action.type === 'refused' && refused.action.outcome.suggestion, 48);
});
