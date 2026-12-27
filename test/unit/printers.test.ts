// The printers a Maker can pick. The slicer looks its own presets up by name, so every name must be exactly the slicer's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findPrinters, PRINTERS } from '../../src/domain/print-kit/index.ts';

const names = (typed: string) => findPrinters(typed).map(({ name }) => name).sort();

test("each printer names its slicer's own presets", () => {
  const known = [
    ['Bambu Lab A1 mini', 'Bambu Studio', [180, 180], 'Bambu Lab A1 mini 0.4 nozzle', '0.20mm Standard @BBL A1M', 'Generic PLA @BBL A1M'],
    ['Bambu Lab P1S', 'Bambu Studio', [256, 256], 'Bambu Lab P1S 0.4 nozzle', '0.20mm Standard @BBL X1C', 'Generic PLA'],
    ['Bambu Lab X1 Carbon', 'Bambu Studio', [256, 256], 'Bambu Lab X1 Carbon 0.4 nozzle', '0.20mm Standard @BBL X1C', 'Generic PLA'],
    ['Prusa MK4S', 'OrcaSlicer', [250, 210], 'Prusa MK4S 0.4 nozzle', '0.20mm SPEED @MK4S 0.4', 'Generic PLA @Prusa MK4S'],
    ['Creality Ender-3 V3 SE', 'OrcaSlicer', [220, 220], 'Creality Ender-3 V3 SE 0.4 nozzle', '0.20mm Standard @Creality Ender3V3SE 0.4', 'Generic PLA @Creality Ender-3V3-all'],
    ['Elegoo Centauri Carbon', 'OrcaSlicer', [256, 256], 'Elegoo Centauri Carbon 0.4 nozzle', '0.20mm Standard @Elegoo CC 0.4 nozzle', 'Generic PLA @Elegoo Centauri'],
  ] as const;
  for (const [name, slicer, size, printer, print, filament] of known) {
    const found = PRINTERS.find((p) => p.name === name);
    assert.ok(found, name);
    assert.deepEqual([found.slicer, found.bed.size, found.presets], [slicer, size, { printer, print, filament }], name);
  }
  // A P1S can't print in its front left corner, and an Adventurer 5M counts from the middle of its bed.
  assert.deepEqual(PRINTERS.find((p) => p.name === 'Bambu Lab P1S')?.bed.keepOut, [[0, 0, 18, 28]]);
  assert.deepEqual(PRINTERS.find((p) => p.name === 'Flashforge Adventurer 5M')?.bed.corner, [-110, -110]);
});

test('every printer has a name of its own, a brand, a bed and all three presets, and Bambu Lab printers use Bambu Studio', () => {
  assert.equal(new Set(PRINTERS.map(({ name }) => name)).size, PRINTERS.length);
  assert.deepEqual([...new Set(PRINTERS.map(({ brand }) => brand))].sort(), [
    'Anycubic', 'Artillery', 'Bambu Lab', 'Creality', 'Elegoo', 'Flashforge', 'Prusa', 'Qidi', 'Snapmaker', 'Sovol', 'Voron',
  ]);
  for (const { name, brand, slicer, bed, presets } of PRINTERS) {
    assert.ok(name.startsWith(brand), name);
    assert.equal(slicer, brand === 'Bambu Lab' ? 'Bambu Studio' : 'OrcaSlicer', name);
    assert.ok(Math.min(...bed.size) >= 120, `${name}: as big as the print notes ask for`);
    for (const preset of Object.values(presets)) assert.ok(preset.trim(), name);
  }
});

test("typing any part of a printer's name finds it", () => {
  assert.deepEqual(names('p1'), ['Bambu Lab P1P', 'Bambu Lab P1S']);
  assert.deepEqual(names('ender 3 se'), ['Creality Ender-3 V3 SE'], 'words can be left out, and hyphens');
  assert.deepEqual(names('MK4S'), ['Prusa MK4S']);
  assert.deepEqual(names('  mini   BAMBU '), ['Bambu Lab A1 mini'], 'in any order, and in capitals or not');
  assert.deepEqual(names('nonsense'), []);
  assert.equal(findPrinters('').length, PRINTERS.length, 'nothing typed shows them all');
});
