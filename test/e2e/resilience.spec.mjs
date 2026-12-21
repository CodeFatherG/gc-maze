// Not frozen: PR #10 review follow-up: a failing worker must not leave the page stuck.
import { test, expect } from '@playwright/test';

const FAILED = 'Something went wrong while building the maze. Please try again.';

async function generate(page, seed, search) {
  await page.getByLabel('Seed', { exact: true }).fill(String(seed));
  await page.getByLabel('If too easy, find the next seed that passes').setChecked(search);
  await page.getByRole('button', { name: 'Generate' }).click();
}

test('a worker that cannot be created does not leave the page stuck', async ({ page }) => {
  await page.addInitScript(() => {
    window.Worker = function () {
      throw new DOMException('Workers are blocked', 'SecurityError');
    };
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
    window.Worker = class {
      postMessage() {
        setTimeout(() => this.onerror?.({ preventDefault() {}, message: 'boom' }), 50);
      }
      terminate() {}
    };
  });
  await page.goto('/');
  await generate(page, 70, false);
  await expect(page.getByRole('alert')).toHaveText(FAILED);
  await expect(page.getByRole('button', { name: 'Generate' })).toBeEnabled();
  await expect(page.getByTestId('result')).toBeHidden();
});
