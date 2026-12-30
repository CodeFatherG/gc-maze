// The Maker saves files by pressing a button or a link, and tests read what was saved.
import fs from 'node:fs';
import type { Locator, Page, Route } from '@playwright/test';
import { makerPage, openSection } from './maker-page.ts';
import { readZip } from './stl-check.ts';

/** Press a button or link that saves a file, all of which are in Your gift box, and give the file. */
export async function download(page: Page, button: Locator): Promise<{ name: string; bytes: Buffer; path: string }> {
  await openSection(page, 'Your gift box');
  const [saved] = await Promise.all([page.waitForEvent('download'), button.click()]);
  const path = await saved.path();
  return { name: saved.suggestedFilename(), bytes: fs.readFileSync(path), path };
}

/** The names of every file the page saves from now on, in order. */
export function savedFiles(page: Page): string[] {
  const names: string[] = [];
  page.on('download', (saved) => names.push(saved.suggestedFilename()));
  return names;
}

/** Download the whole gift box and give what the zip holds. */
export const downloadBox = async (page: Page) => readZip((await download(page, makerPage(page).everything)).path);

/** Hold back the ribbon, which every gift box needs. The files asked for so far, and a way to let them go. */
export async function holdAPart(page: Page): Promise<{ asked: () => number; letGo: () => Promise<void> }> {
  const held: Route[] = [];
  let open = false;
  let asked = 0;
  await page.route('**/4_Ribbon_print_upside_down.stl', async (route) => {
    asked++;
    if (open) await route.continue();
    else held.push(route);
  });
  return {
    asked: () => asked,
    letGo: async () => {
      open = true;
      // A request the page has given up on can no longer be answered.
      await Promise.all(held.map((route) => route.continue().catch(() => {})));
    },
  };
}
