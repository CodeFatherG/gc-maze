// The browser must load the geometry kernel from the site's own copy (site/vendor/manifold/), never from
// another site, so the built worker asks for it beside itself. Builds to a temporary file so it never races
// the static-site test's own build of site/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as esbuild from 'esbuild';
import { pageOptions, workerOptions } from '../../tools/build.ts';

test("the built worker loads the site's own copy of the geometry kernel", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'worker-build-'));
  try {
    const outfile = path.join(dir, 'maze-worker.js');
    await esbuild.build({ ...workerOptions, outfile, minify: false, logLevel: 'silent' });
    const code = fs.readFileSync(outfile, 'utf8');
    assert.match(code, /import\(\s*["']\.\/vendor\/manifold\/manifold\.js["']\s*\)/, 'imports the kernel beside the worker');
    assert.doesNotMatch(code, /manifold-3d/, 'never asks for the npm package by name');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('only the worker carries the code that counts routes', async () => {
  // Building the route tables takes long enough to freeze the page, so the page must have no way to do it.
  const bytesOf = async (options: esbuild.BuildOptions) => {
    const { metafile } = await esbuild.build({ ...options, write: false, metafile: true, logLevel: 'silent' });
    return Object.values(metafile!.outputs).reduce((n, out) => n + (out.inputs['src/domain/maze-design/routes.ts']?.bytesInOutput ?? 0), 0);
  };
  assert.ok((await bytesOf(workerOptions)) > 0, 'the worker has it');
  assert.equal(await bytesOf(pageOptions), 0, 'the page does not');
});
