// Generate maze moves the page only when that helps: never on a desktop or tablet.
import { test, expect } from '@playwright/test';
import { makerPage } from '../support/maker-page.ts';
import { DESKTOP } from '../support/screens.ts';

// On a tablet the steps stack as on a phone, but Generate sits in step 1, right above step 2.
const WIDER = { desktop: DESKTOP, tablet: { width: 800, height: 1000 } };

for (const [where, viewport] of Object.entries(WIDER)) {
  test(`on a ${where}, Generate maze doesn't move the page`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    const u = makerPage(page);
    const scrollY = () => page.evaluate(() => window.scrollY);

    for (const [seed, outcome] of [['70', u.seedUsed], ['abc', u.alert]] as const) {
      await u.seed.fill(seed);
      await u.generate.scrollIntoViewIfNeeded();
      const before = await scrollY();
      expect(before, 'scrolled down to the button').toBeGreaterThan(0);
      await u.generate.click();
      await expect(outcome).toHaveText(/\S/);
      await expect(u.generate).toBeEnabled();
      expect(await scrollY(), `after seed ${seed}`).toBe(before);
    }
  });
}
