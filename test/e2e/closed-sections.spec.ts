// Closed, the steps and sections look alike: one taller than the rest would look open, or broken.
import { test, expect } from '@playwright/test';
import { makeMaze, makerPage, openSection, STEP_NAMES, STEPS } from '../support/maker-page.ts';
import { DESKTOP, PHONE } from '../support/screens.ts';

for (const [where, viewport] of Object.entries({ desktop: DESKTOP, phone: PHONE })) {
  test(`closed sections are all as low as each other (${where})`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await makeMaze(page, 70);
    const u = makerPage(page);
    const heights: number[] = [];
    for (const step of STEP_NAMES) {
      await openSection(page, STEPS[step][0]);
      await u.sectionToggle(STEPS[step][0]).click(); // now all of them are closed
      for (const name of STEPS[step]) heights.push((await u.section(name).boundingBox())!.height); // its heading always shows
    }
    expect(heights).toHaveLength(8);
    expect(Math.max(...heights) - Math.min(...heights), `heights ${heights}`).toBeLessThan(1);
  });
}
