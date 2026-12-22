// A failed browser test stays failed. A retry would hide a check that fails only sometimes, and with it the
// bug or the unsound test behind it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import config from '../playwright.config.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (file: string) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const filesIn = (dir: string) =>
  fs.readdirSync(path.join(ROOT, dir), { recursive: true, encoding: 'utf8' }).map((f) => path.join(dir, f));

test('a failed browser test is never retried', () => {
  assert.strictEqual(config.retries, 0, 'the Playwright config');
  for (const project of config.projects ?? []) {
    assert.strictEqual(project.retries ?? config.retries, 0, `the ${project.name} project`);
  }
  const specs = filesIn('test/e2e').filter((f) => f.endsWith('.ts'));
  const workflows = filesIn('.github/workflows').filter((f) => /\.ya?ml$/.test(f));
  assert.ok(specs.length > 0 && workflows.length > 0, 'found the browser tests and the CI workflows');
  for (const file of specs) assert.doesNotMatch(read(file), /\bretries\s*:/, file);
  for (const file of ['package.json', ...workflows]) assert.doesNotMatch(read(file), /--retries\b/, file);
});
