// The Maker picks how much of the maze shows through the base, so the same maze can be easier for a child or a
// first-time solver.
import { test, expect, type Page } from '@playwright/test';
import { makeMaze, makerPage, openSection } from '../support/maker-page.ts';
import { picturePixels, type Pixels } from '../support/pixels.ts';

const BASES = [
  { name: 'Hidden floor', shows: 'Shows none of the maze.' },
  { name: 'Small window', shows: 'Shows the pin and about a quarter of the maze.' },
  { name: 'Open floor', shows: 'Shows the whole maze.' },
];

const baseRadio = (page: Page, name: string) => makerPage(page).base(new RegExp(`^${name}`));

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await makeMaze(page, 70);
  await openSection(page, 'Base');
});

/** The share (0 to 1) of a 25 x 25 pixel corner, with its top left at x, y, that is clearly darker than the plain floor. */
function darkShare(picture: Pixels, x: number, y: number): number {
  const floor = picture.at(50, 100)[1]; // plain green on every base, clear of the window
  let dark = 0;
  for (let dy = 0; dy < 25; dy++) {
    for (let dx = 0; dx < 25; dx++) if (picture.at(x + dx, y + dy)[1] < floor - 20) dark++;
  }
  return dark / (25 * 25);
}

test("three bases, each with its picture, the maker's logo in its corner and how much of the maze it shows; the hidden floor is chosen", async ({ page }) => {
  const radios = makerPage(page).bases.getByRole('radio');
  await expect(radios).toHaveCount(3);
  const pictures = new Set<string | null>();
  for (const [i, { name, shows }] of BASES.entries()) {
    await expect(radios.nth(i)).toHaveAccessibleName(`${name} ${shows}`);
    const card = makerPage(page).bases.locator('label', { has: page.getByRole('radio', { name: new RegExp(`^${name}`) }) });
    const img = card.locator('img');
    await expect(img).toHaveCount(1);
    await img.scrollIntoViewIfNeeded();
    await expect
      .poll(() => img.evaluate((el: HTMLImageElement) => (el.complete ? el.naturalWidth : 0)), { message: `picture of ${name}` })
      .toBeGreaterThan(0);
    pictures.add(await img.getAttribute('src'));
    // The logo is engraved in one back corner of the floor. The other back corner is plain, so a dark floor doesn't count.
    const picture = await picturePixels(img);
    expect(darkShare(picture, 47, 146), `the logo shows on ${name}`).toBeGreaterThan(0.15);
    expect(darkShare(picture, 169, 146), `the other corner of ${name} is plain`).toBe(0);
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
