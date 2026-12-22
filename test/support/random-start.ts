// Picking a maze by difficulty starts at a random seed. Browser tests fix that start so the seed used is known and
// the run is repeatable: the page's one-number draws (a Uint16Array of length 1) return the given start, both in
// the page already open and in every page loaded after this call. Every other use of the random source is unchanged.
import type { Page } from '@playwright/test';

function install(start: number): void {
  const w = window as Window & { __randomStart?: number; __randomStartInstalled?: boolean };
  w.__randomStart = start;
  if (w.__randomStartInstalled) return;
  w.__randomStartInstalled = true;
  const real = crypto.getRandomValues.bind(crypto);
  crypto.getRandomValues = ((array: Parameters<Crypto['getRandomValues']>[0]) => {
    if (array instanceof Uint16Array && array.length === 1) {
      array[0] = w.__randomStart!; // set just above, before this function can run
      return array;
    }
    return real(array);
  }) as Crypto['getRandomValues'];
}

/** Make picks by difficulty start at `start` (0..65535) from now on; call again to change it. */
export async function fixRandomStart(page: Page, start: number): Promise<void> {
  await page.addInitScript(install, start);
  await page.evaluate(install, start);
}
