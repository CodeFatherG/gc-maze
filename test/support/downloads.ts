// The Maker saves files by pressing a button or a link, and tests read what was saved.
import fs from 'node:fs';
import type { Locator, Page } from '@playwright/test';

/** Press a button or link that saves a file, and give the file. */
export async function download(page: Page, button: Locator): Promise<{ name: string; bytes: Buffer; path: string }> {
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
