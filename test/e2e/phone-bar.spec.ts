// A long but valid seed (leading zeros are allowed) must not push
// Generate maze out of the phone bar.
import { test, expect } from '@playwright/test';
import { makerPage } from '../support/maker-page.ts';
import { PHONE } from '../support/screens.ts';

test('a long seed keeps Generate maze fully on a phone screen', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto('/');
  const { seed, generate } = makerPage(page);
  await seed.fill(`${'0'.repeat(40)}65535`);
  await expect(generate).toBeInViewport({ ratio: 1 });
  const box = (await generate.boundingBox())!; // the button is in view (checked above)
  expect(box.x + box.width, 'button right edge').toBeLessThanOrEqual(PHONE.width);
  expect(box.width, 'button keeps its size').toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});
