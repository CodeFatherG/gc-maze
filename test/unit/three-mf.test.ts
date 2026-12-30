// The print project's file, where the present's own parts can't show a mistake.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readStl } from '../../src/infrastructure/maker-session/read-stl.ts';
import { writeThreeMf } from '../../src/infrastructure/maker-session/three-mf.ts';
import { readPrintProject } from '../support/print-project.ts';

test('names with characters XML keeps for itself come through whole', () => {
  const name = `Tom & "Jo's" <bow>`;
  const triangles = new Float32Array([0, 0, 0, 10, 0, 0, 0, 10, 0]);
  const project = readPrintProject(writeThreeMf({
    title: name, credit: name, licence: name, forOrca: true, bed: [100, 100], presets: { printer: name, print: name, filament: name },
    changes: {}, filaments: ['#FFFFFF'], plates: [{ name, filament: 0, parts: [{ name, triangles, ears: [], turned: false, at: [1, 2] }] }],
  }), [100, 100]);
  assert.deepEqual([project.about.Title, project.settings.printer_settings_id], [name, name]);
  assert.deepEqual(project.plates.map((plate) => [plate.name, plate.parts[0].name]), [[name, name]]);
});

test('plates are as far apart as the slicer puts them, which counts a bed in whole mm', () => {
  const triangles = new Float32Array([0, 0, 0, 10, 0, 0, 0, 10, 0]);
  const plate = { name: 'Red', filament: 0, parts: [{ name: 'part', triangles, ears: [], turned: false, at: [5, 5] as const }] };
  const file = writeThreeMf({
    title: '', credit: '', licence: '', forOrca: true, bed: [152.4, 152.4], presets: { printer: '', print: '', filament: '' },
    changes: {}, filaments: ['#C0282D'], plates: [plate, plate, plate],
  });
  for (const { parts: [part] } of readPrintProject(file, [152, 152]).plates) {
    assert.ok(Math.hypot(part.triangles[0] - 5, part.triangles[1] - 5) < 1e-4);
  }
});

test('brim ears are kept with their own part, whichever plate it is on, and a project without any has no file for them', () => {
  const triangles = new Float32Array([0, 0, 0, 10, 0, 0, 0, 10, 4]);
  const part = (name: string, ears: ReadonlyArray<readonly [number, number, number]>, turned = false) =>
    ({ name, triangles, ears, turned, at: [50, 50] as const });
  const project = (forOrca: boolean, ...plates: Array<Array<ReturnType<typeof part>>>) => readPrintProject(writeThreeMf({
    title: '', credit: '', licence: '', forOrca, bed: [100, 100], presets: { printer: '', print: '', filament: '' },
    changes: {}, filaments: ['#C0282D'], plates: plates.map((parts) => ({ name: 'Red', filament: 0, parts })),
  }), [100, 100]);
  for (const forOrca of [false, true]) {
    const { files, plates } = project(forOrca, [part('plain', []), part('first', [[-5, -5, 3], [5, -5, 5]])], [part('bare', [])], [part('last', [[5, 0, 5]], true)]);
    assert.ok(files.includes('Metadata/brim_ear_points.txt'));
    const ears = plates.flatMap(({ parts }) => parts.map(({ name, ears: on }) => [name, on.map((ear) => ear.map((mm) => +mm.toFixed(3) + 0))]));
    // The part's middle is 5 along and 5 across. Turned, along points to the back.
    assert.deepEqual(ears, [['plain', []], ['first', [[50, 50, 0, 3], [60, 50, 0, 5]]], ['bare', []], ['last', [[45, 60, 0, 5]]]]);
  }
  assert.equal(project(true, [part('plain', [])]).files.includes('Metadata/brim_ear_points.txt'), false);
});

test('a file that is not a whole binary STL is refused', () => {
  const whole = new Uint8Array(84 + 50);
  new DataView(whole.buffer).setUint32(80, 1, true);
  assert.equal(readStl(whole).length, 9);
  assert.equal(readStl(new Uint8Array([0, 0, ...whole]).subarray(2)).length, 9, 'from anywhere in its memory');
  for (const bytes of [whole.subarray(0, 100), new Uint8Array(0), new TextEncoder().encode('solid part\nendsolid part\n')]) {
    assert.throws(() => readStl(bytes), /not a binary STL/);
  }
});
