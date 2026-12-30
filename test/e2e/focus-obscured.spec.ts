// WCAG 2.2 SC 2.4.11 Focus Not Obscured (Minimum): on a phone,
// the fixed Generate bar must never hide the control keyboard focus has just moved to.
import { test, expect } from '@playwright/test';
import { chooseOwnColours, makeMaze, makerPage } from '../support/maker-page.ts';
import { PHONE } from '../support/screens.ts';

test('tabbing down a phone page never hides the focused control under the Generate bar', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto('/');
  const { printer } = await makeMaze(page, 70); // more controls show once there is a drawer
  for (const name of ['Colours', 'Base', 'Fixed parts', 'Extras', 'Bow', 'Gift tag', 'Print notes']) {
    await makerPage(page).sectionToggle(name).click();
  }
  await chooseOwnColours(page);
  await page.evaluate(() => window.scrollTo(0, 0));

  const hidden = [];
  let reached = 0;
  let reachedPrinter = false;
  for (let i = 0; i < 120; i++) {
    await page.keyboard.press('Tab');
    reachedPrinter ||= await printer.evaluate((el) => el === document.activeElement);
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const bar = document.querySelector('.generate-bar')!; // the phone bar is always on the page
      if (bar.contains(el)) return { skip: true };
      const target = (el.matches('input[type="radio"]') ? el.closest('label') : el)!; // every radio has a label
      const r = target.getBoundingClientRect();
      const points = [[r.left + 4, r.top + 4], [r.right - 4, r.top + 4], [r.left + 4, r.bottom - 4], [r.right - 4, r.bottom - 4]];
      const covered = points.filter(([x, y]) => bar.contains(document.elementFromPoint(x, y))).length;
      return { name: `${el.tagName.toLowerCase()} "${(el.textContent || (el as HTMLInputElement).value || '').trim().slice(0, 30)}"`, covered };
    });
    if (!info || info.skip) continue;
    reached++;
    // Minimum level: the focused control may be partly covered, never entirely.
    if (info.covered === 4) hidden.push(info.name);
  }
  expect(reached).toBeGreaterThan(10);
  expect(reachedPrinter, 'step 4 was reached').toBe(true);
  expect(hidden).toEqual([]);
});
