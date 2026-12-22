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

/** Words in a name, with the separators a name can use between them. */
const named = (separator: string, ...words: string[]) => new RegExp(`(^|[^a-z0-9])${words.join(separator)}`, 'i');
const FILE = '[._-]';
const NAMES: readonly RegExp[] = [
  named('[\\s._-]*', 'secret', 'box'), // its folder and its test suite
  named('[\\s._-]*', 'secret', 'present', 'box'), // its folder and its product name
  named(FILE, 'maze', 'drawer'), // its generator
  named(FILE, 'stl', 'check', 'py'), // its geometry checks
  named(FILE, 'zr', 'py'), // its renderer
  named(FILE, 'spec', 'md'), // its spec
  ...[
    ['01', 'print', 'ready', 'plates'],
    ['02', 'stl', 'parts'],
    ['03', 'renders', 'and', 'solution'],
    ['04', 'generator', 'and', 'tests'],
    ['05', 'website', 'scope'],
    ['06', 'design', 'source'],
  ].map((words) => named(FILE, ...words)), // its folders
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
