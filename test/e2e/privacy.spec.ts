// The site makes no requests to any other site, so nothing about the Maker leaves the device.
import { test, expect } from '@playwright/test';
import { fixRandomStart } from '../support/random-start.ts';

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
  const seed = page.getByLabel('Seed', { exact: true });
  const generate = page.getByRole('button', { name: 'Generate' });

  for (const value of ['11893', '2']) {
    await seed.fill(value);
    await generate.click();
    await expect(generate).toBeEnabled();
  }
  await expect(page.getByTestId('seed-used')).toHaveText('2');
  // A pick by difficulty too (a Normal pick from 70 takes 70).
  await fixRandomStart(page, 70);
  await page.getByRole('group', { name: 'Difficulty' }).getByRole('button', { name: 'Normal', exact: true }).click();
  await generate.click();
  await expect(generate).toBeEnabled();
  await expect(page.getByTestId('seed-used')).toHaveText('70');

  const origin = new URL(baseURL!).origin; // the config always sets baseURL
  expect(requests.length).toBeGreaterThan(0);
  for (const url of requests) expect(new URL(url).origin, url).toBe(origin);
  expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);
  expect(cspErrors).toEqual([]);
});
