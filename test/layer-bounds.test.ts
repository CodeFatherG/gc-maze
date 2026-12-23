// The site's code is laid out by layer (domain, application, infrastructure, presentation) and, inside each layer, by
// the domain contexts of the context map (docs/domain/context-map.md). A contributor can then tell from where code
// lives which context owns a rule, and change one context without editing another. The layer check stops a change
// that reaches across those bounds before it is merged. Each probe below is a tiny set of files: the allowed form must
// pass, so a check that refuses everything can never look right, and the forbidden form must be refused, naming the
// file, the import and the rule it breaks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkLayers, checkSite } from '../tools/check-layers.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** What the check says about one file importing `from` (written as in the source), given the other files exist. */
function check(file: string, source: string, others: string[] = []) {
  const files: Record<string, string> = { [file]: source };
  for (const other of others) files[other] = '';
  return checkLayers(files);
}

/** The import is allowed: the check finds nothing. */
function assertAllowed(file: string, source: string, others: string[] = []): void {
  assert.deepEqual(check(file, source, others), [], `${file} may use:\n${source}`);
}

/** The import is refused once, naming the file, the import as written and a rule matching `rule`. */
function assertRefused(file: string, source: string, specifier: string, rule: RegExp, others: string[] = []): void {
  const found = check(file, source, others);
  assert.equal(found.length, 1, `${file} may not use:\n${source}\nfound: ${JSON.stringify(found)}`);
  assert.equal(found[0].file, file, 'the refusal names the file');
  assert.equal(found[0].imports, specifier, 'the refusal names the import as written');
  assert.match(found[0].rule, rule, 'the refusal says which rule is broken');
}

test("the site's code keeps to its layers and contexts", () => {
  const found = checkSite(path.join(ROOT, 'src'));
  assert.deepEqual(found, [], found.map((v) => `${v.file}: ${v.imports} (${v.rule})`).join('\n'));
});

test("another context's code is reached only through its public face", () => {
  const file = 'domain/solution-guide/solution.ts';
  const others = ['domain/maze-design/grid.ts', 'domain/maze-design/index.ts'];
  assertRefused(file, "import { COLS } from '../maze-design/grid.ts';", '../maze-design/grid.ts', /public face|index/i, others);
  assertAllowed(file, "import { COLS } from '../maze-design/index.ts';", others);
  // Inside one context and layer, any file may use any other.
  assertAllowed('domain/maze-design/maze.ts', "import { COLS } from './grid.ts';", others);
});

test('a context uses another only where the context map says so', () => {
  const others = [
    'domain/maze-design/index.ts', 'domain/drawer-production/index.ts', 'domain/solution-guide/index.ts',
    'domain/print-kit/index.ts', 'domain/maker-session/index.ts',
  ];
  assertRefused(
    'domain/drawer-production/drawer.ts', "import type { SheetLayout } from '../solution-guide/index.ts';",
    '../solution-guide/index.ts', /context map/i, others,
  );
  assertAllowed('domain/drawer-production/drawer.ts', "import type { Cell } from '../maze-design/index.ts';", others);
  assertRefused(
    'domain/maze-design/maze.ts', "import { LABEL_STYLES } from '../drawer-production/index.ts';",
    '../drawer-production/index.ts', /context map/i, others,
  );
  assertRefused(
    'domain/print-kit/print-kit.ts', "import { bundleFileName } from '../maker-session/index.ts';",
    '../maker-session/index.ts', /context map/i, others,
  );
  for (const context of ['maze-design', 'drawer-production', 'solution-guide', 'print-kit']) {
    assertAllowed('domain/maker-session/session.ts', `import * as other from '../${context}/index.ts';`, others);
  }
});

test('domain rules depend on no other layer', () => {
  const others = ['infrastructure/maze-design/index.ts', 'application/maze-design/index.ts', 'presentation/App.tsx'];
  for (const specifier of ['../../infrastructure/maze-design/index.ts', '../../application/maze-design/index.ts', '../../presentation/App.tsx']) {
    assertRefused('domain/maze-design/maze.ts', `import x from '${specifier}';`, specifier, /layer/i, others);
  }
});

test('infrastructure serves only its own context', () => {
  const others = [
    'infrastructure/drawer-production/index.ts', 'application/maker-session/index.ts', 'application/maker-session/run.ts',
    'domain/maker-session/index.ts',
  ];
  assertRefused(
    'infrastructure/maker-session/zip.ts', "import { loadEngine } from '../drawer-production/index.ts';",
    '../drawer-production/index.ts', /infrastructure|own context|layer/i, others,
  );
  assertAllowed('infrastructure/maker-session/worker/maze-worker.ts', "import { runMaze } from '../../../application/maker-session/run.ts';", others);
  assertAllowed('infrastructure/maker-session/worker/protocol.ts', "import type { RunOutcome } from '../../../domain/maker-session/index.ts';", others);
  assertRefused(
    'infrastructure/solution-guide/paint.ts', "import { runMaze } from '../../application/maker-session/index.ts';",
    '../../application/maker-session/index.ts', /infrastructure|own context|layer/i, others,
  );
});

test('the page reaches the core only through Maker Session and the Print Kit', () => {
  const others = [
    'domain/drawer-production/index.ts', 'domain/maker-session/index.ts', 'domain/print-kit/index.ts',
    'application/maker-session/index.ts', 'infrastructure/maker-session/index.ts', 'presentation/components/Fold.tsx',
  ];
  assertRefused(
    'presentation/App.tsx', "import { LABEL_STYLES } from '../domain/drawer-production/index.ts';",
    '../domain/drawer-production/index.ts', /Maker Session|page/i, others,
  );
  for (const specifier of [
    '../domain/maker-session/index.ts', '../domain/print-kit/index.ts', '../application/maker-session/index.ts',
    '../infrastructure/maker-session/index.ts', './components/Fold.tsx',
  ]) {
    assertAllowed('presentation/App.tsx', `import x from '${specifier}';`, others);
  }
});

test('only the page uses React and Material UI, and only Drawer Production the geometry kernel', () => {
  assertRefused('application/maker-session/run.ts', "import { useState } from 'react';", 'react', /React|Material UI|page/i);
  assertRefused('domain/maker-session/session.ts', "import Box from '@mui/material/Box';", '@mui/material/Box', /React|Material UI|page/i);
  assertAllowed('presentation/components/Fold.tsx', "import Box from '@mui/material/Box';\nimport { useState } from 'react';");
  assertRefused('domain/solution-guide/sheet.ts', "import type { Manifold } from 'manifold-3d';", 'manifold-3d', /kernel|manifold|Drawer Production/i);
  assertAllowed('domain/drawer-production/drawer.ts', "import type { Manifold } from 'manifold-3d';");
  assertAllowed('infrastructure/drawer-production/engine.ts', "export const load = () => import('manifold-3d');");
});

test('code outside the layers is refused', () => {
  for (const file of ['run/run-state.ts', 'domain/unknown/rules.ts', 'components/Fold.tsx']) {
    const found = checkLayers({ [file]: '' });
    assert.equal(found.length, 1, `${file} is outside the layers: ${JSON.stringify(found)}`);
    assert.equal(found[0].file, file);
    assert.match(found[0].rule, /layer|context/i);
  }
});

test('type-only, re-export and dynamic imports count too, but comments do not', () => {
  const file = 'domain/solution-guide/solution.ts';
  const others = ['domain/maze-design/grid.ts'];
  const specifier = '../maze-design/grid.ts';
  for (const source of [
    `import type { Cell } from '${specifier}';`,
    `export { COLS } from '${specifier}';`,
    `export * from '${specifier}';`,
    `export const grid = () => import('${specifier}');`,
  ]) {
    assertRefused(file, source, specifier, /public face|index/i, others);
  }
  assertAllowed(file, `// import { COLS } from '${specifier}';\n/* export * from '${specifier}'; */\nexport const n = 1;`, others);
});

test('every proposed change runs the layer check', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const scripts: Record<string, string | undefined> = pkg.scripts ?? {};
  assert.equal(scripts['check:layers'], 'node tools/check-layers.ts', 'a check:layers script runs the layer check');
  assert.match(scripts.test ?? '', /\bnpm run check:layers\b/, 'npm test runs the layer check');
  const ci = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'ci.yml'), 'utf8');
  assert.match(ci, /^\s*-\s*run:\s*npm test\s*$/m, 'CI runs npm test');
});
