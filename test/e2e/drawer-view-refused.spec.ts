// A browser can stop giving a page 3D pictures partway through a visit. The Maker is told, and keeps their place.
import { test, expect } from '@playwright/test';
import { makeMaze } from '../support/maker-page.ts';

test('when the next drawer cannot be shown in 3D, the page says so and leaves the focus alone', async ({ page }) => {
  await page.goto('/');
  const u = await makeMaze(page, 70);
  await expect(u.drawerPicture).toBeVisible();

  await page.evaluate(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  const hex = u.style('Hex');
  await hex.focus();
  await page.keyboard.press('Enter');

  await expect(page.getByText("Your browser can't show the drawer in 3D.")).toBeVisible();
  await expect(u.drawerPicture).toHaveCount(0);
  await expect(hex).toBeFocused();
});
