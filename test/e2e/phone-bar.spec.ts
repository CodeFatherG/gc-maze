// Not frozen: PR #18 review follow-up. A long but valid seed (leading zeros are allowed) must not push
// Generate maze out of the phone bar.
import { test, expect } from '@playwright/test';

test('a long seed keeps Generate maze fully on a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByLabel('Seed', { exact: true }).fill(`${'0'.repeat(40)}65535`);
  const button = page.getByRole('button', { name: 'Generate maze' });
  await expect(button).toBeInViewport({ ratio: 1 });
  const box = (await button.boundingBox())!; // the button is in view (checked above)
  expect(box.x + box.width, 'button right edge').toBeLessThanOrEqual(390);
  expect(box.width, 'button keeps its size').toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});
