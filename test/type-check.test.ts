// The type check stops a change that passes the wrong kind of value between parts of the site before it is
// merged, so a mistake there never reaches the Maker as a wrong print. It also checks each part of the code
// against what the place it runs offers: the page against a browser page, the maze worker against a browser
// worker, and the tests and tools against Node. So page code that reaches for a Node-only helper, or worker
// code that reaches for something only the page has, fails before merge instead of breaking in the Maker's
// browser. Each probe below is a tiny file that uses the site's code once correctly and once with one wrong
// use: the correct one must pass, so a missing compiler can never make the wrong one look rejected, and the
// wrong one must fail inside the probe itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { workerOptions } from '../tools/build.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TSC = path.join(ROOT, 'node_modules', '.bin', 'tsc');
const PROBES = path.join(ROOT, 'node_modules', '.cache', 'type-probe');

// The three checks: what the page, the maze worker, and the tests and tools may each use.
const PAGE = 'src/tsconfig.json';
const WORKER = 'src/infrastructure/maker-session/worker/tsconfig.json';
const NODE = 'tsconfig.json';
const BROWSER = [
  { where: 'page', project: PAGE },
  { where: 'worker', project: WORKER },
];

interface Check {
  status: number | null;
  output: string;
}

function tsc(args: string[]): Check {
  const run = spawnSync(TSC, args, { cwd: ROOT, encoding: 'utf8' });
  return { status: run.status, output: `${run.stdout ?? ''}${run.stderr ?? ''}${run.error ? String(run.error) : ''}` };
}

/** Type-check one probe file with one check's settings (the Node check unless named) and nothing else as input. */
function checkProbe(name: string, source: string, project: string = NODE): Check {
  fs.mkdirSync(PROBES, { recursive: true });
  const dir = fs.mkdtempSync(path.join(PROBES, `${name}-`));
  try {
    fs.writeFileSync(path.join(dir, 'probe.ts'), source);
    fs.writeFileSync(
      path.join(dir, 'tsconfig.json'),
      // noEmit is repeated here so a probe can never write files beside the site's code, even when the
      // settings it extends are missing.
      JSON.stringify({ extends: path.join(ROOT, project), compilerOptions: { noEmit: true }, include: [], files: ['probe.ts'] }),
    );
    return tsc(['-p', dir]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * The right probe passes and the wrong one fails inside the probe. With `feature`, the error must also name the
 * feature the wrong probe reaches for, so an unrelated mistake in the probe can never pass as its rejection.
 */
function assertRejected(name: string, right: string, wrong: string, project: string = NODE, feature?: string): void {
  const passed = checkProbe(`${name}-right`, right, project);
  assert.equal(passed.status, 0, `the correct use type-checks:\n${passed.output}`);
  const failed = checkProbe(`${name}-wrong`, wrong, project);
  assert.notEqual(failed.status, 0, 'the wrong use fails the type check');
  assert.match(failed.output, /probe\.ts\(\d+,\d+\): error TS\d+/, `the error points at the wrong use:\n${failed.output}`);
  if (feature) {
    const named = new RegExp(`probe\\.ts\\(\\d+,\\d+\\): error TS\\d+:[^\\n]*'${feature}'`);
    assert.match(failed.output, named, `the error names ${feature}:\n${failed.output}`);
  }
}

/** Every file under dir, as paths relative to the repository. */
function filesIn(dir: string): string[] {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? filesIn(path.join(dir, entry.name)) : [path.join(dir, entry.name)]);
}

/** The files a check reads, as paths relative to the repository (libraries and type packages included). */
function checkedFiles(projectDir: string): string[] {
  const run = tsc(['-p', projectDir, '--listFilesOnly']);
  assert.equal(run.status, 0, `the ${projectDir} check runs:\n${run.output}`);
  return run.output.split('\n').map((line) => line.trim()).filter(Boolean).map((file) => path.relative(ROOT, file));
}

const fromNodeTypes = (file: string) => file.includes('node_modules/@types/node/');

const from = (file: string) => JSON.stringify(path.join(ROOT, file));

test("the type check passes on the site's code", () => {
  for (const projectDir of ['src', 'src/infrastructure/maker-session/worker', '.']) {
    const run = tsc(['-p', projectDir]);
    assert.equal(run.status, 0, `type errors in the ${projectDir} check:\n${run.output}`);
  }
});

test("page and worker code cannot use Node's globals", () => {
  for (const { where, project } of BROWSER) {
    assertRejected(
      `${where}-buffer`,
      `export const bytes: Uint8Array = new TextEncoder().encode('gift');\n`,
      `export const bytes: Uint8Array = Buffer.from('gift');\n`,
      project,
      'Buffer',
    );
    assertRejected(
      `${where}-process`,
      `export const mode: string = 'production';\n`,
      `export const mode: string = process.env.NODE_ENV ?? 'production';\n`,
      project,
      'process',
    );
  }
});

test("page and worker code cannot load Node's built-in modules", () => {
  for (const { where, project } of BROWSER) {
    for (const module of ['node:fs', 'fs']) {
      assertRejected(
        `${where}-${module.replace(':', '-')}`,
        `export const text: string = new TextDecoder().decode(new Uint8Array(0));\n`,
        `import { readFileSync } from '${module}';\nexport const text: string = readFileSync('seed.txt', 'utf8');\n`,
        project,
        module,
      );
    }
  }
});

test('code the maze worker loads cannot use page-only features', () => {
  const head =
    `import { requestMaze } from ${from('src/domain/maze-design/maze.ts')};\n` +
    `import { serveRuns } from ${from('src/infrastructure/maker-session/worker/protocol.ts')};\n` +
    `serveRuns(() => {});\n` +
    `export const kind: string = requestMaze({ by: 'seed', seed: 70 }).kind;\n`;
  assertRejected(
    'worker-document',
    `${head}export const canvas = new OffscreenCanvas(1, 1).getContext('2d');\n`,
    `${head}export const canvas = document.createElement('canvas').getContext('2d');\n`,
    WORKER,
    'document',
  );
  assertRejected(
    'worker-window',
    `${head}export const started: number = performance.now();\n`,
    `${head}export const started: number = Number(window.localStorage.getItem('started'));\n`,
    WORKER,
    'window',
  );
});

test("tests and tools can still use Node's features", () => {
  const run = checkProbe(
    'node-features',
    `import { existsSync } from 'node:fs';\n` +
      `export const here: boolean = existsSync(process.cwd());\n` +
      `export const size: number = Buffer.byteLength('gift');\n`,
    NODE,
  );
  assert.equal(run.status, 0, `Node's features type-check in tests and tools:\n${run.output}`);
});

test("the page check covers every file in src and nothing else, without Node's types", () => {
  const listed = checkedFiles('src');
  const ours = listed.filter((file) => !file.includes('node_modules/')).sort();
  const expected = filesIn('src').filter((file) => /\.tsx?$/.test(file)).sort();
  assert.deepEqual(ours, expected, 'the page check reads exactly the TypeScript files in src');
  assert.deepEqual(listed.filter(fromNodeTypes), [], "the page check never loads Node's types");
});

test('the worker check covers every file the built worker loads', async () => {
  const build = await esbuild.build({ ...workerOptions, absWorkingDir: ROOT, write: false, metafile: true, logLevel: 'silent' });
  assert.ok(build.metafile, 'the build reports what it bundled');
  const bundled = Object.keys(build.metafile.inputs).filter((file) => file.startsWith('src/')).sort();
  assert.ok(bundled.includes('src/infrastructure/maker-session/worker/maze-worker.ts'), 'the worker bundle starts from the maze worker');
  const listed = checkedFiles('src/infrastructure/maker-session/worker');
  const unchecked = bundled.filter((file) => !listed.includes(file));
  assert.deepEqual(unchecked, [], 'every file the worker loads is checked with the worker rules');
  assert.deepEqual(listed.filter(fromNodeTypes), [], "the worker check never loads Node's types");
});

test('the type check rejects a seed given to the maze as text', () => {
  const head = `import { requestMaze } from ${from('src/domain/maze-design/maze.ts')};\n`;
  assertRejected(
    'maze-seed',
    `${head}requestMaze({ by: 'seed', seed: 70 });\n`,
    `${head}requestMaze({ by: 'seed', seed: '70' });\n`,
  );
});

test('the type check rejects a seed sent to the maze worker as text', () => {
  const head = `import { postRun } from ${from('src/infrastructure/maker-session/worker/protocol.ts')};\ndeclare const worker: Worker;\n`;
  assertRejected(
    'worker-seed',
    `${head}postRun(worker, { by: 'seed', seed: 70 });\n`,
    `${head}postRun(worker, { by: 'seed', seed: '70' });\n`,
  );
});

test('the page must say how the maze is to be picked', () => {
  const head = `import { postRun } from ${from('src/infrastructure/maker-session/worker/protocol.ts')};\ndeclare const worker: Worker;\n`;
  assertRejected(
    'worker-request-kind',
    `${head}postRun(worker, { by: 'difficulty', start: 70, difficulty: { moves: 45, pushes: 5, meaning: 'close' } });\n`,
    `${head}postRun(worker, { seed: 70 });\n`,
  );
});

test('only an accepted maze can be made into a drawer', () => {
  const head =
    `import type { ManifoldToplevel } from 'manifold-3d';\n` +
    `import { requestMaze } from ${from('src/domain/maze-design/maze.ts')};\n` +
    `import { makeDrawer } from ${from('src/domain/drawer-production/make-drawer.ts')};\n` +
    `declare const M: ManifoldToplevel;\n` +
    `const outcome = requestMaze({ by: 'seed', seed: 70 });\n`;
  assertRejected(
    'accepted-maze',
    `${head}if (outcome.kind === 'accepted') makeDrawer(M, outcome.maze);\n`,
    `${head}makeDrawer(M, outcome.maze);\n`,
  );
});

test('the page and the maze worker talk only through the typed messages', () => {
  const typed = path.join('src', 'infrastructure', 'maker-session', 'worker', 'protocol.ts');
  const direct = filesIn('src')
    .filter((file) => file !== typed)
    .filter((file) => /\bpostMessage\s*\(|\bonmessage\b/.test(fs.readFileSync(path.join(ROOT, file), 'utf8')));
  assert.deepEqual(direct, [], `these send or receive worker messages directly:\n${direct.join('\n')}`);
});

test('every proposed change runs the type check', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const scripts: Record<string, string | undefined> = pkg.scripts ?? {};
  assert.match(scripts.typecheck ?? '', /\btsc\b/, 'a typecheck script runs tsc');
  const steps = (scripts.typecheck ?? '').split('&&').map((step) => step.trim());
  assert.ok(steps.every((step) => /^tsc -p \S+$/.test(step)), `each step checks one project, and any failure stops it: ${scripts.typecheck}`);
  assert.deepEqual(
    steps.map((step) => step.split(' ')[2]).sort(),
    ['.', 'src', 'src/infrastructure/maker-session/worker'],
    'the type check covers the page, the maze worker, and the tests and tools',
  );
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
