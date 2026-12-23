// A browser can stop giving a page 3D pictures partway through a visit. The Maker is told, and keeps their place.
import { test, expect } from '@playwright/test';

test('when the next drawer cannot be shown in 3D, the page says so and leaves the focus alone', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Seed', { exact: true }).fill('70');
  await page.getByRole('button', { name: 'Generate maze' }).click();
  const open = page.getByRole('button', { name: 'View drawer in 3D' });
  await open.click();
  const picture = page.getByRole('img', { name: /^3D view of the drawer/ });
  await expect(picture).toBeVisible();

  await page.evaluate(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  const hex = page.getByRole('button', { name: 'Hex', exact: true });
  await hex.focus();
  await page.keyboard.press('Enter');

  await expect(page.getByText("Your browser can't show the drawer in 3D.")).toBeVisible();
  await expect(picture).toHaveCount(0);
  await expect(open).toBeEnabled();
  await expect(hex).toBeFocused();
});
