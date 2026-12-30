// The Maker saves files by pressing a button or a link, and tests read what was saved.
import fs from 'node:fs';
import type { Locator, Page } from '@playwright/test';
import { holdFile, type HeldFile } from './held-files.ts';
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

/** Hold back the ribbon, which every gift box needs. */
export const holdAPart = (page: Page): Promise<HeldFile> => holdFile(page, '**/4_Ribbon_print_upside_down.stl');
