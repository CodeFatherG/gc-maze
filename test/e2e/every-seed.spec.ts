// A seed must give the same maze in the Maker's browser as anywhere else, or a noted or shared seed would not rebuild it.
// The browser makes every 32nd seed, which has every difficulty; test/every-seed.test.ts can make them all.
import { test, expect } from '@playwright/test';
import { BUNDLE_URL, serveBundle } from '../support/page-bundle.ts';
import { publishedMazes, SAMPLE_STEP } from '../support/published-mazes.ts';

for (const mazeKind of ['sparse', 'dense'] as const) {
  test(`the browser makes the published ${mazeKind} mazes`, async ({ page }) => {
    await serveBundle(
      page,
      `import { layOutMaze } from './src/domain/maze-design/maze.ts';
       import { fingerprintLine } from './test/support/fingerprint.ts';
       export async function fingerprint(mazeKind, step) {
         const lines = [];
         for (let seed = 0; seed < 65536; seed += step) lines.push(fingerprintLine(layOutMaze(seed, mazeKind)));
         const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(lines.join('')));
         return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
       }`,
    );
    await page.goto('/');
    const made = await page.evaluate(
      async ([url, kind, step]) => (await import(url)).fingerprint(kind, step),
      [BUNDLE_URL, mazeKind, SAMPLE_STEP] as const,
    );
    expect(made).toBe(publishedMazes[mazeKind].sampleFingerprint);
  });
}
