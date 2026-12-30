// When the Maker changes base or bow around a gift box that couldn't be downloaded: a failure is always told, and once
// another one is picked it stays gone.
import { test, expect, type Page, type Route } from '@playwright/test';
import { download, savedFiles } from '../support/downloads.ts';
import { customise, makeMaze, makerPage, openSection, showPresent } from '../support/maker-page.ts';

/** The page, with the message for a gift box that couldn't be downloaded. */
const failurePage = (page: Page) => ({
  ...makerPage(page),
  failure: page.getByText(/^Some of the box or bow files didn't load/),
});

async function openWithMaze(page: Page) {
  await page.goto('/');
  await makeMaze(page, 70);
  const u = failurePage(page);
  await openSection(page, 'Your gift box');
  await expect(u.everything).toBeEnabled();
  return u;
}

test('a file that fails after another bow is picked is still reported', async ({ page }) => {
  const u = await openWithMaze(page);
  await showPresent(page); // it needs the same files, so only the download asks for them from here on
  const held: Route[] = [];
  await page.route('**/2_Box_base.stl', (route) => void held.push(route));
  await u.everything.click();
  await expect.poll(() => held.length).toBe(1);
  await openSection(page, 'Bow');
  await u.bow(/^Classic/).check();
  await held[0].abort();
  await openSection(page, 'Your gift box');
  await expect(u.failure).toBeVisible();
});

test('a failure cleared by picking another bow does not come back with the first bow', async ({ page }) => {
  const u = await openWithMaze(page);
  await page.route('**/6_Bow_rosette.stl', (route) => route.abort());
  await u.everything.click();
  await expect(u.failure).toBeVisible();
  await customise(page, 'Bow', u.bow(/^Classic/));
  await expect(u.failure).toHaveCount(0);
  await customise(page, 'Bow', u.bow(/^Rosette/));
  await expect(u.part('Rosette bow')).toBeVisible();
  await expect(u.failure).toHaveCount(0);
});

test("a base that won't load stops the download, and picking another base clears the message for good", async ({ page }) => {
  const u = await openWithMaze(page);
  const saved = savedFiles(page);
  await page.route('**/2_Box_base_cutout_open.stl', (route) => route.abort());
  await customise(page, 'Base', u.base(/^Open floor/));
  await u.everything.click();
  await expect(u.failure).toBeVisible();
  await customise(page, 'Base', u.base(/^Small window/));
  await expect(u.failure).toHaveCount(0);
  await customise(page, 'Base', u.base(/^Open floor/));
  await expect(u.part('Box base')).toHaveAttribute('href', /2_Box_base_cutout_open\.stl$/);
  await expect(u.failure).toHaveCount(0);

  await customise(page, 'Base', u.base(/^Small window/));
  await download(page, u.everything);
  expect(saved, 'only the download whose files all loaded').toEqual(['Gift_Card_Slide_and_Seek_sparse_seed70.zip']);
});
