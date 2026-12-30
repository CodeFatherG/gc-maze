// The browser must load the geometry kernel from the site's own copy (site/vendor/manifold/), never from
// another site, so the built worker asks for it beside itself. Builds to a temporary file so it never races
// the static-site test's own build of site/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as esbuild from 'esbuild';
import { drawerSceneOptions, giftTagWorkerOptions, pageOptions, projectWorkerOptions, workerOptions } from '../../tools/build.ts';

for (const [name, options] of [['maze', workerOptions], ['gift tag', giftTagWorkerOptions]] as const) {
  test(`the built ${name} worker loads the site's own copy of the geometry kernel`, async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'worker-build-'));
    try {
      const outfile = path.join(dir, 'worker.js');
      await esbuild.build({ ...options, outfile, minify: false, logLevel: 'silent' });
      const code = fs.readFileSync(outfile, 'utf8');
      assert.match(code, /import\(\s*["']\.\/vendor\/manifold\/manifold\.js["']\s*\)/, 'imports the kernel beside the worker');
      assert.doesNotMatch(code, /manifold-3d/, 'never asks for the npm package by name');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
}

/** The source files whose code ends up in a built script. */
async function inputsOf(options: esbuild.BuildOptions): Promise<string[]> {
  const { metafile } = await esbuild.build({ ...options, write: false, metafile: true, logLevel: 'silent' });
  return Object.values(metafile!.outputs).flatMap((out) =>
    Object.entries(out.inputs).filter(([, { bytesInOutput }]) => bytesInOutput > 0).map(([input]) => input));
}

test('only the worker carries the code that grows and measures mazes', async () => {
  // Some seeds take thousands of tries, long enough to freeze the page, so the page must have no way to make a maze.
  const [worker, page] = [await inputsOf(workerOptions), await inputsOf(pageOptions)];
  for (const file of ['src/domain/maze-design/grow.ts', 'src/domain/maze-design/measure.ts']) {
    assert.ok(worker.includes(file), `the worker has ${file}`);
    assert.ok(!page.includes(file), `the page does not have ${file}`);
  }
});

test('only the project worker carries the code that lays out plates and writes the print project', async () => {
  // Few Makers want a project, so nobody else waits for its code, and making one never holds up the page.
  const [worker, page] = [await inputsOf(projectWorkerOptions), await inputsOf(pageOptions)];
  for (const file of ['src/domain/print-kit/plates.ts', 'src/infrastructure/maker-session/three-mf.ts', 'src/infrastructure/maker-session/read-stl.ts']) {
    assert.ok(worker.includes(file), `the worker has ${file}`);
    assert.ok(!page.includes(file), `the page does not have ${file}`);
  }
  assert.ok(!worker.includes('src/domain/print-kit/printer-list.ts'), 'the page sends the printer, so the worker needs no list');
});

test('only the gift tag worker carries the letters and the code that engraves them', async () => {
  // The letters are big, and most Makers never put a name on a tag.
  const [worker, page] = [await inputsOf(giftTagWorkerOptions), await inputsOf(pageOptions)];
  for (const file of ['src/domain/print-kit/tag-letters.ts', 'src/domain/print-kit/engrave-tag.ts']) {
    assert.ok(worker.includes(file), `the worker has ${file}`);
    for (const other of [page, await inputsOf(workerOptions), await inputsOf(projectWorkerOptions)]) assert.ok(!other.includes(file), `no other script has ${file}`);
  }
});

test('the script every Maker loads has no 3D code', async () => {
  // The 3D view is bigger than the rest of the page, so opening the page must not wait for it.
  const build = async (options: esbuild.BuildOptions) => {
    const { metafile } = await esbuild.build({ ...options, write: false, metafile: true, logLevel: 'silent' });
    const outputs = Object.values(metafile!.outputs);
    return {
      files: Object.keys(metafile!.outputs),
      has3d: outputs.some((out) => Object.keys(out.inputs).some((input) => input.startsWith('node_modules/three/'))),
      asksFor: outputs.flatMap((out) => out.imports.map(({ path: file, kind }) => `${kind} ${file}`)),
    };
  };
  const page = await build(pageOptions);
  assert.deepEqual(page.files, ['site/build/app.js'], 'one script opens the page');
  assert.equal(page.has3d, false);
  assert.deepEqual(page.asksFor, ['dynamic-import ./drawer-scene.js'], 'the 3D code only when asked, from beside the page script');

  const view = await build(drawerSceneOptions);
  assert.deepEqual(view.files, ['site/build/drawer-scene.js']);
  assert.equal(view.has3d, true);
  assert.deepEqual(view.asksFor, [], 'it needs no other file');
});
