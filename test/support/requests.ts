// What the page downloads, so a test can check that something is loaded only when it is needed.
import type { BrowserContext } from '@playwright/test';

/** The address of every file with this ending asked for from now on, by the page or its worker. */
export function askedFor(context: BrowserContext, ending: '.js' | '.stl'): string[] {
  const asked: string[] = [];
  context.on('request', (request) => {
    if (new URL(request.url()).pathname.endsWith(ending)) asked.push(request.url());
  });
  return asked;
}
