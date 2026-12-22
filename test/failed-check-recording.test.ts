// A browser check that fails only sometimes can't be fixed without seeing what the page was doing, so every
// failed check keeps a recording (a Playwright trace), and CI keeps it with the results it uploads after a
// failed run. Passing checks keep no file, though recording adds a little time to every check.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import config from '../playwright.config.ts';

const ROOT = path.resolve(import.meta.dirname, '..');

test('a failed browser check keeps a recording, and CI uploads it', () => {
  assert.strictEqual(config.use?.trace, 'retain-on-failure', 'the Playwright config');
  for (const project of config.projects ?? []) {
    assert.strictEqual(project.use?.trace ?? config.use.trace, 'retain-on-failure', `the ${project.name} project`);
  }
  // Recordings land in test-results/, the folder CI uploads.
  assert.strictEqual(path.resolve(ROOT, config.outputDir ?? 'test-results'), path.join(ROOT, 'test-results'));

  const ci = fs.readFileSync(path.join(ROOT, '.github/workflows/ci.yml'), 'utf8');
  const upload = ci.slice(ci.indexOf('actions/upload-artifact'));
  assert.ok(ci.includes('actions/upload-artifact'), 'CI uploads the results');
  assert.match(upload, /if:\s*failure\(\)/, 'after a failed run');
  assert.match(upload, /^\s*test-results\/\s*$/m, 'including test-results/');
});
