// The Maker picks how much of the maze shows through the base, so the same maze can be easier for a child or a
// first-time solver.
import { test, expect, type Page } from '@playwright/test';

const BASES = [
  { name: 'Hidden floor', shows: 'Shows none of the maze.' },
  { name: 'Small window', shows: 'Shows the pin and about a quarter of the maze.' },
  { name: 'Open floor', shows: 'Shows the whole maze.' },
];

const picker = (page: Page) => page.getByRole('group', { name: 'Choose a base' });
const baseRadio = (page: Page, name: string) => picker(page).getByRole('radio', { name: new RegExp(`^${name}`) });

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('three bases, each with its picture and how much of the maze it shows; the hidden floor is chosen', async ({ page }) => {
  const radios = picker(page).getByRole('radio');
  await expect(radios).toHaveCount(3);
  const pictures = new Set<string | null>();
  for (const [i, { name, shows }] of BASES.entries()) {
    await expect(radios.nth(i)).toHaveAccessibleName(`${name} ${shows}`);
    const card = picker(page).locator('label', { has: page.getByRole('radio', { name: new RegExp(`^${name}`) }) });
    const img = card.locator('img');
    await expect(img).toHaveCount(1);
    await img.scrollIntoViewIfNeeded();
    await expect
      .poll(() => img.evaluate((el: HTMLImageElement) => (el.complete ? el.naturalWidth : 0)), { message: `picture of ${name}` })
      .toBeGreaterThan(0);
    pictures.add(await img.getAttribute('src'));
  }
  expect(pictures.size, 'each base has its own picture').toBe(3);
  await expect(baseRadio(page, 'Hidden floor')).toBeChecked();
  await expect(page.getByRole('region', { name: 'Base', exact: true })).toContainText('Seen from underneath, with a sample maze.');
});

test('the base picker works from the keyboard', async ({ page }) => {
  await baseRadio(page, 'Hidden floor').focus();
  await page.keyboard.press('ArrowRight');
  await expect(baseRadio(page, 'Small window')).toBeChecked();
  await expect(baseRadio(page, 'Small window')).toBeFocused();
});

test('a new choice of base is announced politely, with how much of the maze it shows', async ({ page }) => {
  const announcement = page.getByRole('region', { name: 'Base', exact: true }).locator('[aria-live="polite"]');
  await expect(announcement, 'nothing to announce until the Maker picks').toHaveText('');
  for (const { name, shows } of [...BASES].reverse()) {
    await baseRadio(page, name).check();
    await expect(announcement).toHaveText(`${name} chosen. ${shows}`);
  }
});

test('the bases have one named radio group', async ({ page }) => {
  await expect(page.getByRole('radiogroup', { name: 'Choose a base' }).getByRole('radio')).toHaveCount(3);
});
