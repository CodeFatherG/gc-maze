// A print project is only on the list while a printer is picked, so clearing the printer drops one being made: its result would have
// nowhere to show.
import { test, expect } from '@playwright/test';
import { download, holdAPart, savedFiles } from '../support/downloads.ts';
import { makeMaze, pickPrinter } from '../support/maker-page.ts';

test('clearing the printer drops the project being made for it', async ({ page }) => {
  await page.goto('/');
  const u = await makeMaze(page, 70);
  const saved = savedFiles(page);
  await pickPrinter(page, 'Bambu Lab A1 mini');
  const ribbon = await holdAPart(page);
  await u.project.click();
  const making = u.contents.getByText('Getting your files together…');
  await expect(making).toBeVisible();
  await expect.poll(ribbon.asked).toBe(1);

  await u.clearPrinter.click();
  await pickPrinter(page, 'Prusa MK4S');
  await expect(making, 'nothing is being made for this printer').toHaveCount(0);
  await ribbon.letGo();
  await download(page, u.everything);
  expect(saved).toEqual(['Gift_Card_Slide_and_Seek_sparse_seed70.zip']);
});
