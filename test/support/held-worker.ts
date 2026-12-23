// Hold back what the maze worker tells the page, so a test can look at the page in the middle of a run for as long as
// it likes. Watching a run as it happens would depend on how fast the machine is.
import { expect, type Page } from '@playwright/test';

/**
 * Hold every message the page's workers send it. Call it before the page opens. next() lets the oldest message
 * through, waiting for the worker to send it if it hasn't yet.
 */
export async function holdWorker(page: Page): Promise<{ next(): Promise<void> }> {
  await page.addInitScript(() => {
    window.__heldMessages = [];
    const onmessage = Object.getOwnPropertyDescriptor(Worker.prototype, 'onmessage')!;
    Object.defineProperty(Worker.prototype, 'onmessage', {
      ...onmessage,
      set(this: Worker, handler: (event: MessageEvent) => void) {
        onmessage.set!.call(this, (event: MessageEvent) => {
          window.__heldMessages.push(() => handler.call(this, event));
        });
      },
    });
  });
  return {
    async next() {
      await expect.poll(() => page.evaluate(() => window.__heldMessages.length), 'messages held from the worker').toBeGreaterThan(0);
      await page.evaluate(() => window.__heldMessages.shift()!());
    },
  };
}
