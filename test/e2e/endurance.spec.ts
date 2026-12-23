// A Maker may try many mazes before choosing one. The page must stay as quick as at the start, and must not fill the
// device's memory with the sheets of mazes they passed over: browsers keep every image a page has loaded.
import { test, expect, type Page } from '@playwright/test';
import { MEASUREMENTS, assertMedianUnder } from '../support/timing.ts';

const MAZES = 50;

test('50 mazes in one visit stay quick and load no sheets', async ({ page }) => {
  test.setTimeout(120_000); // each maze takes under half a second on a desktop, and several times that on a busy machine
  await page.addInitScript(() => {
    window.__sheetLoads = 0;
    // Load events don't bubble, so listen on the way down.
    document.addEventListener('load', (e) => {
      if (e.target instanceof HTMLImageElement && e.target.dataset.testid === 'print-sheet') window.__sheetLoads++;
    }, true);
  });
  await page.goto('/');

  const took: number[] = [];
  for (let i = 0; i < MAZES; i++) took.push(await timeRun(page, (i * 1301 + 5) % 65536));

  expect(await page.evaluate(() => window.__sheetLoads), 'sheets loaded though none was printed').toBe(0);
  // The first few runs also warm the page up, so the start is judged after them. Taking twice as long is a real
  // slowdown; less than that can be the test machine.
  const early = took.slice(MEASUREMENTS, 2 * MEASUREMENTS);
  const median = [...early].sort((a, b) => a - b)[(MEASUREMENTS - 1) / 2];
  assertMedianUnder(`mazes ${MAZES - MEASUREMENTS + 1} to ${MAZES} in one visit`, 2 * median, took.slice(-MEASUREMENTS));
});

/** Make this seed's maze and give the time from Generate to Done, in ms, by the page's own clock. */
async function timeRun(page: Page, seed: number): Promise<number> {
  await page.getByLabel('Seed', { exact: true }).fill(String(seed));
  return page.evaluate((done) => new Promise<number>((resolve) => {
    const status = document.querySelector('[role="status"]')!; // the page always has its status line
    const start = performance.now();
    const watch = new MutationObserver(() => {
      if (status.textContent !== done) return;
      watch.disconnect();
      resolve(performance.now() - start);
    });
    watch.observe(status, { childList: true, characterData: true, subtree: true });
    [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Generate maze')!.click();
  }), `Done. Using seed ${seed}.`);
}
