// The page asks its worker for every maze and drawer, so what it asked for shows whether anything was made again.
import type { Page } from '@playwright/test';

/** From the next page load, keep every run the page asks its worker for. Read them with runs(). */
export async function watchRuns(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.__runs = [];
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, message: unknown, ...rest: [options?: StructuredSerializeOptions]) {
      window.__runs.push(message);
      return post.call(this, message, ...rest);
    } as typeof post; // forwards both of postMessage's call forms unchanged
  });
}

/** What the page asked its worker for since it loaded, in order. */
export const runs = (page: Page) => page.evaluate(() => window.__runs);
