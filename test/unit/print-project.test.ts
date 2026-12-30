// The print project opens in the Maker's slicer with every part laid out and the settings made. It is read back as a slicer
// reads it and measured against the part files themselves, so a part that would hang off the bed or run into another fails.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { assembleGiftBox } from '../../src/application/maker-session/index.ts';
import { makePrintProject } from '../../src/application/maker-session/print-project.ts';
import {
  basesFor, bowById, BOWS, boxParts, colourOf, EXTRAS, layOut, outlineOf, ownColour, PRINTERS, TAGS, type Base, type Bow, type PartColour, type PresentColours, type Printer, type Tag,
} from '../../src/domain/print-kit/index.ts';
import { EAR_RADIUS, earsAsFiled, howItLies, plateFaults, readPrintProject } from '../support/print-project.ts';
import { pair } from '../support/print-colours.ts';
import { colX, DENSE, manifold, readBinaryStl, SPARSE, stlToManifold } from '../support/stl-check.ts';

const CHRISTMAS = pair('green', 'red');
const ALL_BASES = [...basesFor('sparse'), ...basesFor('dense')];
const [HIDDEN] = ALL_BASES;
const [NO_TAG, UNDER_BOW, HANGING] = TAGS;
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

type EarPlaces = ReadonlyArray<readonly [x: number, y: number]>;
const BOX_CORNERS: EarPlaces = [[-48.5, -50], [48.5, -50], [48.5, 50], [-48.5, 50]];
/** Where each part's outer corners and bends are, from its middle. The parts not listed don't lift, so they have no ears. */
const EARS: Readonly<Record<string, EarPlaces>> = {
  'Box top': BOX_CORNERS,
  'Box base': BOX_CORNERS,
  // The back corners, the ends of the wide front and the front tab.
  'Card drawer': [[-30.5, 49.7], [30.5, 49.7], [-48.5, -45.6], [48.5, -45.6], [-9, -49.7], [9, -49.7]],
};
const earsOf = (name: string): EarPlaces => EARS[name] ?? [];

interface Part {
  name: string;
  colour: PartColour;
  stl: Buffer;
  ears: EarPlaces;
}
/** Everything to print for this present, from the files the Maker gets. */
function partsOf(chosen: Bow, base: Base, tag = NO_TAG, extras: typeof EXTRAS = []): Part[] {
  const part = (name: string, colour: PartColour, file: string): Part => ({ name, colour, stl: read(file), ears: earsOf(name) });
  return [
    part('Card drawer', 'box', DRAWERS[base.boxKind]),
    ...boxParts(base, tag).map(({ name, colour, file }) => part(name, colour, `site/fixed_parts/${file}`)),
    ...chosen.files.map(({ what, colour, file }) => part(what, colour, `site/fixed_parts/${file}`)),
    ...extras.map(({ part: { name, colour, file } }) => part(name, colour, `site/fixed_parts/${file}`)),
  ];
}

function projectOf(on: Printer, chosen: Bow, base = HIDDEN, colours: PresentColours = CHRISTMAS, tag: Tag = NO_TAG, extras: typeof EXTRAS = []) {
  const parts = partsOf(chosen, base, tag, extras);
  return { parts, project: readPrintProject(makePrintProject({ seed: 70, printer: on, colours, parts }), on.bed.size) };
}

const outlines = new Map<Buffer, ReturnType<typeof outlineOf>>();
/** Only the layout, without the file: far quicker. */
function platesFor(on: Printer, chosen: Bow, colours: PresentColours = CHRISTMAS, tag: Tag = NO_TAG) {
  return layOut(partsOf(chosen, HIDDEN, tag).map((part) => {
    if (!outlines.has(part.stl)) outlines.set(part.stl, outlineOf(readBinaryStl(part.stl).positions, part.ears));
    return { ...part, outline: outlines.get(part.stl)!, colour: colourOf(part.colour, colours).code };
  }), on);
}

test("every part is on a plate once, flat, unchanged and in one colour, it and its brim ears clear of the others, the bed's edge and where the printer can't print", async () => {
  const presents = [
    ...['Bambu Lab A1 mini', 'Bambu Lab P1S'].flatMap((name) => [
      ...BOWS.map((chosen) => [name, chosen, HIDDEN, NO_TAG] as const),
      ...['rosette', 'snowflake', 'holly'].flatMap((id) => [UNDER_BOW, HANGING].map((tag) => [name, bow(id), HIDDEN, tag] as const)),
      ...ALL_BASES.map((base) => [name, bow('holly'), base, NO_TAG] as const),
    ]),
    ['Flashforge Adventurer 5M', bow('big-floppy'), HIDDEN, NO_TAG] as const, // its bed starts at -110, -110
    ...[UNDER_BOW, HANGING].map((tag) => ['Qidi X-Plus', bow('rosette'), HIDDEN, tag] as const), // its bed is shallow, so the drawer is turned
  ];
  let anyTurned = false;
  for (const [name, chosen, base, tag] of presents) {
    const on = printer(name);
    const what = `${name}, ${chosen.name}, ${base.part.file}, ${tag.name}`;
    const { parts, project } = projectOf(on, chosen, base, CHRISTMAS, tag);
    assert.deepEqual(project.plates.flatMap((plate) => plate.parts.map((part) => part.name)).sort(), parts.map((part) => part.name).sort(), what);
    for (const plate of project.plates) {
      const lying = plate.parts.map((part) => {
        const { colour, stl } = parts.find((p) => p.name === part.name)!;
        assert.equal(project.settings.filament_colour[part.filament], colourOf(colour, CHRISTMAS).code, `${what}: colour of ${part.name}`);
        assert.ok(part.closed, `${what}: ${part.name} is a closed shape`);
        const lies = howItLies(part, stl);
        assert.ok(lies, `${what}: ${part.name} lies as its file does`);
        return { name: part.name, stl, ears: earsOf(part.name), ...lies };
      });
      assert.equal(new Set(plate.parts.map((part) => part.filament)).size, 1, `${what}: one colour on ${plate.name}`);
      assert.deepEqual(await plateFaults(on.bed, lying), [], `${what}: ${plate.name}`);
      if (lying.some(({ turned }) => turned)) anyTurned = true;
    }
  }
  assert.ok(anyTurned, 'a turned part was measured too');
});

/** The project in the download for this printer, with the parts it was made from. */
async function downloadedProject(on: Printer, chosen: Bow, base: Base, tag: Tag) {
  const made: Array<{ parts: ReadonlyArray<{ name: string; stl: Uint8Array }>; bytes: Uint8Array }> = [];
  await assembleGiftBox({
    seed: 70, bow: chosen, base, tag, colours: CHRISTMAS, own: [{ name: '3_Card_drawer.stl', bytes: read(DRAWERS[base.boxKind]) }],
    fetchFile: async (url) => read(`site/${url}`),
    signal: new AbortController().signal,
    project: {
      printer: on,
      make: async (request) => {
        const bytes = makePrintProject(request);
        made.push({ parts: request.parts, bytes });
        return bytes;
      },
    },
  });
  const [{ parts, bytes }] = made;
  return readPrintProject(bytes, on.bed.size).plates.flatMap((plate) => plate.parts).map((part) => {
    const { stl } = parts.find(({ name }) => name === part.name)!;
    const lies = howItLies(part, stl);
    assert.ok(lies, `${part.name} lies as its file does`);
    return { ...part, stl, places: earsAsFiled(part, stl, lies) };
  });
}

test('the box top, base and drawer have a brim ear on each outer corner, and nothing else has one', async () => {
  const inOrder = (places: EarPlaces) => places.map(([x, y]) => [+x.toFixed(2) + 0, +y.toFixed(2) + 0]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  for (const on of ['Bambu Lab P1S', 'Qidi X-Plus'].map(printer)) {
    for (const [base, tag] of ALL_BASES.map((each, i) => [each, TAGS[i % TAGS.length]] as const)) {
      for (const { name, ears, places } of await downloadedProject(on, bow('holly'), base, tag)) {
        const what = `${on.name}, ${base.part.file}, ${tag.name}: ${name}`;
        assert.deepEqual(inOrder(places), inOrder(earsOf(name)), what);
        for (const [, , z, radius] of ears) {
          assert.equal(radius, EAR_RADIUS, what);
          // A slicer leaves out an ear that is above the bed.
          assert.ok(z <= 0 && z > -0.01, `${what}: an ear is on the bed, not at ${z}`);
        }
      }
    }
  }
});

test("no brim ear reaches a hole, a groove or the maze's way out", async () => {
  const M = await manifold();
  const measured = new Set<Uint8Array>();
  for (const base of ALL_BASES) {
    for (const { name, stl, places } of await downloadedProject(printer('Bambu Lab P1S'), bow('rosette'), base, NO_TAG)) {
      if (!(name in EARS) || measured.has(stl)) continue;
      measured.add(stl);
      assert.ok(places.length, `${name} has ears to measure`);
      const solid = await stlToManifold(stl);
      const { min, max } = solid.boundingBox();
      const firstLayer = solid.slice(min[2] + 0.1);
      // Outlines run anticlockwise and holes clockwise.
      const area = (loop: ReadonlyArray<readonly number[]>) =>
        loop.reduce((sum, [x, y], i) => sum + x * loop[(i + 1) % loop.length][1] - y * loop[(i + 1) % loop.length][0], 0) / 2;
      const holes = new M.CrossSection(firstLayer.toPolygons().filter((loop) => area(loop) < 0).map((loop) => [...loop].reverse()));
      for (const [x, y] of places) {
        const what = `${name}, ${base.part.file}, ear at ${x.toFixed(1)}, ${y.toFixed(1)}`;
        const ear = M.CrossSection.circle(EAR_RADIUS, 64).translate([(min[0] + max[0]) / 2 + x, (min[1] + max[1]) / 2 + y]);
        assert.ok(firstLayer.intersect(ear).area() > 5, `${what}: it holds on to the part`);
        assert.ok(holes.intersect(ear).area() < 0.01, `${what}: over a hole`);
        // Plastic above an ear, where the first layer has none, is the roof of a groove. An overhang further up is out of its way.
        for (const height of [0.5, 1, 1.5, 2, 3, 4, 4.9]) {
          assert.ok(solid.slice(min[2] + height).subtract(firstLayer).intersect(ear).area() < 0.05, `${what}: in a groove, ${height} mm up`);
        }
        // The maze opens through the drawer's back edge, at any of its columns.
        if (name === 'Card drawer' && y > 0) {
          const grid = base.boxKind === 'dense' ? DENSE : SPARSE;
          const widest = Math.max(Math.abs(colX(0, grid)), Math.abs(colX(grid.cols - 1, grid))) + grid.pitch / 2;
          assert.ok(Math.abs(x) - EAR_RADIUS > widest, `${what}: across the way out`);
        }
      }
    }
  }
  assert.equal(measured.size, 1 + ALL_BASES.length + 2, 'the top, every base and a drawer of each kind');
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
        const lying = plate.parts.map(({ part, turned, at }) => ({ name: part.name, stl: part.stl, ears: part.ears, turned, at }));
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

test('a plate is named after the parts on it, then its colour, so the Maker can pick the one to print', () => {
  const namesOf = (on: string, id: string, colours: PresentColours, tag = NO_TAG) =>
    projectOf(printer(on), bow(id), HIDDEN, colours, tag).project.plates.map(({ name }) => name);
  const [MINI, P1S] = ['Bambu Lab A1 mini', 'Bambu Lab P1S'];

  assert.deepEqual(namesOf(P1S, 'rosette', CHRISTMAS), ['Box (green)', 'Ribbon and bow (red)']);
  assert.deepEqual(namesOf(P1S, 'rosette', CHRISTMAS, HANGING), ['Box (green)', 'Ribbon and bow (red)', 'Hanging tag (white)']);
  // This bed is too small for the whole box, so "Box" would not say which part is where.
  assert.deepEqual(namesOf(MINI, 'rosette', CHRISTMAS),
    ['Box top and twist pin (green)', 'Box base (green)', 'Card drawer (green)', 'Ribbon and bow (red)']);
  // The leaves are green, so only half of the bow is with the ribbon.
  assert.deepEqual(namesOf(P1S, 'holly', CHRISTMAS), ['Box and holly leaves (green)', 'Ribbon, holly berry cap and disc (red)']);
  assert.deepEqual(namesOf(P1S, 'snowflake', pair('white', 'silver'), UNDER_BOW), ['Box, snowflake bow and gift tag (white)', 'Ribbon (silver)']);
  assert.deepEqual(namesOf(P1S, 'rosette', pair('red', 'red')), ['Box, ribbon and bow (red)']);
  // A long list is cut short.
  assert.deepEqual(namesOf(MINI, 'holly', pair('red', 'red')),
    ['Box top, ribbon and 3 more (red)', 'Box base (red)', 'Card drawer (red)', 'Holly leaves (green)']);
  assert.deepEqual(namesOf(P1S, 'rosette', { ...CHRISTMAS, box: ownColour('#12ab34') }), ['Box (#12AB34)', 'Ribbon and bow (red)']);
});

test('no two plates in a project have the same name', () => {
  // With one colour for everything, only the parts can tell the plates apart.
  for (const on of ['Bambu Lab A1 mini', 'Bambu Lab P1S', 'Voron 0.1']) {
    for (const id of ['rosette', 'snowflake', 'holly']) {
      for (const tag of TAGS) {
        const names = projectOf(printer(on), bow(id), HIDDEN, pair('red', 'red'), tag).project.plates.map(({ name }) => name);
        assert.deepEqual(names, [...new Set(names)], `${on}, ${id}, ${tag.name}`);
      }
    }
  }
});

test('a present takes as few plates as its bed and colours allow', () => {
  const expected = {
    'Bambu Lab A1 mini': [[4, 5, 4], [4, 5, 6], [3, 4, 4]],
    'Bambu Lab P1S': [[2, 3, 2], [2, 3, 4], [1, 2, 2]],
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

test('a gift tag adds one white plate, unless something else is white too', () => {
  const expected = {
    'Bambu Lab A1 mini': [[5, 5, 5], [4, 4, 6]],
    'Bambu Lab P1S': [[3, 3, 3], [2, 2, 4]],
  };
  for (const [name, rows] of Object.entries(expected)) {
    for (const [tag, which] of [[UNDER_BOW, 'under the bow'], [HANGING, 'hanging']] as const) {
      const plates = [CHRISTMAS, pair('white', 'silver')].map((colours) =>
        ['rosette', 'snowflake', 'holly'].map((id) => platesFor(printer(name), bow(id), colours, tag).length));
      assert.deepEqual(plates, rows, `${name}, tag ${which}`);
    }
  }
});

test("the cash cover goes on a plate of the box's colour, flat, whole and clear of the other parts, and adds a plate only where a small bed has no room left", async () => {
  const added = {
    'Bambu Lab A1 mini': { rosette: 0, holly: 0 },
    'Bambu Lab P1S': { rosette: 0, holly: 0 },
    'Voron 0.1': { rosette: 1, holly: 0 },
  };
  for (const [name, bows] of Object.entries(added)) {
    for (const [id, more] of Object.entries(bows)) {
      const on = printer(name);
      const what = `${name}, ${id}`;
      const { parts, project } = projectOf(on, bow(id), HIDDEN, CHRISTMAS, NO_TAG, EXTRAS);
      assert.equal(project.plates.length, projectOf(on, bow(id)).project.plates.length + more, `${what}: plates`);
      const plates = project.plates.filter((plate) => plate.parts.some((part) => part.name === 'Cash cover'));
      assert.equal(plates.length, 1, `${what}: on one plate`);
      assert.equal(plates[0].parts.filter((part) => part.name === 'Cash cover').length, 1, `${what}: once`);
      const lying = plates[0].parts.map((part) => {
        assert.equal(project.settings.filament_colour[part.filament], CHRISTMAS.box.code, `${what}: colour of ${part.name}`);
        assert.ok(part.closed, `${what}: ${part.name} is a closed shape`);
        const { stl } = parts.find((p) => p.name === part.name)!; // the project was made from them
        const lies = howItLies(part, stl);
        assert.ok(lies, `${what}: ${part.name} lies as its file does`);
        return { name: part.name, stl, ears: earsOf(part.name), ...lies };
      });
      assert.deepEqual(await plateFaults(on.bed, lying), [], what);
    }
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
    // Ears placed by hand are "Painted" in both slicers, under a name of its own in each. OrcaSlicer's brim_ears picks its own places.
    const painted = { brim_type: on.slicer === 'OrcaSlicer' ? 'painted' : 'brim_ears', brim_width: '0' };
    for (const { parts } of plates) for (const part of parts) {
      assert.deepEqual(part.settings, part.name in EARS ? painted : {}, `${name}: ${part.name}'s own settings`);
    }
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
