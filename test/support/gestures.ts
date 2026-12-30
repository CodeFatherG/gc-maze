// How a Maker moves a picture they can turn around, with a mouse or with their fingers.
import type { BrowserContext, Locator, Page } from '@playwright/test';

export interface Point {
  x: number;
  y: number;
}

/**
 * The middle of `target`, once `shown` is in the middle of the screen, clear of the phone's Generate bar. `shown` is the
 * target itself, or something around it that must be on screen with it.
 */
export async function middleOf(target: Locator, shown = target): Promise<Point> {
  await shown.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const box = (await target.boundingBox())!; // the callers have it on show
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Drag from this point: down and to the right, unless told how far. */
export async function drag(page: Page, { x, y }: Point, button: 'left' | 'right', by: Point = { x: 60, y: 30 }): Promise<void> {
  await page.mouse.move(x, y);
  await page.mouse.down({ button });
  await page.mouse.move(x + by.x, y + by.y, { steps: 5 });
  await page.mouse.up({ button });
}

type Slide = (fingers: Array<{ from: [x: number, y: number]; to: [x: number, y: number] }>) => Promise<void>;

/** Touch the screen: the function given moves fingers in a straight line, each from its first point to its second. */
export async function touchScreen(context: BrowserContext, page: Page): Promise<Slide> {
  const touch = await context.newCDPSession(page);
  return async (fingers) => {
    const at = (share: number) => fingers.map(({ from, to }, id) => ({
      id, x: from[0] + (to[0] - from[0]) * share, y: from[1] + (to[1] - from[1]) * share,
    }));
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
    for (const share of [0.25, 0.5, 0.75, 1]) {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(share) });
    }
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
}

export const scrollY = (page: Page): Promise<number> => page.evaluate(() => window.scrollY);
