// What the Maker asked for in Your maze becomes either a run, or a refusal the page shows at once without running: a
// seed that isn't one, or nothing chosen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseRun } from '../../src/application/maker-session/index.ts';

const never = () => assert.fail('no random start is drawn for this request');

test('a typed seed runs as that seed', () => {
  assert.deepEqual(chooseRun({ by: 'seed', seedText: ' 070 ', mazeKind: 'sparse' }, never), {
    kind: 'run', request: { by: 'seed', seed: 70, mazeKind: 'sparse' },
  });
});

test('a level runs from a random start', () => {
  assert.deepEqual(chooseRun({ by: 'level', level: 'normal', mazeKind: 'sparse' }, () => 71), {
    kind: 'run', request: { by: 'level', start: 71, level: 'normal', mazeKind: 'sparse' },
  });
});

test('a dense maze is asked for as one, by seed or by a level only dense mazes have', () => {
  assert.deepEqual(chooseRun({ by: 'seed', seedText: '70', mazeKind: 'dense' }, never), {
    kind: 'run', request: { by: 'seed', seed: 70, mazeKind: 'dense' },
  });
  assert.deepEqual(chooseRun({ by: 'level', level: 'expert', mazeKind: 'dense' }, () => 71), {
    kind: 'run', request: { by: 'level', start: 71, level: 'expert', mazeKind: 'dense' },
  });
});

test('a request that cannot run is refused with what the page shows', () => {
  assert.deepEqual(chooseRun({ by: 'nothing' }, never), { kind: 'refused', action: { type: 'nothing-chosen' } });
  assert.deepEqual(chooseRun({ by: 'seed', seedText: '70000', mazeKind: 'sparse' }, never), {
    kind: 'refused', action: { type: 'invalid', seedEntered: '70000' },
  });
});
