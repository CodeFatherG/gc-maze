// AC-11: the site makes no requests to any other site.
import { test, expect } from '@playwright/test';

test('the page only requests its own origin', async ({ page, context, baseURL }) => {
  const requests = [];
  context.on('request', (req) => requests.push(req.url()));
  const cspErrors = [];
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
  const search = page.getByLabel('If too easy, find the next seed that passes');
  const generate = page.getByRole('button', { name: 'Generate' });

  for (const [value, on] of [['11893', false], ['2', false], ['2', true]]) {
    await seed.fill(value);
    await search.setChecked(on);
    await generate.click();
    await expect(generate).toBeEnabled();
  }
  await expect(page.getByTestId('seed-used')).toHaveText('70');

  const origin = new URL(baseURL).origin;
  expect(requests.length).toBeGreaterThan(0);
  for (const url of requests) expect(new URL(url).origin, url).toBe(origin);
  expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);
  expect(cspErrors).toEqual([]);
});
