// A Maker may try many mazes before choosing one. Every one must be made, without filling the
// device's memory with the sheets of mazes they passed over: browsers keep every image a page has loaded.
// It takes long, so only Staging and Release run it (playwright.config.ts).
import { test, expect, type Page } from '@playwright/test';
import { makerPage, openSection } from '../support/maker-page.ts';
import { recordTimings } from '../support/timing.ts';

const MAZES = 50;

test('50 mazes in one visit are all made and load no sheets', async ({ page }) => {
  await page.addInitScript(() => {
    window.__sheetLoads = 0;
    // Load events don't bubble, so listen on the way down.
    document.addEventListener('load', (e) => {
      if (e.target instanceof HTMLImageElement && e.target.dataset.testid === 'print-sheet') window.__sheetLoads++;
    }, true);
  });
  await page.goto('/');

  const took: number[] = [];
  try {
    for (let i = 0; i < MAZES; i++) took.push(await timeRun(page, (i * 1301 + 5) % 65536));
  } finally {
    // In the order made, so a page that slows down over a long visit shows in the run's saved timings.
    recordTimings(`each of ${MAZES} mazes in one visit, from Generate to Done`, took);
  }

  expect(await page.evaluate(() => window.__sheetLoads), 'sheets loaded though none was printed').toBe(0);
});

/** Make this seed's maze and give the time from Generate to Done, in ms, by the page's own clock. */
async function timeRun(page: Page, seed: number): Promise<number> {
  const u = makerPage(page);
  await openSection(page, 'Your maze'); // each maze made closes it
  await u.seed.fill(String(seed));
  return u.generate.evaluate((button: HTMLButtonElement, done) => new Promise<number>((resolve) => {
    const status = document.querySelector('[role="status"]')!; // the page always has its status line
    const start = performance.now();
    const watch = new MutationObserver(() => {
      if (status.textContent !== done) return;
      watch.disconnect();
      resolve(performance.now() - start);
    });
    watch.observe(status, { childList: true, characterData: true, subtree: true });
    button.click();
  }), `Done. Using seed ${seed}.`);
}
