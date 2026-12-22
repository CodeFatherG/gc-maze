// Issue #17: the site is still a static site. `npm run build` writes the page into site/ as plain files a
// static host serves as they are, with no server code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = path.join(ROOT, 'site');
const STATIC = new Set(['.html', '.js', '.css', '.png', '.stl', '.json', '.svg', '.txt', '.wasm']);
// Licence texts that ship beside vendored code (#4's geometry engine) have no extension. (Amended 2026-12-22.)
const LICENCE = /^(LICENSE|LICENCE|NOTICE|COPYING)$/;

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
}

test('npm run build makes a static site in site/', () => {
  const build = spawnSync('npm', ['run', 'build'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(build.status, 0, `npm run build failed:\n${build.stdout}\n${build.stderr}`);

  for (const file of walk(SITE)) {
    const rel = path.relative(SITE, file);
    if (rel === '_headers' || LICENCE.test(path.basename(file))) continue;
    assert.ok(STATIC.has(path.extname(file).toLowerCase()), `${rel} is a plain static file`);
  }
  for (const server of ['functions', 'site/functions', 'site/_worker.js', 'site/_routes.json', 'site/_redirects']) {
    assert.ok(!fs.existsSync(path.join(ROOT, server)), `no server code: ${server}`);
  }

  const html = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(scripts.length > 0, 'the page loads a script');
  for (const src of scripts) {
    assert.ok(!/^[a-z]+:|^\/\//i.test(src), `${src} comes from the site itself`);
    const file = path.join(SITE, src.replace(/^\//, ''));
    assert.ok(fs.existsSync(file) && fs.statSync(file).size > 0, `${src} exists and is not empty`);
  }
  assert.ok(fs.existsSync(path.join(SITE, 'maze-worker.js')), 'the maze worker is served');
});
