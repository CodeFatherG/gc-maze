// While Your gift box is closed, its heading says which printer and which maze the download is for.
import { test, expect } from '@playwright/test';
import { makeMaze, makerPage, openSection, pickPrinter } from '../support/maker-page.ts';

test('the printer picked and the maze show in the closed heading of Your gift box', async ({ page }) => {
  await page.goto('/');
  const u = makerPage(page);
  const heading = page.getByRole('button', { name: 'Your gift box', exact: true });
  await makeMaze(page, 70);
  await openSection(page, 'Print notes');
  await expect(heading, 'no printer picked').toHaveAccessibleDescription('Sparse, Between Easy and Normal, seed 70');

  await pickPrinter(page, 'Bambu Lab A1 mini');
  await expect(heading, 'open').toHaveAccessibleDescription('');
  await openSection(page, 'Print notes');
  await expect(heading).toHaveAccessibleDescription('Bambu Lab A1 mini · Sparse, Between Easy and Normal, seed 70');

  await openSection(page, 'Your maze');
  await u.kind('Dense').click();
  await makeMaze(page, 71);
  await openSection(page, 'Print notes');
  await expect(heading, 'the new maze').toHaveAccessibleDescription(/^Bambu Lab A1 mini · Dense, .+, seed 71$/);
});
