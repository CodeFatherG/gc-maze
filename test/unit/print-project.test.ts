// The print project opens in the Maker's slicer with every part laid out and the settings made. It is read back as a slicer
// reads it and measured against the part files themselves, so a part that would hang off the bed or run into another fails.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makePrintProject } from '../../src/application/maker-session/print-project.ts';
import {
  basesFor, bowById, BOWS, boxParts, colourOf, layOut, outlineOf, PRINTERS, type Base, type Bow, type PartColour, type PresentColours, type Printer,
} from '../../src/domain/print-kit/index.ts';
import { howItLies, plateFaults, readPrintProject } from '../support/print-project.ts';
import { pair } from '../support/print-colours.ts';
import { readBinaryStl } from '../support/stl-check.ts';

const CHRISTMAS = pair('green', 'red');
const [HIDDEN] = basesFor('sparse');
const printer = (name: string): Printer => {
  const found = PRINTERS.find((p) => p.name === name);
  assert.ok(found, name);
  return found;
};
const bow = (id: string): Bow => {
  const found = bowById(id);
  assert.ok(found, id);
  return found;
};

const files = new Map<string, Buffer>();
function read(file: string): Buffer {
  if (!files.has(file)) files.set(file, fs.readFileSync(new URL(`../../${file}`, import.meta.url)));
  return files.get(file)!;
}
const DRAWERS = { sparse: 'test/fixtures/reference/3_Card_drawer_seed70.stl', dense: 'tools/samples/dense-drawer-seed70.stl' };

interface Part {
  name: string;
  colour: PartColour;
  stl: Buffer;
}
/** Everything to print for this present, from the files the Maker gets. */
const partsOf = (chosen: Bow, base: Base): Part[] => [
  { name: 'Card drawer', colour: 'box', stl: read(DRAWERS[base.boxKind]) },
  ...boxParts(base).map(({ name, colour, file }) => ({ name, colour, stl: read(`site/fixed_parts/${file}`) })),
  ...chosen.files.map(({ what, colour, file }) => ({ name: what, colour, stl: read(`site/fixed_parts/${file}`) })),
];

function projectOf(on: Printer, chosen: Bow, base = HIDDEN, colours: PresentColours = CHRISTMAS) {
  const parts = partsOf(chosen, base);
  return { parts, project: readPrintProject(makePrintProject({ seed: 70, printer: on, colours, parts }), on.bed.size) };
}

const outlines = new Map<Buffer, ReturnType<typeof outlineOf>>();
/** Only the layout, without the file: far quicker. */
function platesFor(on: Printer, chosen: Bow, colours: PresentColours = CHRISTMAS) {
  return layOut(partsOf(chosen, HIDDEN).map((part) => {
    if (!outlines.has(part.stl)) outlines.set(part.stl, outlineOf(readBinaryStl(part.stl).positions));
    return { ...part, outline: outlines.get(part.stl)!, colour: colourOf(part.colour, colours).code };
  }), on);
}

test("every part is on a plate once, flat, unchanged and in one colour, clear of the others, the bed's edge and where the printer can't print", async () => {
  const presents = [
    ...['Bambu Lab A1 mini', 'Bambu Lab P1S'].flatMap((name) => [
      ...BOWS.map((chosen) => [name, chosen, HIDDEN] as const),
      ...[...basesFor('sparse'), ...basesFor('dense')].map((base) => [name, bow('holly'), base] as const),
    ]),
    ['Flashforge Adventurer 5M', bow('big-floppy'), HIDDEN] as const, // its bed starts at -110, -110
    ['Qidi X-Plus', bow('rosette'), HIDDEN] as const, // its bed is shallow, so the drawer is turned
  ];
  let anyTurned = false;
  for (const [name, chosen, base] of presents) {
    const on = printer(name);
    const what = `${name}, ${chosen.name}, ${base.part.file}`;
    const { parts, project } = projectOf(on, chosen, base);
    assert.deepEqual(project.plates.flatMap((plate) => plate.parts.map((part) => part.name)).sort(), parts.map((part) => part.name).sort(), what);
    for (const plate of project.plates) {
      const lying = plate.parts.map((part) => {
        const { colour, stl } = parts.find((p) => p.name === part.name)!;
        assert.equal(project.settings.filament_colour[part.filament], colourOf(colour, CHRISTMAS).code, `${what}: colour of ${part.name}`);
        assert.ok(part.closed, `${what}: ${part.name} is a closed shape`);
        const lies = howItLies(part, stl);
        assert.ok(lies, `${what}: ${part.name} lies as its file does`);
        return { name: part.name, stl, ...lies };
      });
      assert.equal(new Set(plate.parts.map((part) => part.filament)).size, 1, `${what}: one colour on ${plate.name}`);
      assert.deepEqual(await plateFaults(on.bed, lying), [], `${what}: ${plate.name}`);
      if (lying.some(({ turned }) => turned)) anyTurned = true;
    }
  }
  assert.ok(anyTurned, 'a turned part was measured too');
});

test('every bow fits every bed listed, and OrcaSlicer never finds parts too close', async () => {
  const beds = new Map(PRINTERS.map((p) => [JSON.stringify([p.bed, p.slicer]), p]));
  for (const on of beds.values()) {
    const { name, bed, slicer } = on;
    for (const chosen of BOWS) {
      const plates = platesFor(on, chosen);
      assert.equal(plates.flatMap((plate) => plate.parts).length, partsOf(chosen, HIDDEN).length, `${name}, ${chosen.name}`);
      for (const plate of plates) {
        assert.equal(new Set(plate.parts.map(({ part }) => part.colour)).size, 1, `${name}, ${chosen.name}: one colour on a plate`);
        const lying = plate.parts.map(({ part, turned, at }) => ({ name: part.name, stl: part.stl, turned, at }));
        // OrcaSlicer warns about a part in another's hollow, though they don't touch. Bambu Studio doesn't.
        assert.deepEqual(await plateFaults(bed, lying, slicer === 'OrcaSlicer'), [], `${name}, ${chosen.name}`);
      }
    }
  }
});

test('the project has the colours picked, and parts of one colour share a plate', () => {
  const on = printer('Bambu Lab A1 mini');
  for (const [colours, plates] of [[pair('blue', 'gold'), 4], [pair('red', 'red'), 3]] as const) {
    const { parts, project } = projectOf(on, bow('rosette'), HIDDEN, colours);
    const wanted = Object.fromEntries(parts.map(({ name, colour }) => [name, colourOf(colour, colours).code]));
    const printed = project.plates.flatMap((plate) => plate.parts.map(({ name, filament }) => [name, project.settings.filament_colour[filament]]));
    assert.deepEqual(Object.fromEntries(printed), wanted);
    assert.equal(project.settings.filament_colour.length, new Set(Object.values(wanted)).size, 'each colour once');
    assert.equal(project.plates.length, plates);
  }
});

test('a present takes as few plates as its bed and colours allow', () => {
  const expected = {
    'Bambu Lab A1 mini': [[4, 5, 4], [4, 5, 6], [3, 4, 4]],
    'Bambu Lab P1S': [[2, 3, 2], [2, 3, 4], [2, 3, 3]],
    'Bambu Lab A1': [[2, 3, 2], [2, 3, 4], [1, 2, 2]],
    // Its slicer is OrcaSlicer, so the bow isn't put in the ribbon's hollow.
    'Voron 0.1': [[5, 5, 5], [5, 5, 6], [5, 5, 5]],
  };
  for (const [name, rows] of Object.entries(expected)) {
    const plates = [CHRISTMAS, pair('blue', 'gold'), pair('red', 'red')].map((colours) =>
      ['rosette', 'snowflake', 'holly'].map((id) => platesFor(printer(name), bow(id), colours).length));
    assert.deepEqual(plates, rows, name);
  }
});

test("the project asks for the settings in the print notes and leaves the rest to the slicer's presets", () => {
  const fromNotes = {
    sparse_infill_density: '10%', sparse_infill_pattern: 'gyroid', wall_generator: 'arachne', reduce_crossing_wall: '1',
    // Or OrcaSlicer's presets add them, and they can reach past the edge of the bed.
    brim_type: 'no_brim', skirt_loops: '0',
  };
  for (const [name, tag] of [['Bambu Lab A1 mini', undefined], ['Prusa MK4S', '2.3.2']] as const) {
    const on = printer(name);
    const { settings, files: names, plates, about } = projectOf(on, bow('snowflake')).project;
    const filaments = [settings.filament_colour].flat().length;
    assert.equal(filaments, 3, 'green, red and white');
    for (const [key, value] of Object.entries(fromNotes)) assert.equal(settings[key], value, `${name}: ${key}`);
    assert.equal(settings.printer_settings_id, on.presets.printer);
    assert.equal(settings.print_settings_id, on.presets.print);
    assert.deepEqual(settings.filament_settings_id, Array(filaments).fill(on.presets.filament));
    // The slicer keeps only what is listed here, and takes everything else from the presets.
    const [print, ...others] = settings.different_settings_to_system;
    assert.deepEqual(print.split(';').sort(), Object.keys(fromNotes).sort(), name);
    assert.deepEqual(others, Array(filaments + 1).fill(''), `${name}: the filament and printer presets are unchanged`);
    for (const { parts } of plates) for (const part of parts) assert.deepEqual(part.settings, {}, `${name}: ${part.name} has no settings of its own`);
    assert.equal(names.some((file) => /gcode/i.test(file)) || Object.keys(settings).some((key) => /gcode/i.test(key)), false, 'no G-code');
    // The version each slicer reads: old enough that it never says the file is newer than it is.
    assert.match(about.Application, /^BambuStudio-02\.00\.00\./);
    assert.equal(about.OrcaSlicer, tag, name);
  }
});

test('the project carries the credit and the licence', () => {
  const { about } = projectOf(printer('Bambu Lab A1 mini'), bow('rosette')).project;
  assert.match(about.Title, /Gift Card Slide & Seek.*seed 70/);
  assert.match(about.Copyright, /Gift Card Slide & Seek by PapaG \(CodeFatherG\)/);
  assert.match(about.License, /CC BY-NC-SA 4\.0/);
});
