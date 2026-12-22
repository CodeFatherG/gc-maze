// When the Maker changes bow around a gift box that couldn't be downloaded: a failure is always told, and once
// another bow is picked it stays gone.
import { test, expect, type Page, type Route } from '@playwright/test';

const ui = (page: Page) => ({
  everything: page.getByRole('button', { name: 'Download everything (.zip)' }),
  failure: page.getByText(/^Some of the box or bow files didn't load/),
  bow: (name: RegExp) => page.getByRole('group', { name: 'Choose a bow' }).getByRole('radio', { name }),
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
