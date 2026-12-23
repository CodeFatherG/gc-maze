// Read the pixels of a picture the page shows, so a test can check what the Maker sees in it.
import type { Locator } from '@playwright/test';

export interface Pixels {
  width: number;
  height: number;
  /** The red, green and blue (0 to 255) at x, y, counted from the top left of the picture's own pixels. */
  at(x: number, y: number): [red: number, green: number, blue: number];
}

/** The pixels of an `img`, at the size of its file, whatever size the page shows it at. */
export async function picturePixels(img: Locator): Promise<Pixels> {
  await img.scrollIntoViewIfNeeded();
  const { width, height, data } = await img.evaluate(async (el: HTMLImageElement) => {
    await el.decode();
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [el.naturalWidth, el.naturalHeight];
    const ctx = canvas.getContext('2d')!; // a new canvas always gives a 2D context
    ctx.drawImage(el, 0, 0);
    return { width: canvas.width, height: canvas.height, data: [...ctx.getImageData(0, 0, canvas.width, canvas.height).data] };
  });
  return {
    width,
    height,
    at: (x, y) => {
      const i = (y * width + x) * 4;
      return [data[i], data[i + 1], data[i + 2]];
    },
  };
}
