// What every Maker does, whichever browser and device they have: make a maze, save its files, print its sheet. This runs
// in every browser the site supports, at desktop and phone size; the other browser tests run in Chromium only.
import { test, expect, type Locator } from '@playwright/test';
import fs from 'node:fs';
import { loadEngine } from '../../src/infrastructure/drawer-production/engine.ts';
import { makeDrawer } from '../../src/domain/drawer-production/make-drawer.ts';
import { layOutMaze } from '../../src/domain/maze-design/maze.ts';
import { printCalls, printSource, watchPrints } from '../support/print-calls.ts';
import { readZip } from '../support/stl-check.ts';

test('a Maker makes a maze, saves the drawer, the sheet and the gift box, and prints the sheet', async ({ page, context, baseURL }) => {
  const requests: string[] = [];
  context.on('request', (request) => requests.push(request.url()));
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await watchPrints(page);
  await page.goto('/');

  await page.getByLabel('Seed', { exact: true }).fill('70');
  await page.getByRole('button', { name: 'Generate maze' }).click();
  // This checks that the journey works, not how fast it is, and some browsers start slowly on a busy test machine.
  await expect(page.getByTestId('seed-used')).toHaveText('70', { timeout: 15_000 });

  const save = async (button: Locator) => {
    const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
    const path = await download.path();
    return { name: download.suggestedFilename(), bytes: fs.readFileSync(path), path };
  };

  const drawer = await save(page.getByRole('button', { name: 'Download drawer only (.stl)' }));
  expect(drawer.name).toBe('3_Card_drawer_seed70.stl');
  const made = makeDrawer(await loadEngine(), layOutMaze(70));
  if (!made.released) throw new Error(`the drawer made outside the browser failed ${made.failedTest}`);
  expect(drawer.bytes.equals(Buffer.from(made.stl)), 'every browser makes the same drawer').toBe(true);

  const sheet = await save(page.getByRole('button', { name: 'Download solution sheet (.png)' }));
  expect(sheet.name).toBe('Solution_sheet_seed70.png');
  expect(sheet.bytes.toString('latin1', 1, 4)).toBe('PNG');
  expect([sheet.bytes.readUInt32BE(16), sheet.bytes.readUInt32BE(20)], 'the sheet at full size').toEqual([1800, 2200]);

  const box = await save(page.getByRole('button', { name: 'Download everything (.zip)' }));
  expect(box.name).toBe('Gift_Card_Slide_and_Seek_seed70.zip');
  const zip = readZip(box.path);
  expect(zip.ok).toBe(true);
  expect(zip.entries[drawer.name]?.equals(drawer.bytes), 'the gift box holds the drawer').toBe(true);
  expect(zip.entries[sheet.name]?.equals(sheet.bytes), 'the gift box holds the sheet').toBe(true);

  expect(await printSource(page), 'no sheet is loaded until the Maker prints').toBeNull();
  await page.getByRole('button', { name: 'Print solution sheet' }).click();
  await expect.poll(() => printCalls(page)).toMatchObject([{ marker: true, natural: [1800, 2200] }]);

  const { origin } = new URL(baseURL!); // the config always sets baseURL
  const elsewhere = requests.filter((url) => /^https?:/.test(url) && new URL(url).origin !== origin);
  expect(elsewhere, 'nothing about the Maker leaves the device').toEqual([]);
  expect(errors).toEqual([]);
});
