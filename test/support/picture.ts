// Compare what two parts of a page look like, so a test can check a picture the page draws without knowing how it draws it.
import { expect, type Locator, type Page } from '@playwright/test';

/** The share of pixels (0 to 1) that clearly differ between two PNGs; 1 when their sizes differ. */
async function shareDiffering(page: Page, a: Buffer, b: Buffer): Promise<number> {
  return page.evaluate(async (pngs) => {
    const [one, two] = await Promise.all(pngs.map(async (base64) => {
      const bytes = Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!; // OffscreenCanvas always has a 2D context
      ctx.drawImage(bitmap, 0, 0);
      return ctx.getImageData(0, 0, bitmap.width, bitmap.height);
    }));
    if (one.width !== two.width || one.height !== two.height) return 1;
    let differing = 0;
    for (let i = 0; i < one.data.length; i += 4) {
      const by = [0, 1, 2].reduce((sum, k) => sum + Math.abs(one.data[i + k] - two.data[i + k]), 0);
      if (by > 48) differing++; // smaller differences are only smoothed edges
    }
    return differing / (one.width * one.height);
  }, [a.toString('base64'), b.toString('base64')]);
}

/** Wait until `what` looks different from the picture `before`, and give the new picture. */
export async function expectChanged(what: Locator, before: Buffer, why: string): Promise<Buffer> {
  let now = before;
  await expect.poll(async () => shareDiffering(what.page(), before, (now = await what.screenshot())), why).toBeGreaterThan(0.01);
  return now;
}

/** Wait until `what` looks the same as `picture`. */
export async function expectSame(what: Locator, picture: Buffer, why: string): Promise<void> {
  await expect.poll(async () => shareDiffering(what.page(), picture, await what.screenshot()), why).toBeLessThan(0.005);
}
