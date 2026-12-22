// Not frozen: PR #19 review follow-up. MUI's radio group inside the bow fieldset must carry the
// fieldset's name, so assistive technology never announces an unnamed group.
import { test, expect } from '@playwright/test';

test('the bow radio group is named "Choose a bow"', async ({ page }) => {
  await page.goto('/');
  const group = page.getByRole('radiogroup', { name: 'Choose a bow' });
  await expect(group).toHaveCount(1);
  await expect(group.getByRole('radio')).toHaveCount(10);
});
