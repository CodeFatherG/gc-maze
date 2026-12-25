// A seed must give the same maze in the Maker's browser as anywhere else, or a noted or shared seed would not rebuild it.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { BUNDLE_URL, serveBundle } from '../support/page-bundle.ts';

const published = JSON.parse(fs.readFileSync(new URL('../fixtures/seed-mazes.json', import.meta.url), 'utf8'));

for (const [mazeKind, { fingerprint }] of [['sparse', published], ['dense', published.dense]] as const) {
  test(`the browser makes the published ${mazeKind} maze for every seed`, async ({ page }) => {
    await serveBundle(
      page,
      `import { layOutMaze } from './src/domain/maze-design/maze.ts';
       import { fingerprintLine } from './test/support/fingerprint.ts';
       export async function fingerprint(mazeKind) {
         const lines = [];
         for (let seed = 0; seed < 65536; seed++) lines.push(fingerprintLine(layOutMaze(seed, mazeKind)));
         const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(lines.join('')));
         return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
       }`,
    );
    await page.goto('/');
    const made = await page.evaluate(async ([url, kind]) => (await import(url)).fingerprint(kind), [BUNDLE_URL, mazeKind]);
    expect(made).toBe(fingerprint);
  });
}
