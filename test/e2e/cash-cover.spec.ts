// A Maker who gives cash adds a thin printed cover that holds a folded banknote in the drawer. It is an extra: the maze and the drawer
// stay as they are, and the notes and the solution sheet then say how to load a note in place of a card.
import { test, expect, type Page } from '@playwright/test';
import { labelText } from '../../src/domain/drawer-production/label.ts';
import { layOutMaze } from '../../src/domain/maze-design/maze.ts';
import { sheetLayout } from '../../src/domain/solution-guide/sheet.ts';
import { download, downloadBox } from '../support/downloads.ts';
import { drag, middleOf } from '../support/gestures.ts';
import { SHEET_LICENCE } from '../support/licence.ts';
import { makeMaze, makerPage, openSection, showPresent } from '../support/maker-page.ts';
import { BUNDLE_URL, serveBundle } from '../support/page-bundle.ts';
import { expectChanged, expectSame } from '../support/picture.ts';
import { printCalls, printSource, watchPrints } from '../support/print-calls.ts';
import { DESKTOP } from '../support/screens.ts';
import { sha256, SUPPLIED } from '../support/supplied-parts.ts';
import { runs, watchRuns } from '../support/worker-runs.ts';

const COVER_FILE = '3_Cash_cover_print_flat.stl';
const SHEET_FILE = 'Solution_sheet_sparse_seed70.png';
const NOTES_FILE = 'Print_notes.txt';

const coverPage = (page: Page) => {
  const u = makerPage(page);
  return { ...u, cover: u.extra('Cash cover') };
};

test.use({ viewport: DESKTOP });

test('the Maker adds the cash cover and takes it away again, by mouse or keyboard, and the notes and the download follow, without making the maze again', async ({ page }) => {
  await watchRuns(page);
  await page.goto('/');
  const u = coverPage(page);
  await makeMaze(page, 70);
  await openSection(page, 'Your gift box');
  await expect(u.cover, 'none until the Maker picks it').not.toBeChecked();
  await expect(u.extras).toContainText('Green. Holds one folded banknote in the drawer');
  const file = await download(page, u.extras.getByRole('link', { name: 'Cash cover', exact: true }));
  expect(file.name).toBe(COVER_FILE);
  expect(sha256(file.bytes)).toBe(SUPPLIED[COVER_FILE]);
  await expect(u.cover, 'saving the file alone picks nothing').not.toBeChecked();

  const expectLastStep = async (says: string) => {
    await openSection(page, 'Print notes');
    await expect(u.assemblyOrder.getByRole('listitem').last()).toContainText(says);
    await openSection(page, 'Your gift box');
  };
  await expectLastStep("Slide the card's front end");
  await expect(u.parts('Extras')).toHaveCount(0);
  const without = await downloadBox(page);
  expect(without.names).not.toContain(COVER_FILE);

  await u.cover.check();
  await expectLastStep('Fold the banknote in thirds');
  await expect(u.parts('Extras').getByRole('link')).toHaveText(['Cash cover']);
  const box = await downloadBox(page);
  expect([...box.names].sort()).toEqual([...without.names, COVER_FILE].sort());
  expect(sha256(box.entries[COVER_FILE])).toBe(SUPPLIED[COVER_FILE]);
  const changed = without.names.filter((name) => !without.entries[name].equals(box.entries[name]));
  expect(changed.sort(), 'the drawer and every other file stay the same').toEqual([NOTES_FILE, SHEET_FILE]);
  expect(box.entries[NOTES_FILE].toString()).toContain('Fold the banknote in thirds');

  await u.cover.focus();
  await page.keyboard.press('Space');
  await expect(u.cover).not.toBeChecked();
  await expectLastStep("Slide the card's front end");
  await expect(u.parts('Extras')).toHaveCount(0);
  const again = await downloadBox(page);
  expect(again.names).toEqual(without.names);
  for (const name of [NOTES_FILE, SHEET_FILE]) expect(again.entries[name].equals(without.entries[name]), name).toBe(true);
  await u.cover.focus(); // the download took it
  await page.keyboard.press('Space');
  await expect(u.cover).toBeChecked();
  expect(await runs(page), 'mazes made').toHaveLength(1);
});

test('the sheet to save and print follows the cash cover, and nothing prints until the Maker asks', async ({ page }) => {
  await watchRuns(page);
  await watchPrints(page);
  // The page may not fetch a sheet from memory by its address, so keep each picture under the address it gets.
  await page.addInitScript(() => {
    window.__pictures = {};
    const real = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (of) => {
      const url = real(of);
      if (of instanceof Blob && of.type === 'image/png') window.__pictures[url] = of;
      return url;
    };
  });
  await serveBundle(page, `export { sheetPng } from './src/infrastructure/solution-guide/paint.ts';`);
  await page.goto('/');
  const u = coverPage(page);
  await makeMaze(page, 70);
  const label = { text: labelText(70), dots: true };
  /** The sheet as it should be, painted in the page with the site's own painter. */
  const expected = async (gift: 'card' | 'cash') => Buffer.from(await page.evaluate(async ([url, layout]) => {
    const png: Uint8Array = await (await import(url)).sheetPng(layout);
    return [...png];
  }, [BUNDLE_URL, sheetLayout(layOutMaze(70), label, SHEET_LICENCE, gift)] as const));
  const printedSheet = async () => Buffer.from(await page.evaluate(async () => {
    const { src } = document.querySelector<HTMLImageElement>('[data-testid="print-sheet"]')!; // always on the page
    return [...new Uint8Array(await window.__pictures[src].arrayBuffer())];
  }));
  const printOver = () => page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  const [card, cash] = [await expected('card'), await expected('cash')];
  expect(card.equals(cash), 'the two sheets differ').toBe(false);

  await openSection(page, 'Your gift box');
  await u.print.click();
  await expect.poll(async () => (await printCalls(page)).length).toBe(1);
  expect(await printSource(page), 'the sheet for a card is on paper').not.toBeNull();
  await printOver();

  await u.cover.check();
  const saved = await download(page, u.sheet);
  expect(saved.name).toBe(SHEET_FILE);
  expect(saved.bytes.equals(cash), 'the saved sheet is for cash').toBe(true);
  await u.cover.uncheck();
  expect((await download(page, u.sheet)).bytes.equals(card), 'and for a card again').toBe(true);
  // A sheet prints as soon as it has loaded, so one that came back by itself would print again.
  expect(await printSource(page), 'no sheet is loaded until the Maker prints').toBeNull();
  expect(await printCalls(page), 'only what the Maker asked for').toHaveLength(1);

  await u.cover.check();
  await u.print.click();
  await expect.poll(async () => (await printCalls(page)).length).toBe(2);
  expect((await printedSheet()).equals(cash), 'the printed sheet is for cash').toBe(true);
  await u.cover.uncheck();
  await expect(page.locator('html'), 'a print of the page now shows the page').not.toHaveAttribute('data-print-sheet');
  expect(await runs(page), 'mazes made').toHaveLength(1);
});

test("a cash cover that won't load stops the download, and a Maker who takes it away is not told about it any more", async ({ page }) => {
  await page.goto('/');
  const u = coverPage(page);
  await makeMaze(page, 70);
  await openSection(page, 'Your gift box');
  await page.route(`**/${COVER_FILE}`, (route) => route.abort());
  await u.cover.check();
  let saved = 0;
  page.on('download', () => saved++);
  await u.everything.click();
  const failure = page.getByText("Some of the box or bow files didn't load, so nothing was downloaded.");
  await expect(failure).toBeVisible();
  expect(saved, 'files saved').toBe(0);
  await u.cover.uncheck();
  await expect(failure).toHaveCount(0);
  expect((await downloadBox(page)).names).not.toContain(COVER_FILE);
});

test('the 3D view shows the cash cover in the drawer once it is pulled out, and names it', async ({ page }) => {
  await page.goto('/');
  const u = coverPage(page);
  const present = '3D view of your present for seed 70: rosette bow, hidden floor base';
  await makeMaze(page, 70);
  await showPresent(page);
  await expect(u.presentPicture).toHaveAccessibleName(present);
  const closed = await u.presentPicture.screenshot();
  await u.presentSlider.focus();
  await page.keyboard.press('PageUp');
  await expect(u.presentSlider).toHaveAttribute('aria-valuetext', 'Drawer');
  const out = await expectChanged(u.presentPicture, closed, 'the drawer is out');
  // The cover is the drawer's own colour, so move the drawer to the middle and look closer.
  await drag(page, await middleOf(u.presentPicture), 'right', { x: -120, y: -140 });
  for (let i = 0; i < 3; i++) await u.turnPresent('Zoom in on present').click();
  const drawer = await expectChanged(u.presentPicture, out, 'a closer look at it');

  await u.cover.check();
  await expect(u.presentPicture).toHaveAccessibleName(`${present}, cash cover`);
  await expectChanged(u.presentPicture, drawer, 'the cover is in the drawer');
  await u.resetPresentView.click();
  await expect(u.presentSlider).toHaveAttribute('aria-valuetext', 'Put together');
  await expectSame(u.presentPicture, closed, 'and hidden once the box is closed');
  await u.cover.uncheck();
  await expect(u.presentPicture).toHaveAccessibleName(present);
});
