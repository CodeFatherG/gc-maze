// Ways the maze worker can fail, so browser tests can check what the page then tells the Maker.
import type { Page } from '@playwright/test';

export type RunFailure = 'crash' | 'fit test';

function failOnce(how: RunFailure): void {
  const post = Worker.prototype.postMessage;
  Worker.prototype.postMessage = function (this: Worker, message: object, ...rest: [options?: StructuredSerializeOptions]) {
    Worker.prototype.postMessage = post;
    if (how === 'crash') {
      this.terminate();
      // A stand-in for the browser's error event: the page reads only these.
      setTimeout(() => this.onerror?.({ preventDefault() {}, message: 'crashed' } as ErrorEvent), 20);
    } else {
      // Tests the drawer in a box without its pin. The page never asks for this.
      message = { ...message, fault: 'no-pin' };
    }
    // The dead worker never hears it, but a test that watches the page's runs still counts it.
    return post.call(this, message, ...rest);
  } as typeof post; // forwards both of postMessage's call forms unchanged
}

/**
 * Make the next run in the open page fail: the worker crashes, or the drawer fails a fit test. Later runs work again.
 * Call it once the page is open: loading a page clears it.
 */
export async function failNextRun(page: Page, how: RunFailure): Promise<void> {
  await page.evaluate(failOnce, how);
}

/** Stop every page loaded after this call from starting a worker, as a browser that blocks workers does. */
export async function blockWorkers(page: Page): Promise<void> {
  await page.addInitScript(() => {
    // It can't be created, so it needs none of Worker's members.
    window.Worker = function () {
      throw new DOMException('Workers are blocked', 'SecurityError');
    } as unknown as typeof Worker;
  });
}
