// A failing worker never leaves the page stuck: failures are reported, completion is announced to assistive
// tech, and a worker that fails before any run (while warming up) stays quiet until Generate.
import { test, expect, type Page } from '@playwright/test';

const FAILED = 'Something went wrong while building the maze. Please try again.';

async function generate(page: Page, seed: number | string, search: boolean): Promise<void> {
  await page.getByLabel('Seed', { exact: true }).fill(String(seed));
  await page.getByLabel('Find the next seed if this one is too easy').setChecked(search);
  await page.getByRole('button', { name: 'Generate' }).click();
}

test('a worker that cannot be created does not leave the page stuck', async ({ page }) => {
  await page.addInitScript(() => {
    // A stand-in that can't be created: it needs none of Worker's members.
    window.Worker = function () {
      throw new DOMException('Workers are blocked', 'SecurityError');
    } as unknown as typeof Worker;
  });
  await page.goto('/');
  await generate(page, 70, false);
  const button = page.getByRole('button', { name: 'Generate' });
  await expect(page.getByRole('alert')).toHaveText(FAILED);
  await expect(button).toBeEnabled();
  await expect(page.getByRole('status')).not.toContainText('Building maze');
  await expect(page.getByTestId('result')).toBeHidden();
});

test('a worker that crashes during a run shows an error and allows another run', async ({ page }) => {
  await page.addInitScript(() => {
    // A stand-in that crashes on its first message; it offers only what the page uses.
    window.Worker = class {
      declare onerror: ((event: { preventDefault(): void; message: string }) => void) | null;
      postMessage() {
        setTimeout(() => this.onerror?.({ preventDefault() {}, message: 'boom' }), 50);
      }
      terminate() {}
    } as unknown as typeof Worker;
  });
  await page.goto('/');
  await generate(page, 70, false);
  await expect(page.getByRole('alert')).toHaveText(FAILED);
  await expect(page.getByRole('button', { name: 'Generate' })).toBeEnabled();
  await expect(page.getByTestId('result')).toBeHidden();
});

test('finishing a run is announced with the seed used', async ({ page }) => {
  await page.goto('/');
  const status = page.getByRole('status');
  await generate(page, 2, true);
  await expect(page.getByTestId('seed-used')).toHaveText('70');
  await expect(status).toHaveText('Done. Using seed 70.');
  await generate(page, 42, false);
  await expect(page.getByRole('alert')).toHaveText('Seed 42 is too easy. Turn on search or pick another seed.');
  await expect(status).toHaveText('');
  await generate(page, 11893, false);
  await expect(status).toHaveText('Done. Using seed 11893.');
  await generate(page, 'abc', false);
  await expect(page.getByRole('alert')).toHaveText('Seed must be a whole number from 0 to 65535.');
  await expect(status).toHaveText('');
});

test('a warm-up failure shows nothing until Generate, then an error', async ({ page, context }) => {
  // The worker loads the geometry kernel as soon as the page opens; that load fails here.
  let blocked = 0;
  await context.route('**/*.wasm', (route) => {
    blocked++;
    return route.abort();
  });
  await page.goto('/');
  await expect.poll(() => blocked).toBeGreaterThan(0);
  await expect(page.getByRole('alert')).toBeHidden();
  await expect(page.getByRole('status')).toHaveText('');
  await expect(page.getByRole('button', { name: 'Generate' })).toBeEnabled();

  await generate(page, 70, false);
  await expect(page.getByRole('alert')).toHaveText(FAILED);
  await expect(page.getByRole('button', { name: 'Generate' })).toBeEnabled();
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
  await expect.poll(() => page.evaluate(() => Boolean(window.__lastWorker))).toBe(true);
  // Simulate the worker dying between runs: the page should quietly start a new one on Generate.
  await page.evaluate(() => {
    const crash = new ErrorEvent('error', { message: 'idle crash', cancelable: true });
    window.__lastWorker.dispatchEvent(crash);
  });
  await expect(page.getByRole('alert')).toBeHidden();
  await generate(page, 70, false);
  await expect(page.getByTestId('seed-used')).toHaveText('70');
  await expect(page.getByRole('button', { name: 'Download drawer only (.stl)' })).toBeEnabled();
});

test('when the geometry engine script fails to load, Generate works again once it can load', async ({ page, context }) => {
  // A failed module script is remembered by the worker that tried it, so recovery needs a new worker.
  await context.route('**/vendor/manifold/manifold.js', (route) => route.abort());
  await page.goto('/');
  await generate(page, 70, false);
  await expect(page.getByRole('alert')).toHaveText(FAILED);
  await expect(page.getByRole('button', { name: 'Generate' })).toBeEnabled();

  await context.unroute('**/vendor/manifold/manifold.js');
  await generate(page, 70, false);
  await expect(page.getByTestId('seed-used')).toHaveText('70');
  await expect(page.getByRole('button', { name: 'Download drawer only (.stl)' })).toBeEnabled();
});
