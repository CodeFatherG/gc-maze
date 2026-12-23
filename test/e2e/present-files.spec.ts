// Makers step through the bows to compare them, sometimes on a slow connection. A file on its way, or already here, is never
// asked for again by the 3D view of the present.
import { test, expect, type Route } from '@playwright/test';
import { makeMaze, showPresent } from '../support/maker-page.ts';
import { askedFor } from '../support/requests.ts';
import { DESKTOP } from '../support/screens.ts';

test('the present asks for each bow and box file only once a visit', async ({ page, context }) => {
  await page.setViewportSize(DESKTOP);
  const files = askedFor(context, '.stl');
  await page.goto('/');
  const u = await makeMaze(page, 70);
  await showPresent(page);

  const held: Route[] = [];
  await page.route('**/6_Bow_pompom.stl', (route) => void held.push(route));
  await u.bow(/^Pom-pom/).check();
  await expect.poll(() => held.length).toBe(1);
  await u.bow(/^Star/).check();
  await expect(u.presentPicture).toHaveAccessibleName(/star bow/);
  await u.bow(/^Pom-pom/).check(); // still on its way
  await u.bow(/^Rosette/).check();
  await expect(u.presentPicture).toHaveAccessibleName(/rosette bow/);
  await u.bow(/^Pom-pom/).check();
  await held[0].continue();
  await expect(u.presentPicture).toHaveAccessibleName(/pom-pom bow/);

  expect([...files].sort(), 'every file once').toEqual([...new Set(files)].sort());
});

test('a browser without 3D downloads no box or bow files for the present', async ({ page, context }) => {
  await page.setViewportSize(DESKTOP);
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  const files = askedFor(context, '.stl');
  await page.goto('/');
  const u = await makeMaze(page, 70);
  await u.everything.scrollIntoViewIfNeeded();
  await expect(page.getByText("Your browser can't show your present in 3D.")).toBeVisible();
  expect(files).toEqual([]);
});
