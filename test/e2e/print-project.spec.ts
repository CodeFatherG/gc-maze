// A Maker who picks their printer also gets one file with the plates and settings ready. It is optional: without a
// printer, nothing changes. It is made off the page's own thread, and if it can't be made nothing is saved, so the Maker never
// finds out at the printer that a file is missing.
import { test, expect, type Page, type Route } from '@playwright/test';
import { named } from '../../src/domain/print-kit/index.ts';
import { download, savedFiles } from '../support/downloads.ts';
import { customise, generateSeed, makeMaze, makerPage, openSection, pickPrinter, printersOffered } from '../support/maker-page.ts';
import { howItLies, readPrintProject } from '../support/print-project.ts';
import { readZip } from '../support/stl-check.ts';

const MINI = 'Bambu Lab A1 mini';
const NOT_MADE =
  "Your print project couldn't be made, so nothing was downloaded. Try again, or clear your printer to get the other files.";
const ALONE_NOT_MADE = "Your print project couldn't be made, so nothing was downloaded. Try again, or use the separate files.";
const NOT_LISTED = "Your printer isn't in our list. Leave this empty and use the separate files in the download.";
const MAKER = '**/print-project-worker.js';

const projectPage = (page: Page) => {
  const u = makerPage(page);
  return { ...u, box: u.section('Your gift box') };
};

/** The page, with a maze made. */
async function openWithMaze(page: Page, seed = 70) {
  await page.goto('/');
  await makeMaze(page, seed);
  await openSection(page, 'Your gift box');
  return projectPage(page);
}

/** Hold back the code that makes projects, so one stays in the making for as long as a test likes. */
async function holdProjects(page: Page): Promise<{ held: () => number; letGo: () => Promise<void> }> {
  const held: Route[] = [];
  let open = false;
  await page.route(MAKER, async (route) => {
    if (open) await route.continue();
    else held.push(route);
  });
  return {
    held: () => held.length,
    letGo: async () => {
      open = true;
      // One the page has given up on can no longer be answered.
      await Promise.all(held.map((route) => route.continue().catch(() => {})));
    },
  };
}

test('the printer is optional, and picking one by keyboard or mouse adds the project to the list', async ({ page }) => {
  await page.goto('/');
  const u = projectPage(page);
  await expect(u.printer, 'nothing to pick a printer for yet').toHaveCount(0);
  await makeMaze(page, 70);
  await openSection(page, 'Your gift box');
  await expect(u.printer).toHaveValue('');
  await expect(u.contents).toHaveCount(6);

  // By keyboard, from part of the name.
  await u.printer.focus();
  await page.keyboard.type('p1');
  await expect(printersOffered(page)).toHaveText(['Bambu Lab P1P', 'Bambu Lab P1S'], { useInnerText: true });
  await page.keyboard.type('s');
  await expect(printersOffered(page)).toHaveCount(1);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(u.printer).toHaveValue('Bambu Lab P1S');
  await expect(u.contents).toHaveCount(7);
  await expect(u.contents.first()).toContainText('Print project (3MF) · Bambu Lab P1S, for Bambu Studio');
  await expect(u.box).not.toContainText('Set your printer up');

  // By mouse. OrcaSlicer only knows the printers its owner has set up.
  await pickPrinter(page, 'Creality Ender-3 V3 SE');
  await expect(u.contents.first()).toContainText('Print project (3MF) · Creality Ender-3 V3 SE, for OrcaSlicer');
  await expect(u.box).toContainText('Set your printer up in OrcaSlicer before you open it.');

  // It stays while the present changes.
  await customise(page, 'Base', u.base(/^Open floor/));
  await customise(page, 'Bow', u.bow(/^Holly/));
  await customise(page, 'Colour', u.occasion('Birthday'));
  await makeMaze(page, 71);
  await openSection(page, 'Your gift box');
  await expect(u.printer).toHaveValue('Creality Ender-3 V3 SE');
  await expect(u.contents).toHaveCount(7);

  await u.clearPrinter.click();
  await expect(u.printer).toHaveValue('');
  await expect(u.contents).toHaveCount(6);
  await expect(u.contents.first()).toContainText('Card drawer');

  await u.printer.fill('Acme 3000');
  await expect(page.getByText(NOT_LISTED)).toBeVisible();
  await expect(printersOffered(page)).toHaveCount(0);
});

test('the download for a printer holds a project with the drawer just made', async ({ page }) => {
  await page.goto('/');
  const u = projectPage(page);
  await u.kind('Dense').click();
  await makeMaze(page, 70);
  await customise(page, 'Colour', u.occasion('Lunar New Year'));
  await customise(page, 'Bow', u.bow(/^Rosette/));
  await pickPrinter(page, MINI);
  const drawer = await download(page, u.stl);
  const { names, entries } = readZip((await download(page, u.everything)).path);
  const file = 'Print_project_dense_seed70_Bambu_Lab_A1_mini.3mf';
  expect(names).toContain(file);
  expect(names, 'and every separate file: drawer, sheet, five box parts, the bow, the notes and the licence').toHaveLength(11);
  expect(entries['Print_notes.txt'].toString()).toContain(file);

  const project = readPrintProject(entries[file], [180, 180]);
  expect(project.plates).toHaveLength(4);
  const parts = project.plates.flatMap((plate) => plate.parts);
  expect(parts.map(({ name }) => name).sort()).toEqual([
    'Box base', 'Box top', 'Card drawer', 'Disc', 'Ribbon', 'Rosette bow', 'Twist pin',
  ]);
  const ears = Object.fromEntries(parts.map((part) => [part.name, part.ears.length]));
  expect(ears, 'brim ears on the three parts whose corners could lift').toEqual({
    'Box base': 4, 'Box top': 4, 'Card drawer': 6, 'Disc': 0, 'Ribbon': 0, 'Rosette bow': 0, 'Twist pin': 0,
  });
  const colours = [named('red').code, named('gold').code];
  expect([...project.settings.filament_colour].sort(), 'the colours picked').toEqual(colours.sort());
  expect(howItLies(parts.find(({ name }) => name === 'Card drawer')!, drawer.bytes), 'the very drawer made').not.toBeNull();
  expect(howItLies(parts.find(({ name }) => name === 'Box base')!, entries['2_Box_base_dense.stl']), 'the base for it').not.toBeNull();
});

test("a project that can't be made saves nothing and says how to get the other files", async ({ page }) => {
  const u = await openWithMaze(page);
  const saved = savedFiles(page);
  const failure = u.box.getByText(NOT_MADE);
  await page.route(MAKER, (route) => route.abort());
  await pickPrinter(page, MINI);
  await u.everything.click();
  await expect(failure).toBeVisible();
  await pickPrinter(page, 'Prusa MK4S');
  await expect(failure, 'it was about the other printer').toHaveCount(0);
  await u.everything.click();
  await expect(failure).toBeVisible();
  await u.project.click();
  await expect(u.box.getByText(ALONE_NOT_MADE), 'asked for alone').toBeVisible();
  await u.clearPrinter.click();
  await expect(failure).toHaveCount(0);
  await expect(u.box.getByText(ALONE_NOT_MADE)).toHaveCount(0);
  const { names } = readZip((await download(page, u.everything)).path);
  expect(names.filter((name) => name.endsWith('.3mf'))).toEqual([]);
  expect(saved, 'only the download without a project').toEqual(['Gift_Card_Slide_and_Seek_sparse_seed70.zip']);
});

test('the page can be used while the project is made, and a new maze drops it', async ({ page }) => {
  const u = await openWithMaze(page);
  const saved = savedFiles(page);
  await pickPrinter(page, MINI);
  const first = await holdProjects(page);
  await u.everything.click();
  await expect.poll(first.held).toBe(1);
  await expect(u.box).toContainText('Getting your files together…');
  await customise(page, 'Bow', u.bow(/^Classic/));
  await expect(u.contents.nth(4)).toContainText('Bow · classic');
  const [box] = await Promise.all([page.waitForEvent('download'), first.letGo()]);
  expect(readZip(await box.path()).names, 'the bow picked when it was asked for').toContain('6_Bow_rosette.stl');

  const second = await holdProjects(page);
  await u.everything.click();
  await expect.poll(second.held).toBe(1);
  await generateSeed(page, 71);
  await expect(u.seedUsed).toHaveText('71');
  await second.letGo();
  await download(page, u.everything);
  expect(saved, 'the one dropped was never saved').toEqual([
    'Gift_Card_Slide_and_Seek_sparse_seed70.zip', 'Gift_Card_Slide_and_Seek_sparse_seed71.zip',
  ]);
});
