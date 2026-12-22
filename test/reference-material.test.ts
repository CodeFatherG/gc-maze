// Reference material (the box designer's original generator, checks, spec and parts that seeded this repo) lives in
// reference/, outside git, and will be deleted once it is no longer needed. So it can never be committed, and no
// committed file may name it: a name would point at something a clone doesn't have and soon nothing has.
// The names are written below as separate words, so this file doesn't name the material itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const git = (...args: string[]) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' });

/** Its product name in any case and spacing: these words can't be confused with the project's own. */
const spoken = (...words: string[]) => new RegExp(`(^|[^a-z0-9])${words.join('[\\s._-]*')}`, 'i');
/**
 * One of its file or folder names exactly as spelled, given as the parts around each separator, so a project file
 * such as maze-drawer.tsx or layout.spec.md is not mistaken for it.
 */
const spelled = (separator: string, ...parts: string[]) =>
  new RegExp(`(^|[^A-Za-z0-9])${parts.map((p) => p.replace('.', '\\.')).join(separator)}($|[^A-Za-z0-9])`);
const NAMES: readonly RegExp[] = [
  spoken('secret', 'box'), // its folder and its test suite
  spoken('secret', 'present', 'box'), // its folder and its product name
  spelled('_', 'maze', 'drawer'), // its generator
  spelled('_', 'stl', 'check.py'), // its geometry checks
  spelled('.', 'zr', 'py'), // its renderer
  spelled('.', 'SPEC', 'md'), // its spec
  ...[
    ['01', 'Print', 'ready', 'plates'],
    ['02', 'STL', 'parts'],
    ['03', 'Renders', 'and', 'solution'],
    ['04', 'Generator', 'and', 'tests'],
    ['05', 'Website', 'scope'],
    ['06', 'Design', 'source'],
  ].map((parts) => spelled('_', ...parts)), // its folders
];

test('files placed under reference/ are ignored by git', () => {
  const check = spawnSync('git', ['check-ignore', '--no-index', '-q', 'reference/any/file.txt'], { cwd: ROOT });
  assert.equal(check.status, 0, 'reference/ is git-ignored');
});

test('no reference material is tracked', () => {
  assert.deepEqual(git('ls-files', '-z', '--', 'reference').split('\0').filter(Boolean), []);
});

test('no committed file names the reference material', () => {
  const naming: string[] = [];
  for (const file of git('ls-files', '-z').split('\0').filter(Boolean)) {
    const full = path.join(ROOT, file);
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) continue;
    const content = fs.readFileSync(full, 'latin1'); // text or binary alike
    const names = NAMES.filter((name) => name.test(content)).map(String);
    if (names.length) naming.push(`${file}: ${names.join(', ')}`);
  }
  assert.deepEqual(naming, [], `these files name the reference material:\n${naming.join('\n')}`);
});
