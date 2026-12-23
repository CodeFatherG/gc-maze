// The site's security headers let the page load only what it needs, all from the site itself. A looser policy would
// let injected code run in the Maker's browser or send their maze to another site.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseHeaders } from './support/serve.ts';

const ALLOWED: { 'X-Content-Type-Options': string; 'Content-Security-Policy': Record<string, string[]> } = JSON.parse(
  fs.readFileSync(new URL('./fixtures/security-headers.json', import.meta.url), 'utf8'),
);

test('the security headers allow only what the page needs', () => {
  const text = fs.readFileSync(new URL('../site/_headers', import.meta.url), 'utf8');
  const all = parseHeaders(text).find((r) => r.pattern === '/*');
  assert.ok(all, 'a "/*" rule exists');
  const get = (name: string) => all.headers.find(([n]) => n.toLowerCase() === name.toLowerCase())?.[1];

  assert.equal(get('X-Content-Type-Options'), ALLOWED['X-Content-Type-Options']);

  const csp = get('Content-Security-Policy');
  assert.ok(csp, 'a Content-Security-Policy is set');
  // Kept as a list: a browser obeys the first of two directives with the same name, so every one is checked.
  const directives = csp.split(';').map((d) => d.trim()).filter(Boolean).map((d) => d.split(/\s+/));

  const defaultSrc = directives.find(([name]) => name === 'default-src');
  assert.deepEqual(defaultSrc, ['default-src', "'self'"], "default-src is 'self'");

  const allowed = ALLOWED['Content-Security-Policy'];
  for (const name of Object.keys(allowed)) {
    assert.ok(directives.some(([set]) => set === name), `${name} is set`);
  }
  for (const [name, ...sources] of directives) {
    assert.ok(sources.length > 0, `${name} lists sources`);
    for (const source of sources) {
      assert.ok((allowed[name] ?? ["'self'", "'none'"]).includes(source), `${name} may not allow "${source}"`);
    }
  }
});
