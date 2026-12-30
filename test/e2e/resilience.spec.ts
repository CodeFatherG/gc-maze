// A failing worker never leaves the page stuck: failures are reported, completion is announced to assistive
// tech, and a worker that fails before any run (while warming up) stays quiet until Generate.
import { test, expect, type Page } from '@playwright/test';
import { generateSeed, makerPage, openSection } from '../support/maker-page.ts';
import { blockWorkers, failNextRun } from '../support/worker-failures.ts';

const FAILED = 'Something went wrong while building the maze. Please try again.';

/** Enter a seed and press Generate, without waiting: a test whose worker can't answer checks what happens next. */
async function pressWithSeed(page: Page, seed: number | string): Promise<void> {
  const u = makerPage(page);
  await u.seed.fill(String(seed));
  await u.generate.click();
}

test('a worker that cannot be created does not leave the page stuck', async ({ page }) => {
  await blockWorkers(page);
  await page.goto('/');
  const u = makerPage(page);
  await pressWithSeed(page, 70);
  await expect(u.alert).toHaveText(FAILED);
  await expect(u.generate).toBeEnabled();
  await expect(u.status).not.toContainText('Building maze');
  await openSection(page, 'Check your maze');
  await expect(u.result).toBeHidden();
});

test('a worker that crashes during a run shows an error and allows another run', async ({ page }) => {
  await page.goto('/');
  const u = makerPage(page);
  await failNextRun(page, 'crash');
  await pressWithSeed(page, 70);
  await expect(u.alert).toHaveText(FAILED);
  await expect(u.generate).toBeEnabled();
  await openSection(page, 'Check your maze');
  await expect(u.result).toBeHidden();
});

test('finishing a run is announced with the seed used', async ({ page }) => {
  await page.goto('/');
  const u = makerPage(page);
  await generateSeed(page, 70);
  await expect(u.seedUsed).toHaveText('70');
  await expect(u.status).toHaveText('Done. Using seed 70.');
  await generateSeed(page, '');
  await expect(u.alert).toHaveText('Choose a difficulty or enter a seed.');
  await expect(u.status).toHaveText('');
  await generateSeed(page, 11893);
  await expect(u.status).toHaveText('Done. Using seed 11893.');
  await generateSeed(page, 'abc');
  await expect(u.alert).toHaveText('Seed must be a whole number from 0 to 65535.');
  await expect(u.status).toHaveText('');
});

test('a warm-up failure shows nothing until Generate, then an error', async ({ page, context }) => {
  // The worker loads the geometry kernel as soon as the page opens; that load fails here.
  let blocked = 0;
  await context.route('**/*.wasm', (route) => {
    blocked++;
    return route.abort();
  });
  await page.goto('/');
  const u = makerPage(page);
  await expect.poll(() => blocked).toBeGreaterThan(0);
  await expect(u.alert).toBeHidden();
  await expect(u.status).toHaveText('');
  await expect(u.generate).toBeEnabled();

  await generateSeed(page, 70);
  await expect(u.alert).toHaveText(FAILED);
  await expect(u.generate).toBeEnabled();
});

test('a worker that fails while idle shows nothing and the next run works', async ({ page }) => {
  await page.addInitScript(() => {
    const Real = window.Worker;
    window.Worker = class extends Real {
      constructor(...args: ConstructorParameters<typeof Worker>) {
        super(...args);
        window.__lastWorker = this;
      }
    };
  });
  await page.goto('/');
  const u = makerPage(page);
  await expect.poll(() => page.evaluate(() => Boolean(window.__lastWorker))).toBe(true);
  // Simulate the worker dying between runs: the page should quietly start a new one on Generate.
  await page.evaluate(() => {
    const crash = new ErrorEvent('error', { message: 'idle crash', cancelable: true });
    window.__lastWorker.dispatchEvent(crash);
  });
  await expect(u.alert).toBeHidden();
  await generateSeed(page, 70);
  await expect(u.seedUsed).toHaveText('70');
  await expect(u.stepToggle('3 Download')).toBeEnabled();
});

test('when the geometry engine script fails to load, Generate works again once it can load', async ({ page, context }) => {
  // A failed module script is remembered by the worker that tried it, so recovery needs a new worker.
  await context.route('**/vendor/manifold/manifold.js', (route) => route.abort());
  await page.goto('/');
  const u = makerPage(page);
  await generateSeed(page, 70);
  await expect(u.alert).toHaveText(FAILED);
  await expect(u.generate).toBeEnabled();

  await context.unroute('**/vendor/manifold/manifold.js');
  await generateSeed(page, 70);
  await expect(u.seedUsed).toHaveText('70');
  await expect(u.stepToggle('3 Download')).toBeEnabled();
});
