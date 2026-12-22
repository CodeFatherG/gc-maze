// The site's headers restrict every resource to the site's own origin, so nothing loads from another site.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseHeaders } from './support/serve.ts';

test("site headers restrict every resource to the site's own origin", () => {
  const text = fs.readFileSync(new URL('../site/_headers', import.meta.url), 'utf8');
  const all = parseHeaders(text).find((r) => r.pattern === '/*');
  assert.ok(all, 'a "/*" rule exists');
  const get = (name: string) =>
    all.headers.find(([n]) => n.toLowerCase() === name.toLowerCase())?.[1];

  assert.equal(get('X-Content-Type-Options'), 'nosniff');

  const csp = get('Content-Security-Policy');
  assert.ok(csp, 'a Content-Security-Policy is set');
  const directives = csp
    .split(';')
    .map((d) => d.trim())
    .filter(Boolean)
    .map((d) => d.split(/\s+/));
  const defaultSrc = directives.find(([name]) => name === 'default-src');
  assert.deepEqual(defaultSrc, ['default-src', "'self'"], "default-src is 'self'");

  for (const [name, ...sources] of directives) {
    assert.ok(sources.length > 0, `${name} lists sources`);
    for (const src of sources) {
      const ok = /^'[a-z-]+'$/.test(src) || src === 'blob:' || src === 'data:';
      assert.ok(ok, `${name} allows only the site itself, not "${src}"`);
    }
  }
});
