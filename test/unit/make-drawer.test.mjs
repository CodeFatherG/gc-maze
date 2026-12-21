import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from '../../site/drawer/engine.js';
import { makeDrawer, prepareBox } from '../../site/drawer/make-drawer.js';
import { layOutMaze } from '../../site/maze/maze.js';

let M;
before(async () => {
  M = await loadEngine();
});

test('a released drawer reports its phases, label, walls and file', () => {
  const phases = [];
  const result = makeDrawer(M, layOutMaze(70), { onPhase: (p) => phases.push(p) });
  assert.deepEqual(phases, ['modelling', 'testing']);
  assert.equal(result.released, true);
  assert.equal(result.label, '0000 0000 0100 0110');
  assert.equal(result.wallsBlocked, 56);
  assert.ok(result.stl instanceof Uint8Array);
  assert.match(new TextDecoder().decode(result.stl.subarray(0, 80)), /^Gift Card Slide & Seek drawer seed 70 /);
});

test('a box without its pin fails "Walls block" and gives no file', () => {
  const result = makeDrawer(M, layOutMaze(70), { fault: 'no-pin' });
  assert.equal(result.released, false);
  assert.equal(result.failedTest, 'Walls block');
  assert.equal(result.label, '0000 0000 0100 0110');
  assert.equal(result.stl, undefined);
});

test('a prepared box gives the same drawer and can be reused', () => {
  const box = prepareBox(M);
  const a = makeDrawer(M, layOutMaze(11893), { box });
  const b = makeDrawer(M, layOutMaze(11893), { box });
  const fresh = makeDrawer(M, layOutMaze(11893));
  assert.deepEqual(a.stl, fresh.stl);
  assert.deepEqual(b.stl, fresh.stl);
  box.dispose();
});

test('an unknown fault is refused', () => {
  assert.throws(() => makeDrawer(M, layOutMaze(70), { fault: 'nope' }), /fault/);
});
