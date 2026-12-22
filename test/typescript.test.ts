// The site's own code is written in TypeScript, so the type check sees all of it. Only code that is not the
// site's own keeps its original form: the bundled third-party kernel, test data, and the supplied box files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NOT_OURS = ['site/vendor/', 'test/fixtures/', 'Secret_Present_Box/'];
const JAVASCRIPT = /\.(c|m)?jsx?$/i;

function trackedFiles(): string[] {
  return execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(Boolean);
}

test("the site's own code is written in TypeScript", () => {
  const ours = trackedFiles().filter((file) => !NOT_OURS.some((prefix) => file.startsWith(prefix)));
  const javascript = ours.filter((file) => JAVASCRIPT.test(file));
  assert.deepEqual(javascript, [], `still JavaScript:\n${javascript.join('\n')}`);
  assert.ok(ours.some((file) => file.startsWith('src/') && /\.tsx?$/.test(file)), 'src/ holds TypeScript');
  assert.ok(ours.some((file) => file.startsWith('test/') && file.endsWith('.ts')), 'test/ holds TypeScript');
});
