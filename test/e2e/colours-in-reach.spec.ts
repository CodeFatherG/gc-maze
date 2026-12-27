// What the colour choices say to a screen reader, and that a phone's Generate bar never covers the birthday popup.
import { test, expect } from '@playwright/test';
import { makerPage } from '../support/maker-page.ts';
import { PHONE } from '../support/screens.ts';

test('a birthday popup opened low on a phone stays clear of the Generate bar', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto('/');
  const u = makerPage(page);
  await u.sectionToggle('Colours').click();
  const card = u.occasions.locator('label', { has: page.getByRole('radio', { name: 'Birthday' }) });
  const bar = (await page.locator('.generate-bar').boundingBox())!;
  await card.evaluate((el, top) => window.scrollBy(0, el.getBoundingClientRect().bottom - top + 8), bar.y);
  await card.click();
  const popup = (await u.askFavourite.boundingBox())!;
  expect(popup.y, 'on the screen').toBeGreaterThanOrEqual(0);
  expect(popup.y + popup.height, 'above the bar').toBeLessThanOrEqual(bar.y);
});

test('a birthday says that it asks for a favourite colour', async ({ page }) => {
  await page.goto('/');
  const u = makerPage(page);
  await u.occasion('Birthday').check();
  await expect(u.colours.locator('[aria-live="polite"]')).toHaveText('Birthday chosen. Box: blue. Ribbon and bow: gold. Next, their favourite colour.');
});

test('a bow picked earlier is not left announced in a colour it no longer has', async ({ page }) => {
  await page.goto('/');
  const u = makerPage(page);
  const announced = page.getByRole('region', { name: 'Bow', exact: true }).locator('[aria-live="polite"]').filter({ hasText: 'chosen' });
  await u.bow(/^Classic/).check();
  await expect(announced).toHaveText('Classic chosen. Colour: red.');
  await u.occasion('Wedding').check();
  await expect(announced).toHaveCount(0);
});
