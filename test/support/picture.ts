// Compare what two parts of a page look like, so a test can check a picture the page draws without knowing how it draws it.
import { expect, type Locator, type Page } from '@playwright/test';

/** The share of pixels (0 to 1) that clearly differ between two PNGs; 1 when their sizes differ by more than a row. */
async function shareDiffering(page: Page, a: Buffer, b: Buffer): Promise<number> {
  return page.evaluate(async (pngs) => {
    const [one, two] = await Promise.all(pngs.map(async (base64) => {
      const bytes = Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!; // OffscreenCanvas always has a 2D context
      ctx.drawImage(bitmap, 0, 0);
      return ctx.getImageData(0, 0, bitmap.width, bitmap.height);
    }));
    // A picture that starts partway down a screen pixel is a row taller in a screenshot.
    if (one.width !== two.width || Math.abs(one.height - two.height) > 1) return 1;
    const { width } = one;
    const height = Math.min(one.height, two.height);
    /** With the second picture moved down by this many pixels. */
    const differingWhenMoved = (down: number): number => {
      let differing = 0;
      for (let y = 1; y < height - 1; y++) {
        for (let x = 0; x < width; x++) {
          const [i, j] = [4 * (y * width + x), 4 * ((y - down) * width + x)];
          const by = [0, 1, 2].reduce((sum, k) => sum + Math.abs(one.data[i + k] - two.data[j + k]), 0);
          if (by > 48) differing++; // smaller differences are only smoothed edges
        }
      }
      return differing / (width * height);
    };
    // The picture may start partway down a screen pixel, so when text above it changes, a screenshot can hold it one pixel higher or lower.
    return Math.min(...[-1, 0, 1].map(differingWhenMoved));
  }, [a.toString('base64'), b.toString('base64')]);
}

/** Wait until more than `share` of `what` looks different from the picture `before`, and give the new picture. */
export async function expectChanged(what: Locator, before: Buffer, why: string, share = 0.01): Promise<Buffer> {
  let now = before;
  await expect.poll(async () => shareDiffering(what.page(), before, (now = await what.screenshot())), why).toBeGreaterThan(share);
  return now;
}

/** Wait until less than `share` of `what` looks different from `picture`. */
export async function expectSame(what: Locator, picture: Buffer, why: string, share = 0.005): Promise<void> {
  await expect.poll(async () => shareDiffering(what.page(), picture, await what.screenshot()), why).toBeLessThan(share);
}

/** Whether anything shows in the outermost pixels of `what`, and so may go on outside it. Its background is one plain colour. */
export async function reachesEdge(what: Locator): Promise<boolean> {
  const png = (await what.screenshot()).toString('base64');
  return what.page().evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const { width, height } = bitmap;
    const ctx = new OffscreenCanvas(width, height).getContext('2d')!; // OffscreenCanvas always has a 2D context
    ctx.drawImage(bitmap, 0, 0);
    const { data } = ctx.getImageData(0, 0, width, height);
    // The canvas may start partway through a screen pixel, so the very first row and column can be a blend.
    const [left, top, right, bottom] = [1, 1, width - 2, height - 2];
    const offBackground = (x: number, y: number) =>
      [0, 1, 2].reduce((sum, k) => sum + Math.abs(data[4 * (y * width + x) + k] - data[4 * (top * width + left) + k]), 0) > 48;
    for (let x = left; x <= right; x++) if (offBackground(x, top) || offBackground(x, bottom)) return true;
    for (let y = top; y <= bottom; y++) if (offBackground(left, y) || offBackground(right, y)) return true;
    return false;
  }, png);
}

export type SeenColour = 'red' | 'green' | 'white' | 'blue' | 'yellow';

/** The share of pixels (0 to 1) of `what`, as it looks now, that are plainly red, green, white, blue or yellow (gold too). */
export async function colourShares(what: Locator): Promise<Record<SeenColour, number>> {
  const png = (await what.screenshot()).toString('base64');
  return what.page().evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!; // OffscreenCanvas always has a 2D context
    ctx.drawImage(bitmap, 0, 0);
    const { data } = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
    const seen = { red: 0, green: 0, white: 0, blue: 0, yellow: 0 };
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b] = data.subarray(i, i + 3);
      const [least, most] = [Math.min(r, g, b), Math.max(r, g, b)];
      if (least > 170 && most - least < 40) seen.white++;
      else if (r > 80 && r > 1.6 * g && r > 1.6 * b) seen.red++;
      else if (g > 60 && g > 1.3 * r && g > 1.1 * b) seen.green++;
      else if (b > 80 && b > 1.6 * r && b > 1.3 * g) seen.blue++;
      else if (r > 90 && g > 0.62 * r && b < 0.6 * g) seen.yellow++;
    }
    const pixels = data.length / 4;
    return {
      red: seen.red / pixels, green: seen.green / pixels, white: seen.white / pixels, blue: seen.blue / pixels, yellow: seen.yellow / pixels,
    };
  }, png);
}
