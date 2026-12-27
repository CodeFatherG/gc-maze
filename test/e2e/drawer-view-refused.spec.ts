// A browser can stop giving a page 3D pictures partway through a visit. The Maker is told, and keeps their place.
import { test, expect } from '@playwright/test';
import { makeMaze, openDrawerView, waitForRun } from '../support/maker-page.ts';
import { PHONE } from '../support/screens.ts';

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
  await waitForRun(page);

  await expect(page.getByText("Your browser can't show the drawer in 3D.")).toBeVisible();
  await expect(u.drawerPicture).toHaveCount(0);
  await expect(hex).toBeFocused();
});

test('on a phone, a view left open shows the next drawer after one that could not be shown', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto('/');
  const u = await makeMaze(page, 70);
  await openDrawerView(page);

  const refused = page.getByText("Your browser can't show the drawer in 3D.");
  const giveBack = await page.evaluateHandle(() => {
    const { getContext } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.getContext = () => null;
    return () => {
      HTMLCanvasElement.prototype.getContext = getContext;
    };
  });
  await makeMaze(page, 11893);
  await expect(refused).toBeVisible();

  await giveBack.evaluate((restore) => restore());
  await makeMaze(page, 72);
  await expect(u.drawerPicture).toHaveAccessibleName('3D view of the drawer for seed 72');
  await expect(refused).toHaveCount(0);
});
