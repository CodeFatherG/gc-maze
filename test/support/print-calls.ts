// Browser tests can't open a print dialog, so the page's print call is replaced by one that notes what would go on paper.
import type { Page } from '@playwright/test';

/** From the next page load, record what the page looks like each time it asks to print. */
export async function watchPrints(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.__printCalls = [];
    window.print = () => {
      const img = document.querySelector<HTMLImageElement>('[data-testid="print-sheet"]');
      window.__printCalls.push({
        marker: document.documentElement.hasAttribute('data-print-sheet'),
        h1: document.querySelector('h1')!.checkVisibility(),
        image: !!img && img.checkVisibility(),
        natural: img ? [img.naturalWidth, img.naturalHeight] : null,
      });
    };
  });
}

/** What the page looked like each time it asked to print. */
export const printCalls = (page: Page) => page.evaluate(() => window.__printCalls);

/** The sheet image loaded for printing, or null when there is none. */
export const printSource = (page: Page) =>
  page.evaluate(() => document.querySelector('[data-testid="print-sheet"]')?.getAttribute('src') || null);
