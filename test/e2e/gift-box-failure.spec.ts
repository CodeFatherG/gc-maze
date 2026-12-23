// When the Maker changes base or bow around a gift box that couldn't be downloaded: a failure is always told, and once
// another one is picked it stays gone.
import { test, expect, type Page, type Route } from '@playwright/test';

const ui = (page: Page) => ({
  everything: page.getByRole('button', { name: 'Download everything (.zip)' }),
  failure: page.getByText(/^Some of the box or bow files didn't load/),
  bow: (name: RegExp) => page.getByRole('group', { name: 'Choose a bow' }).getByRole('radio', { name }),
  base: (name: RegExp) => page.getByRole('group', { name: 'Choose a base' }).getByRole('radio', { name }),
});

async function openWithMaze(page: Page) {
  await page.goto('/');
  await page.getByLabel('Seed', { exact: true }).fill('70');
  await page.getByRole('button', { name: 'Generate maze' }).click();
  const u = ui(page);
  await expect(u.everything).toBeEnabled();
  return u;
}

test('a file that fails after another bow is picked is still reported', async ({ page }) => {
  const u = await openWithMaze(page);
  const held: Route[] = [];
  await page.route('**/2_Box_base.stl', (route) => void held.push(route));
  await u.everything.click();
  await expect.poll(() => held.length).toBe(1);
  await u.bow(/^B classic/).check();
  await held[0].abort();
  await expect(u.failure).toBeVisible();
});

test('a failure cleared by picking another bow does not come back with the first bow', async ({ page }) => {
  const u = await openWithMaze(page);
  await page.route('**/7_Bow_A_rosette.stl', (route) => route.abort());
  await u.everything.click();
  await expect(u.failure).toBeVisible();
  await u.bow(/^B classic/).check();
  await expect(u.failure).toHaveCount(0);
  await u.bow(/^A rosette/).check();
  await expect(u.bow(/^A rosette/)).toBeChecked();
  await expect(u.failure).toHaveCount(0);
});

test("a base that won't load stops the download, and picking another base clears the message for good", async ({ page }) => {
  const u = await openWithMaze(page);
  const saved: string[] = [];
  page.on('download', (download) => saved.push(download.suggestedFilename()));
  await page.route('**/2_Box_base_cutout_open.stl', (route) => route.abort());
  await u.base(/^Open floor/).check();
  await u.everything.click();
  await expect(u.failure).toBeVisible();
  await u.base(/^Small window/).check();
  await expect(u.failure).toHaveCount(0);
  await u.base(/^Open floor/).check();
  await expect(u.base(/^Open floor/)).toBeChecked();
  await expect(u.failure).toHaveCount(0);

  await u.base(/^Small window/).check();
  await Promise.all([page.waitForEvent('download'), u.everything.click()]);
  expect(saved, 'only the download whose files all loaded').toEqual(['Gift_Card_Slide_and_Seek_seed70.zip']);
});
