// The site makes no requests to any other site, so nothing about the Maker leaves the device.
import { test, expect } from '@playwright/test';
import { download } from '../support/downloads.ts';
import { generateSeed, makerPage, openSection, pickPrinter, pressGenerate, showPresent } from '../support/maker-page.ts';
import { fixRandomStart } from '../support/random-start.ts';
import { readZip } from '../support/stl-check.ts';

test('the page only requests its own origin', async ({ page, context, baseURL }) => {
  const requests: string[] = [];
  context.on('request', (req) => requests.push(req.url()));
  const cspErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error' && /Content Security Policy/i.test(msg.text())) cspErrors.push(msg.text());
  });
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener('securitypolicyviolation', (e) =>
      window.__cspViolations.push(`${e.violatedDirective} ${e.blockedURI}`),
    );
  });

  await page.goto('/');
  for (const seed of [11893, 2]) await generateSeed(page, seed);
  const u = makerPage(page);
  await expect(u.seedUsed).toHaveText('2');
  // A pick by difficulty too (a Normal pick from 71 takes 72).
  await fixRandomStart(page, 71);
  await openSection(page, 'Your maze');
  await u.preset('Normal').click();
  await pressGenerate(page);
  await expect(u.seedUsed).toHaveText('72');
  // The 3D views load code of their own, and draw with it.
  await expect(u.drawerPicture).toHaveAccessibleName('3D view of the drawer for seed 72');
  await u.turnDrawer('Turn left').click();
  await showPresent(page);
  await u.turnPresent('Turn present left').click();
  await pickPrinter(page, 'Prusa MK4S');
  const zip = await download(page, u.everything);
  expect(readZip(zip.path).names, 'a print project was made').toContain('Print_project_sparse_seed72_Prusa_MK4S.3mf');
  expect(zip.name).toBe('Gift_Card_Slide_and_Seek_sparse_seed72.zip');
  expect(requests.filter((url) => url.endsWith('.stl')).length, 'the box and bow files were fetched').toBeGreaterThan(0);

  const origin = new URL(baseURL!).origin; // the config always sets baseURL
  expect(requests.length).toBeGreaterThan(0);
  for (const url of requests) expect(new URL(url).origin, url).toBe(origin);
  expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);
  expect(cspErrors).toEqual([]);
});
