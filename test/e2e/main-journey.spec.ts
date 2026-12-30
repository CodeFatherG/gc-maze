// What every Maker does, whichever browser and device they have: make a maze, save its files, name its tag, print its sheet. This runs
// in every browser the site supports, at desktop and phone size, before the site is published; the other browser tests run
// in Chromium only.
import { test, expect } from '@playwright/test';
import { loadEngine } from '../../src/infrastructure/drawer-production/engine.ts';
import { makeDrawer } from '../../src/domain/drawer-production/make-drawer.ts';
import { layOutMaze } from '../../src/domain/maze-design/maze.ts';
import { download } from '../support/downloads.ts';
import { makeMaze, nameTag, pickPrinter } from '../support/maker-page.ts';
import { printCalls, printSource, watchPrints } from '../support/print-calls.ts';
import { howItLies, readPrintProject } from '../support/print-project.ts';
import { readZip } from '../support/stl-check.ts';
import { engravedTag } from '../support/tag-face.ts';

test('a Maker makes a maze, saves the drawer, the sheet, the gift box and a tag with a name, and prints the sheet', async ({ page, context, baseURL }) => {
  const requests: string[] = [];
  context.on('request', (request) => requests.push(request.url()));
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await watchPrints(page);
  await page.goto('/');

  const u = await makeMaze(page, 70);

  const drawer = await download(page, u.stl);
  expect(drawer.name).toBe('3_Card_drawer_sparse_seed70.stl');
  const made = makeDrawer(await loadEngine(), layOutMaze(70));
  if (!made.released) throw new Error(`the drawer made outside the browser failed ${made.failedTest}`);
  expect(drawer.bytes.equals(Buffer.from(made.stl)), 'every browser makes the same drawer').toBe(true);

  const sheet = await download(page, u.sheet);
  expect(sheet.name).toBe('Solution_sheet_sparse_seed70.png');
  expect(sheet.bytes.toString('latin1', 1, 4)).toBe('PNG');
  expect([sheet.bytes.readUInt32BE(16), sheet.bytes.readUInt32BE(20)], 'the sheet at full size').toEqual([1800, 2200]);

  const box = await download(page, u.everything);
  expect(box.name).toBe('Gift_Card_Slide_and_Seek_sparse_seed70.zip');
  const zip = readZip(box.path);
  expect(zip.ok).toBe(true);
  expect(zip.entries[drawer.name]?.equals(drawer.bytes), 'the gift box holds the drawer').toBe(true);
  expect(zip.entries[sheet.name]?.equals(sheet.bytes), 'the gift box holds the sheet').toBe(true);

  await pickPrinter(page, 'Bambu Lab A1 mini');
  const withProject = readZip((await download(page, u.everything)).path);
  const project = readPrintProject(withProject.entries['Print_project_sparse_seed70_Bambu_Lab_A1_mini.3mf'], [180, 180]);
  expect(project.plates).toHaveLength(4);
  const inProject = project.plates.flatMap(({ parts }) => parts).find(({ name }) => name === 'Card drawer')!;
  expect(howItLies(inProject, drawer.bytes), 'the print project holds the drawer').not.toBeNull();

  await nameTag(page, /^Tag under the bow/, 'Zoë');
  const tag = await download(page, u.engravedTagFile);
  expect(tag.name).toBe('5_Gift_tag_engraved_print_face_down.stl');
  expect(tag.bytes.equals(await engravedTag('under-bow', 'Zoë')), 'every browser engraves the same tag').toBe(true);

  expect(await printSource(page), 'no sheet is loaded until the Maker prints').toBeNull();
  await u.print.click();
  await expect.poll(() => printCalls(page)).toMatchObject([{ marker: true, natural: [1800, 2200] }]);

  const { origin } = new URL(baseURL!); // the config always sets baseURL
  expect(requests.filter((url) => /zo(ë|%C3%AB)/i.test(url)), 'the name on the tag is in no request').toEqual([]);
  const elsewhere = requests.filter((url) => /^https?:/.test(url) && new URL(url).origin !== origin);
  expect(elsewhere, 'nothing about the Maker leaves the device').toEqual([]);
  expect(errors).toEqual([]);
});
