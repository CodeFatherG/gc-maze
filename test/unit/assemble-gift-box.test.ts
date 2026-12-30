// The full download holds everything for the present in one zip, named after the seed used. If any part doesn't load,
// nothing is saved, so the Maker never prints from half a kit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { assembleFile, assembleGiftBox, ProjectNotMade } from '../../src/application/maker-session/index.ts';
import { baseById, bowById, EXTRAS, findPrinters, PARTS_DIR, TAGS, type ColourName } from '../../src/domain/print-kit/index.ts';
import { partFiles } from '../../src/domain/maker-session/index.ts';
import { pair } from '../support/print-colours.ts';
import { readZip } from '../support/stl-check.ts';

const bow = bowById('rosette')!;
const base = baseById('window')!;
const [tag, UNDER_BOW, HANGING] = TAGS; // no tag, unless a test says so
const colours = pair('green', 'red');
const own = [{ name: '3_Card_drawer_sparse_seed70.stl', bytes: new Uint8Array([1]) }];

/** The names of the files in a zip, read from its central directory. */
function zipNames(zip: Uint8Array): string[] {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const names: string[] = [];
  for (let i = 0; i + 46 <= zip.length; i++) {
    if (view.getUint32(i, true) !== 0x02014b50) continue;
    const length = view.getUint16(i + 28, true);
    names.push(new TextDecoder().decode(zip.subarray(i + 46, i + 46 + length)));
  }
  return names;
}

test("the zip is named for its kind of maze and the seed, and holds the run's files, every part, the print notes and the licence", async () => {
  const asked: string[] = [];
  const fetchFile = async (url: string) => {
    asked.push(url);
    return new Uint8Array([2]);
  };
  const box = await assembleGiftBox({ seed: 70, bow, base, tag, colours, own, fetchFile, signal: new AbortController().signal });
  assert.equal(box.name, 'Gift_Card_Slide_and_Seek_sparse_seed70.zip');
  assert.deepEqual(asked, partFiles(bow, base, tag).map((name) => PARTS_DIR + name), "every part comes from the site's own folder");
  assert.deepEqual(zipNames(box.bytes), ['3_Card_drawer_sparse_seed70.stl', ...partFiles(bow, base, tag), 'Print_notes.txt', 'LICENSE.txt']);
  assert.deepEqual(asked.filter((url) => url.includes('Box_base')), [`${PARTS_DIR}2_Box_base_cutout_peek.stl`], 'only the chosen base');
});

test('a dense present is named dense and holds the dense base', async () => {
  const asked: string[] = [];
  const fetchFile = async (url: string) => {
    asked.push(url);
    return new Uint8Array([2]);
  };
  const dense = baseById('window', 'dense')!;
  const box = await assembleGiftBox({ seed: 70, bow, base: dense, tag, colours, own: [], fetchFile, signal: new AbortController().signal });
  assert.equal(box.name, 'Gift_Card_Slide_and_Seek_dense_seed70.zip');
  assert.deepEqual(asked.filter((url) => url.includes('Box_base')), [`${PARTS_DIR}2_Box_base_cutout_peek_dense.stl`]);
});

for (const [tagged, parts] of [
  [UNDER_BOW, [{ name: 'Gift tag', file: '5_Gift_tag_print_face_down.stl', colour: 'white', said: 'White' }]],
  [HANGING, [
    { name: 'Tag strap', file: '5_Tag_strap_print_lugs_up.stl', colour: 'ribbon', said: 'Red' },
    { name: 'Hanging tag', file: '5_Hanging_tag_print_face_down.stl', colour: 'white', said: 'White' },
  ]],
] as const) test(`a present with a ${parts.map(({ name }) => name.toLowerCase()).join(' and ')} holds them in place of the disc, and the print notes and the print project have them too`, async (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'gift-box-'));
  t.after(() => fs.rmSync(folder, { recursive: true }));
  const [printer] = findPrinters('A1 mini');
  let printed: ReadonlyArray<{ name: string; colour: string }> = [];
  const make = async ({ parts: all }: { parts: ReadonlyArray<{ name: string; colour: string }> }) => {
    printed = all;
    return new Uint8Array([3]);
  };
  const fetchFile = async () => new Uint8Array([2]);
  const { bytes } = await assembleGiftBox({
    seed: 70, bow, base, tag: tagged, colours, own, fetchFile, signal: new AbortController().signal, project: { printer, make },
  });
  const file = path.join(folder, 'box.zip');
  fs.writeFileSync(file, bytes);
  const { names, entries } = readZip(file);
  assert.ok(!names.includes('5_Disc_print_flat.stl'));
  const notes = entries['Print_notes.txt'].toString().replace(/\s+/g, ' ');
  for (const part of parts) {
    assert.equal(names.filter((name) => name === part.file).length, 1, part.file);
    assert.ok(notes.includes(`- ${part.name}: ${part.file}, print 1. ${part.said}.`), part.name);
    assert.equal(printed.find(({ name }) => name === part.name)?.colour, part.colour);
  }
  assert.deepEqual(printed.map(({ name }) => name), [
    'Card drawer', 'Box top', 'Box base', 'Ribbon', 'Twist pin', ...parts.map(({ name }) => name), 'Rosette bow',
  ]);
});

test('a present with a cash cover holds it once, and the print notes and the print project have it too', async (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'gift-box-'));
  t.after(() => fs.rmSync(folder, { recursive: true }));
  const [printer] = findPrinters('A1 mini');
  const boxWith = async (extras: typeof EXTRAS) => {
    let printed: ReadonlyArray<{ name: string; colour: string; stl: Uint8Array }> = [];
    const make = async ({ parts }: { parts: typeof printed }) => {
      printed = parts;
      return new Uint8Array([3]);
    };
    const { bytes } = await assembleGiftBox({
      seed: 70, bow, base, tag, extras, colours, own, fetchFile: async (url) => new TextEncoder().encode(url), signal: new AbortController().signal, project: { printer, make },
    });
    const file = path.join(folder, 'box.zip');
    fs.writeFileSync(file, bytes);
    return { ...readZip(file), printed };
  };
  const [without, box] = [await boxWith([]), await boxWith(EXTRAS)];
  const COVER = '3_Cash_cover_print_flat.stl';
  assert.deepEqual([...box.names].sort(), [...without.names, COVER].sort());
  assert.deepEqual(without.names.filter((name) => Buffer.compare(without.entries[name], box.entries[name]) !== 0), ['Print_notes.txt']);
  assert.ok(box.entries['Print_notes.txt'].toString().replace(/\s+/g, ' ').includes(`- Cash cover: ${COVER}, print 1. Green.`));
  const added = box.printed.filter(({ name }) => !without.printed.some((part) => part.name === name));
  assert.deepEqual(added.map(({ name, colour, stl }) => [name, colour, new TextDecoder().decode(stl)]), [['Cash cover', 'box', PARTS_DIR + COVER]]);
  assert.equal(box.printed.length, without.printed.length + 1);
});

test('a cash cover that does not load means no zip at all', async () => {
  const fetchFile = async (url: string) => {
    if (url.includes('Cash_cover')) throw new Error('not loaded');
    return new Uint8Array([2]);
  };
  await assert.rejects(assembleGiftBox({ seed: 70, bow, base, tag, extras: EXTRAS, colours, own, fetchFile, signal: new AbortController().signal }), /not loaded/);
});

test('a part that does not load means no zip at all', async () => {
  const fetchFile = async (url: string) => {
    if (url.endsWith('2_Box_base_cutout_peek.stl')) throw new Error('not loaded');
    return new Uint8Array([2]);
  };
  await assert.rejects(assembleGiftBox({ seed: 70, bow, base, tag, colours, own, fetchFile, signal: new AbortController().signal }));
});

test('the colours change only the print notes', async (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'gift-box-'));
  t.after(() => fs.rmSync(folder, { recursive: true }));
  const fetchFile = async (url: string) => new TextEncoder().encode(url);
  const boxIn = async (box: ColourName, ribbon: ColourName) => {
    const { name, bytes } = await assembleGiftBox({
      seed: 70, bow, base, tag, colours: pair(box, ribbon), own, fetchFile, signal: new AbortController().signal,
    });
    const file = path.join(folder, `${box}.zip`);
    fs.writeFileSync(file, bytes);
    return { name, ...readZip(file) };
  };
  const [first, second] = [await boxIn('green', 'red'), await boxIn('blue', 'gold')];
  assert.equal(second.name, first.name);
  assert.deepEqual(second.names, first.names);
  const differing = first.names.filter((name) => Buffer.compare(first.entries[name], second.entries[name]) !== 0);
  assert.deepEqual(differing, ['Print_notes.txt']);
});

test('a printer adds its project to the zip, made from the same parts, and only the print notes change with it', async (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'gift-box-'));
  t.after(() => fs.rmSync(folder, { recursive: true }));
  const [printer] = findPrinters('Ender-3 V3 SE');
  const fetchFile = async (url: string) => new TextEncoder().encode(url);
  const asked: Array<{ seed: number; printer: unknown; names: string[]; stl: string[]; ears: unknown[] }> = [];
  const make = async ({ seed, printer: on, parts }: { seed: number; printer: unknown; parts: ReadonlyArray<{ name: string; stl: Uint8Array; ears: unknown }> }) => {
    asked.push({ seed, printer: on, names: parts.map(({ name }) => name), stl: parts.map(({ stl }) => new TextDecoder().decode(stl)), ears: parts.map(({ ears }) => ears) });
    return new TextEncoder().encode('the project');
  };
  const sheet = { name: 'Solution_sheet_sparse_seed70.png', bytes: new Uint8Array([3]) };
  const boxWith = async (project?: { printer: typeof printer; make: typeof make }) => {
    const { name, bytes } = await assembleGiftBox({
      seed: 70, bow, base, tag, colours, own: [sheet, ...own], fetchFile, signal: new AbortController().signal, project,
    });
    const file = path.join(folder, 'box.zip');
    fs.writeFileSync(file, bytes);
    return { name, ...readZip(file) };
  };
  const [without, box] = [await boxWith(), await boxWith({ printer, make })];

  const PROJECT = 'Print_project_sparse_seed70_Creality_Ender-3_V3_SE.3mf';
  assert.equal(box.name, without.name);
  assert.deepEqual([...box.names].sort(), [...without.names, PROJECT].sort());
  assert.equal(box.entries[PROJECT].toString(), 'the project');
  assert.deepEqual(without.names.filter((name) => Buffer.compare(without.entries[name], box.entries[name]) !== 0), ['Print_notes.txt']);
  assert.ok(box.entries['Print_notes.txt'].toString().includes(PROJECT), 'the notes say what the file is');

  assert.equal(asked.length, 1);
  assert.deepEqual([asked[0].seed, asked[0].printer], [70, printer]);
  assert.deepEqual(asked[0].names, ['Card drawer', 'Box top', 'Box base', 'Ribbon', 'Twist pin', 'Disc', 'Rosette bow']);
  assert.deepEqual(asked[0].stl, ['\u0001', ...partFiles(bow, base, tag).map((name) => PARTS_DIR + name)], 'the drawer just made, then the parts');
  const boxCorners = [[-48.5, -50], [48.5, -50], [48.5, 50], [-48.5, 50]];
  const drawerCorners = [[-30.5, 49.7], [30.5, 49.7], [-48.5, -45.6], [48.5, -45.6], [-9, -49.7], [9, -49.7]];
  assert.deepEqual(asked[0].ears, [drawerCorners, boxCorners, boxCorners, [], [], [], []], 'brim ears for the drawer, top and base only');
});

test("a project that can't be made means no zip at all, and is told apart from a part that did not load", async () => {
  const [printer] = findPrinters('A1 mini');
  const make = async (): Promise<Uint8Array> => {
    throw new Error('no room');
  };
  const request = { seed: 70, bow, base, tag, colours, own, signal: new AbortController().signal, project: { printer, make } };
  await assert.rejects(assembleGiftBox({ ...request, fetchFile: async () => new Uint8Array([2]) }), ProjectNotMade);
  const offline = async () => {
    throw new Error('not loaded');
  };
  await assert.rejects(assembleGiftBox({ ...request, fetchFile: offline }), (error) => !(error instanceof ProjectNotMade));
});

test('the project, the notes and the licence can each be made alone, the same as in the zip', async (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'gift-box-'));
  t.after(() => fs.rmSync(folder, { recursive: true }));
  const [printer] = findPrinters('A1 mini');
  const asked: unknown[] = [];
  const make = async (request: unknown) => {
    asked.push(request);
    return new Uint8Array([3]);
  };
  const request = {
    seed: 70, bow, base, tag: HANGING, extras: EXTRAS, colours, own, fetchFile: async (url: string) => new TextEncoder().encode(url),
    signal: new AbortController().signal, project: { printer, make },
  };
  const file = path.join(folder, 'box.zip');
  fs.writeFileSync(file, (await assembleGiftBox(request)).bytes);
  const { entries } = readZip(file);
  for (const [which, name] of [
    ['project', 'Print_project_sparse_seed70_Bambu_Lab_A1_mini.3mf'], ['notes', 'Print_notes.txt'], ['licence', 'LICENSE.txt'],
  ] as const) {
    const alone = await assembleFile(which, request);
    assert.equal(alone.name, name);
    assert.ok(entries[name].equals(Buffer.from(alone.bytes)), name);
  }
  assert.equal(asked.length, 2, 'the project for the zip, and the one alone');
  assert.deepEqual(asked[1], asked[0], 'made from the same parts');
});

test("a project asked for alone that can't be made is told apart from a part that did not load, and the notes and the licence need no part", async () => {
  const [printer] = findPrinters('A1 mini');
  const make = async (): Promise<Uint8Array> => {
    throw new Error('no room');
  };
  const offline = async () => {
    throw new Error('not loaded');
  };
  const request = { seed: 70, bow, base, tag, colours, own, signal: new AbortController().signal, project: { printer, make }, fetchFile: offline };
  await assert.rejects(assembleFile('project', { ...request, fetchFile: async () => new Uint8Array([2]) }), ProjectNotMade);
  await assert.rejects(assembleFile('project', request), (error) => !(error instanceof ProjectNotMade));
  for (const which of ['notes', 'licence'] as const) assert.ok((await assembleFile(which, request)).bytes.length > 0, which);
});
