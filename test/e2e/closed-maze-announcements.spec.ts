// The page's message about the run is in the Maze step. A screen reader can't read it there while the step is closed, so how the run
// goes on must still be said.
import { test, expect, type Page } from '@playwright/test';
import { holdWorker } from '../support/held-worker.ts';
import { makeMaze, makerPage } from '../support/maker-page.ts';
import { failNextRun } from '../support/worker-failures.ts';

const maze = (page: Page) => page.getByRole('button', { name: '1 Maze', exact: true });
/** What a screen reader can hear: live text outside anything hidden. */
const heard = (page: Page, text: string) => page.locator('[aria-live="polite"]:not([hidden] *)').getByText(text, { exact: true });

test('a run that ends while Maze is closed is still announced, without opening it', async ({ page }) => {
  const worker = await holdWorker(page);
  await page.goto('/');
  const u = makerPage(page);
  await u.seed.fill('70');
  await u.generate.click();
  await maze(page).click();
  await expect(maze(page)).toHaveAttribute('aria-expanded', 'false');
  while (await u.generate.isDisabled()) await worker.next(); // it is off for as long as the run goes on
  await expect(heard(page, 'Done. Using seed 70.')).toHaveCount(1);
  await expect(maze(page)).toHaveAttribute('aria-expanded', 'false');
});

test('a run that fails while Maze is closed is still announced', async ({ page }) => {
  await page.goto('/');
  const u = makerPage(page);
  await failNextRun(page, 'crash');
  await u.seed.fill('70');
  // Both in one go, so the run can't fail before the step is closed.
  await page.evaluate(() => {
    document.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    document.querySelector<HTMLElement>('#step-maze > h2 button')!.click();
  });
  await expect(maze(page)).toHaveAttribute('aria-expanded', 'false');
  await expect(heard(page, 'Something went wrong while building the maze. Please try again.')).toHaveCount(1);
});

test('closing Maze after a run says nothing again', async ({ page }) => {
  await page.goto('/');
  await makeMaze(page, 70);
  await maze(page).click();
  await expect(maze(page)).toHaveAttribute('aria-expanded', 'false');
  await expect(heard(page, 'Done. Using seed 70.')).toHaveCount(0);
});
