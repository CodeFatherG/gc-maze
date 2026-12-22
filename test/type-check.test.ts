// The type check stops a change that passes the wrong kind of value between parts of the site before it is
// merged, so a mistake there never reaches the Maker as a wrong print. Each probe below is a tiny file that
// uses the site's code once correctly and once with one wrong value: the correct one must pass, so a missing
// compiler can never make the wrong one look rejected, and the wrong one must fail inside the probe itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TSC = path.join(ROOT, 'node_modules', '.bin', 'tsc');
const PROBES = path.join(ROOT, 'node_modules', '.cache', 'type-probe');

interface Check {
  status: number | null;
  output: string;
}

function tsc(args: string[]): Check {
  const run = spawnSync(TSC, args, { cwd: ROOT, encoding: 'utf8' });
  return { status: run.status, output: `${run.stdout ?? ''}${run.stderr ?? ''}${run.error ? String(run.error) : ''}` };
}

/** Type-check one probe file with the project's settings and nothing else as input. */
function checkProbe(name: string, source: string): Check {
  fs.mkdirSync(PROBES, { recursive: true });
  const dir = fs.mkdtempSync(path.join(PROBES, `${name}-`));
  try {
    fs.writeFileSync(path.join(dir, 'probe.ts'), source);
    fs.writeFileSync(
      path.join(dir, 'tsconfig.json'),
      JSON.stringify({ extends: path.join(ROOT, 'tsconfig.json'), include: [], files: ['probe.ts'] }),
    );
    return tsc(['-p', dir]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function assertRejected(name: string, right: string, wrong: string): void {
  const passed = checkProbe(`${name}-right`, right);
  assert.equal(passed.status, 0, `the correct use type-checks:\n${passed.output}`);
  const failed = checkProbe(`${name}-wrong`, wrong);
  assert.notEqual(failed.status, 0, 'the wrong use fails the type check');
  assert.match(failed.output, /probe\.ts\(\d+,\d+\): error TS\d+/, `the error points at the wrong use:\n${failed.output}`);
}

const from = (file: string) => JSON.stringify(path.join(ROOT, file));

test("the type check passes on the site's code", () => {
  const run = tsc(['-p', '.']);
  assert.equal(run.status, 0, `type errors:\n${run.output}`);
});

test('the type check rejects a seed given to the maze as text', () => {
  const head = `import { requestMaze } from ${from('src/maze/maze.ts')};\n`;
  assertRejected(
    'maze-seed',
    `${head}requestMaze({ seed: 70, search: false });\n`,
    `${head}requestMaze({ seed: '70', search: false });\n`,
  );
});

test('the type check rejects a seed sent to the maze worker as text', () => {
  const head = `import { postRun } from ${from('src/worker/protocol.ts')};\ndeclare const worker: Worker;\n`;
  assertRejected(
    'worker-seed',
    `${head}postRun(worker, { seed: 70, search: true });\n`,
    `${head}postRun(worker, { seed: '70', search: true });\n`,
  );
});

test('only an accepted maze can be made into a drawer', () => {
  const head =
    `import type { ManifoldToplevel } from 'manifold-3d';\n` +
    `import { requestMaze } from ${from('src/maze/maze.ts')};\n` +
    `import { makeDrawer } from ${from('src/drawer/make-drawer.ts')};\n` +
    `declare const M: ManifoldToplevel;\n` +
    `const outcome = requestMaze({ seed: 70, search: true });\n`;
  assertRejected(
    'accepted-maze',
    `${head}if (outcome.kind === 'accepted') makeDrawer(M, outcome.maze);\n`,
    `${head}makeDrawer(M, outcome.maze);\n`,
  );
});

test('the page and the maze worker talk only through the typed messages', () => {
  const walk = (dir: string): string[] =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)]);
  const typed = path.join(ROOT, 'src', 'worker', 'protocol.ts');
  const direct = walk(path.join(ROOT, 'src'))
    .filter((file) => file !== typed)
    .filter((file) => /\bpostMessage\s*\(|\bonmessage\b/.test(fs.readFileSync(file, 'utf8')))
    .map((file) => path.relative(ROOT, file));
  assert.deepEqual(direct, [], `these send or receive worker messages directly:\n${direct.join('\n')}`);
});

test('every proposed change runs the type check', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const scripts: Record<string, string | undefined> = pkg.scripts ?? {};
  assert.match(scripts.typecheck ?? '', /\btsc\b/, 'a typecheck script runs tsc');
  assert.match(scripts.test ?? '', /\bnpm run typecheck\b/, 'npm test runs the type check');

  const ci = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'ci.yml'), 'utf8');
  assert.match(ci, /^\s+push:/m, 'CI runs on every push');
  assert.match(ci, /^\s+pull_request:/m, 'CI runs on every pull request');
  assert.match(ci, /^\s*-\s*run:\s*npm test\s*$/m, 'CI runs npm test');
});

test('the build names a Node version that can run TypeScript', () => {
  const file = path.join(ROOT, '.node-version');
  assert.ok(fs.existsSync(file), 'a .node-version file names the Node the build needs');
  const match = /^v?(\d+)\.(\d+)/.exec(fs.readFileSync(file, 'utf8').trim());
  assert.ok(match, '.node-version holds a version number');
  const [major, minor] = [Number(match[1]), Number(match[2])];
  assert.ok(major > 22 || (major === 22 && minor >= 18), `Node ${match[0]} runs TypeScript files (needs 22.18 or later)`);

  const ci = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'ci.yml'), 'utf8');
  assert.match(ci, /node-version-file:\s*\.node-version/, 'CI uses the same Node version');
});
