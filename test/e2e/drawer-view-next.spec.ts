// The 3D code is loaded once a visit. From then on a new drawer shows straight away, without the page saying it is loading.
import { test, expect } from '@playwright/test';
import { makeMaze } from '../support/maker-page.ts';

test('only the first drawer of a visit waits for the 3D view to load', async ({ page }) => {
  await page.addInitScript(() => {
    window.__timesLoading = 0;
    new MutationObserver(() => {
      if (document.body?.textContent.includes('Loading the 3D view…')) window.__timesLoading++;
    }).observe(document, { childList: true, characterData: true, subtree: true });
  });
  const timesLoading = () => page.evaluate(() => window.__timesLoading);
  const show = async (seed: number) => {
    const u = await makeMaze(page, seed);
    await expect(u.drawerPicture).toHaveAccessibleName(`3D view of the drawer for seed ${seed}`);
    await expect(u.drawerPicture).toBeVisible();
    await expect(page.getByText('Loading the 3D view…')).toHaveCount(0);
  };
  await page.goto('/');
  await show(70);
  const first = await timesLoading();
  expect(first, 'the first drawer waits, and the page says so').toBeGreaterThan(0);
  await show(11893);
  await show(72);
  expect(await timesLoading(), 'the next ones do not').toBe(first);
});
