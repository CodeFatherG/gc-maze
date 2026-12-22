// Changing the label style gives the maze shown a new link while Copy link stays on screen, so the button must keep the
// Maker's place and must not go on saying that an earlier link was copied.
import { test, expect, type Page } from '@playwright/test';

const ui = (page: Page) => ({
  style: (name: 'Binary dots' | 'Hex') => page.getByRole('button', { name, exact: true }),
  generate: page.getByRole('button', { name: 'Generate maze' }),
  label: page.getByTestId('seed-label'),
  copy: page.getByRole('button', { name: 'Copy link', exact: true }),
  copied: page.getByText('Link copied.', { exact: true }),
});

async function makeSeed70(page: Page) {
  await page.goto('/');
  await page.getByLabel('Seed', { exact: true }).fill('70');
  const u = ui(page);
  await u.generate.click();
  await expect(u.label).toHaveText('0000 0000 0100 0110');
  return u;
}

test('a keyboard user on Copy link keeps their place when the new link arrives', async ({ page }) => {
  const u = await makeSeed70(page);
  // Pressed and moved in one go, so the button has focus before the run ends.
  await u.copy.evaluate((copy, hex) => {
    (hex as HTMLButtonElement).click();
    (copy as HTMLButtonElement).focus();
  }, await u.style('Hex').elementHandle());
  await expect(u.label).toHaveText('0046h');
  await expect(u.copy).toBeFocused();
});

test('going back to an earlier style does not say its link was just copied', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const u = await makeSeed70(page);
  await u.copy.click();
  await expect(u.copied).toBeVisible();
  await u.style('Hex').click();
  await expect(u.label).toHaveText('0046h');
  await expect(u.copied).toBeHidden();
  await u.style('Binary dots').click();
  await expect(u.label).toHaveText('0000 0000 0100 0110');
  await expect(u.copied).toBeHidden();
});
