// MUI's radio group inside the bow fieldset must carry the
// fieldset's name, so assistive technology never announces an unnamed group.
import { test, expect } from '@playwright/test';
import { makeMaze, openSection } from '../support/maker-page.ts';

test('the bow radio group is named "Choose a bow"', async ({ page }) => {
  await page.goto('/');
  await makeMaze(page, 70);
  await openSection(page, 'Bow');
  const group = page.getByRole('radiogroup', { name: 'Choose a bow' });
  await expect(group).toHaveCount(1);
  await expect(group.getByRole('radio')).toHaveCount(10);
});
