// Hold back one of the site's files, so a test can look at the page while it waits for that file for as long as it likes.
import type { Page, Route } from '@playwright/test';

/** The code that engraves gift tags. Each engraving starts a worker of its own, which asks for it. */
export const ENGRAVER = '**/gift-tag-worker.js';

export interface HeldFile {
  /** How often the page has asked for it. */
  asked: () => number;
  /** Give it, now and from now on. */
  letGo: () => Promise<void>;
  /** Have it fail to load, now and from now on. */
  fail: () => Promise<void>;
}

/** Every request for the file at this address waits from now on, until letGo() or fail(). */
export async function holdFile(page: Page, address: string): Promise<HeldFile> {
  const held: Route[] = [];
  let answer: ((route: Route) => Promise<void>) | null = null;
  let asked = 0;
  await page.route(address, async (route) => {
    asked++;
    if (answer) await answer(route);
    else held.push(route);
  });
  const from = async (how: (route: Route) => Promise<void>) => {
    answer = how;
    // One that the page has given up on can no longer be answered.
    await Promise.all(held.splice(0).map((route) => how(route).catch(() => {})));
  };
  return { asked: () => asked, letGo: () => from((route) => route.continue()), fail: () => from((route) => route.abort()) };
}
