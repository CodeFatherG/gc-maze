// The site's security headers are no looser than those of the page before it moved to React and Material UI,
// recorded in the fixture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseHeaders } from './support/serve.ts';

const BASE: { 'X-Content-Type-Options': string; 'Content-Security-Policy': Record<string, string[]> } = JSON.parse(fs.readFileSync(new URL('./fixtures/csp-8c5f05a.json', import.meta.url), 'utf8'));

test('security headers are no looser than the page before React', () => {
  const text = fs.readFileSync(new URL('../site/_headers', import.meta.url), 'utf8');
  const all = parseHeaders(text).find((r) => r.pattern === '/*');
  assert.ok(all, 'a "/*" rule exists');
  const get = (name: string) => all.headers.find(([n]) => n.toLowerCase() === name.toLowerCase())?.[1];

  assert.equal(get('X-Content-Type-Options'), BASE['X-Content-Type-Options']);

  const csp = get('Content-Security-Policy');
  assert.ok(csp, 'a Content-Security-Policy is set');
  const now = Object.fromEntries(
    csp.split(';').map((d) => d.trim()).filter(Boolean).map((d) => {
      const [name, ...sources] = d.split(/\s+/);
      return [name, sources];
    }),
  );
  for (const [name, sources] of Object.entries(BASE['Content-Security-Policy'])) {
    assert.ok(now[name], `${name} is still set`);
    for (const src of now[name]) {
      assert.ok(sources.includes(src), `${name} allows "${src}", which the page before React did not`);
    }
  }
  for (const [name, sources] of Object.entries(now)) {
    if (name in BASE['Content-Security-Policy']) continue;
    for (const src of sources) {
      assert.ok(["'self'", "'none'"].includes(src), `new directive ${name} allows "${src}"`);
    }
  }
});
