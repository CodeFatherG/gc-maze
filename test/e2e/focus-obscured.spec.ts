// WCAG 2.2 SC 2.4.11 Focus Not Obscured (Minimum): on a phone,
// the fixed Generate bar must never hide the control keyboard focus has just moved to.
import { test, expect } from '@playwright/test';
import { makeMaze, makerPage, openSection } from '../support/maker-page.ts';
import { PHONE } from '../support/screens.ts';

test('tabbing down a phone page never hides the focused control under the Generate bar', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto('/');
  await makeMaze(page, 70);
  await openSection(page, 'Your maze'); // the bar shows only here
  const last = page.getByRole('contentinfo').getByRole('link');
  await expect(makerPage(page).generate).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => window.scrollTo(0, 0));

  const hidden = [];
  let reached = 0;
  let reachedLast = false;
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    reachedLast ||= await last.evaluate((el) => el === document.activeElement);
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const bar = document.querySelector('.generate-bar')!; // on the page while Your maze is open
      if (bar.contains(el)) return { skip: true };
      const r = el.getBoundingClientRect();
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
  expect(reachedLast, 'the end of the page was reached').toBe(true);
  expect(hidden).toEqual([]);
});
