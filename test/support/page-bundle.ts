// Run some of the site's own code inside a test page. The page's security policy refuses inline scripts, so the code is
// bundled and served from the site's own address, where the page may import it.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import type { Page } from '@playwright/test';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Where the page can import the bundle served by serveBundle. */
export const BUNDLE_URL = '/__test-bundle.js';

/** Bundle `source` (its imports are relative to the project folder) and serve it to this page at BUNDLE_URL. */
export async function serveBundle(page: Page, source: string): Promise<void> {
  const built = await esbuild.build({
    stdin: { contents: source, resolveDir: ROOT, loader: 'ts' },
    bundle: true, format: 'esm', target: 'es2022', write: false, logLevel: 'silent',
  });
  const body = built.outputFiles[0].text;
  await page.route(`**${BUNDLE_URL}`, (route) => route.fulfill({ contentType: 'text/javascript; charset=utf-8', body }));
}
