// The 3D code is loaded once a visit. From then on a new drawer shows straight away, without the page saying it is loading.
import { test, expect } from '@playwright/test';

test('only the first drawer of a visit waits for the 3D view to load', async ({ page }) => {
  await page.addInitScript(() => {
    window.__timesLoading = 0;
    new MutationObserver(() => {
      if (document.body?.textContent.includes('Loading the 3D view…')) window.__timesLoading++;
    }).observe(document, { childList: true, characterData: true, subtree: true });
  });
  const timesLoading = () => page.evaluate(() => window.__timesLoading);
  const make = async (seed: string) => {
    await page.getByLabel('Seed', { exact: true }).fill(seed);
    await page.getByRole('button', { name: 'Generate maze' }).click();
    await expect(page.getByRole('img', { name: `3D view of the drawer for seed ${seed}` })).toBeVisible();
    await expect(page.getByText('Loading the 3D view…')).toHaveCount(0);
  };
  await page.goto('/');
  await make('70');
  const first = await timesLoading();
  expect(first, 'the first drawer waits, and the page says so').toBeGreaterThan(0);
  await make('11893');
  await make('72');
  expect(await timesLoading(), 'the next ones do not').toBe(first);
});
