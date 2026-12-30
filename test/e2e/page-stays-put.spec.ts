// The page moves only when that helps: never when what the Maker needs to see is on the screen already.
import { test, expect } from '@playwright/test';
import { makeMaze, makerPage, openSection, waitForRun } from '../support/maker-page.ts';
import { DESKTOP, PHONE } from '../support/screens.ts';

const WIDER = { desktop: DESKTOP, tablet: { width: 800, height: 1000 } };

for (const [where, viewport] of Object.entries(WIDER)) {
  test(`on a ${where}, Generate maze doesn't move the page while there is room for its message`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    const u = makerPage(page);
    const scrollY = () => page.evaluate(() => window.scrollY);

    for (const [seed, message] of [['70', u.status], ['abc', u.alert]] as const) {
      await u.seed.fill(seed);
      await u.generate.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      const before = await scrollY();
      await u.generate.click();
      await waitForRun(page);
      await expect(message).toHaveText(/\S/);
      await expect(message).toBeInViewport({ ratio: 1 });
      expect(await scrollY(), `after seed ${seed}`).toBe(before);
    }
  });
}

for (const [where, viewport] of Object.entries({ desktop: DESKTOP, phone: PHONE })) {
  test(`a heading pressed below a long section stays where it is (${where})`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: 600 }); // so that there is a page to scroll, whichever is open
    await page.goto('/');
    await makeMaze(page, 70);
    const u = makerPage(page);
    await openSection(page, 'Base');
    const bow = u.sectionToggle('Bow');
    await bow.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 150));
    const before = (await bow.boundingBox())!; // on screen now
    await page.mouse.click(before.x + 20, before.y + before.height / 2); // the test itself must not scroll the page
    await expect(bow).toHaveAttribute('aria-expanded', 'true');
    await expect(u.sectionToggle('Base')).toHaveAttribute('aria-expanded', 'false');
    const after = (await bow.boundingBox())!; // still on the page
    expect(Math.abs(after.y - before.y), 'under the pointer still').toBeLessThan(1);
    await expect(bow).toBeFocused();

    // From a long step to the next one. The page may now be too short to keep it in place, but never loses it.
    const download = u.stepToggle('3 Download');
    await download.scrollIntoViewIfNeeded();
    const at = (await download.boundingBox())!; // on screen now
    await page.mouse.click(at.x + 20, at.y + at.height / 2);
    await expect(download).toHaveAttribute('aria-expanded', 'true');
    await expect(download).toBeInViewport({ ratio: 1 });
    await expect(download).toBeFocused();
  });
}
