// What the colour choices say to a screen reader, and that the birthday popup always opens on the screen.
import { test, expect } from '@playwright/test';
import { makeMaze, makerPage, openSection } from '../support/maker-page.ts';
import { PHONE } from '../support/screens.ts';

test('a birthday popup opened low on a phone is on the screen', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto('/');
  const u = makerPage(page);
  await makeMaze(page, 70);
  await openSection(page, 'Colour');
  await page.evaluate(() => window.scrollTo(0, 0));
  const card = u.occasions.locator('label', { has: page.getByRole('radio', { name: 'Birthday' }) });
  const at = (await card.boundingBox())!; // its section is open
  const height = Math.ceil(at.y + at.height) + 8; // a screen that ends just below the card
  await page.setViewportSize({ width: PHONE.width, height });
  await card.click();
  const popup = (await u.askFavourite.boundingBox())!;
  expect(popup.y, 'not above the screen').toBeGreaterThanOrEqual(0);
  expect(popup.y + popup.height, 'nor below it').toBeLessThanOrEqual(height);
});

test('a birthday says that it asks for a favourite colour', async ({ page }) => {
  await page.goto('/');
  const u = makerPage(page);
  await makeMaze(page, 70);
  await openSection(page, 'Colour');
  await u.occasion('Birthday').check();
  await expect(u.section('Colour').locator('[aria-live="polite"]')).toHaveText('Birthday chosen. Box: blue. Ribbon and bow: gold. Next, their favourite colour.');
});

test('a bow picked earlier is not left announced in a colour it no longer has', async ({ page }) => {
  await page.goto('/');
  const u = makerPage(page);
  const announced = page.getByRole('region', { name: 'Bow', exact: true }).locator('[aria-live="polite"]').filter({ hasText: 'chosen' });
  await makeMaze(page, 70);
  await openSection(page, 'Bow');
  await u.bow(/^Classic/).check();
  await expect(announced).toHaveText('Classic chosen. Colour: red.');
  await openSection(page, 'Colour');
  await u.occasion('Wedding').check();
  await expect(announced).toHaveCount(0);
});
