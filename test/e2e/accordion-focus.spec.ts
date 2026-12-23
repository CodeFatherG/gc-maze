// Crossing the phone breakpoint (rotating, zooming) must not leave
// keyboard focus on something that was just hidden or removed.
import { test, expect } from '@playwright/test';
import { makerPage } from '../support/maker-page.ts';
import { DESKTOP, PHONE } from '../support/screens.ts';

test('focus inside a section moves to its toggle when the section folds', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto('/');
  const boxTop = makerPage(page).part('Box top');
  await boxTop.focus();
  await page.setViewportSize(PHONE);
  const toggle = makerPage(page).sectionToggle('Fixed parts');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toBeFocused();
});

test('a focused toggle hands focus to its heading when sections unfold', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto('/');
  await makerPage(page).sectionToggle('Bow').focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await page.setViewportSize(DESKTOP);
  const heading = page.getByRole('heading', { level: 3, name: 'Bow', exact: true });
  await expect(heading).toBeFocused();
  const ring = await heading.evaluate((el) => {
    const s = getComputedStyle(el);
    return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) };
  });
  expect(ring.style).not.toBe('none');
  expect(ring.width).toBeGreaterThanOrEqual(2);
});
