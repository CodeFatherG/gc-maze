// The site serves its own copy of the geometry kernel; it must be the exact pinned npm release.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const pkg = JSON.parse(fs.readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
const installed = JSON.parse(
  fs.readFileSync(new URL('../../node_modules/manifold-3d/package.json', import.meta.url), 'utf8'),
);

test('the pinned manifold-3d version is the one installed', () => {
  assert.equal(pkg.dependencies['manifold-3d'], installed.version);
});

for (const file of ['manifold.js', 'manifold.wasm', 'LICENSE']) {
  test(`site/vendor/manifold/${file} is the npm release's file`, () => {
    const vendored = fs.readFileSync(new URL(`../../site/vendor/manifold/${file}`, import.meta.url));
    const original = fs.readFileSync(new URL(`../../node_modules/manifold-3d/${file}`, import.meta.url));
    assert.ok(vendored.equals(original), `${file} differs from node_modules/manifold-3d`);
  });
}
