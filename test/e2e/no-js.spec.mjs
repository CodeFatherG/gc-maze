// Issue #17: a visitor with JavaScript off is told the site needs it.
import { test, expect } from '@playwright/test';

test.use({ javaScriptEnabled: false });

test('with JavaScript off the page says it needs JavaScript', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText(/needs JavaScript/i)).toBeVisible();
});
