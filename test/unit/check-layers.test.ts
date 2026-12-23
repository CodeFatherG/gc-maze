// How the layer check reads source: it must find every import the bundler would follow, and nothing else, or it
// would either let a crossing through or refuse code that keeps to its bounds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkLayers } from '../../tools/check-layers.ts';

const refusedImports = (file: string, source: string) => checkLayers({ [file]: source }).map((v) => v.imports);

test('an import spread over several lines is still read', () => {
  const source = "import {\n  COLS,\n  ROWS,\n} from '../maze-design/grid.ts';\n";
  assert.deepEqual(refusedImports('domain/solution-guide/solution.ts', source), ['../maze-design/grid.ts']);
});

test('slashes inside strings are not taken for comments', () => {
  const source = "const url = 'https://example.org/';\nimport { COLS } from '../maze-design/grid.ts';\n";
  assert.deepEqual(refusedImports('domain/solution-guide/solution.ts', source), ['../maze-design/grid.ts']);
});

test('text that only mentions an import is not an import', () => {
  const source = "export const hint = 'import x from \"../maze-design/grid.ts\"';\n";
  assert.deepEqual(refusedImports('domain/solution-guide/solution.ts', source), []);
});

test('page components and folders resolve like any other file', () => {
  assert.deepEqual(refusedImports('presentation/components/CheckStep.tsx', "import MazeMap from './MazeMap.tsx';"), []);
  assert.deepEqual(refusedImports('presentation/hooks/useMazeRun.ts', "import x from '../../domain/drawer-production/index.ts';"), [
    '../../domain/drawer-production/index.ts',
  ]);
});

test("an import that leaves the site's code is refused", () => {
  assert.deepEqual(refusedImports('domain/maze-design/maze.ts', "import x from '../../../test/support/serve.ts';"), [
    '../../../test/support/serve.ts',
  ]);
});

test("an apostrophe in page text or a quote in a pattern hides no later import", () => {
  const jsx = "const Note = () => <p>Don't press twice</p>;\nexport const load = () => import('../domain/drawer-production/index.ts');\n";
  assert.deepEqual(refusedImports('presentation/Note.tsx', jsx), ['../domain/drawer-production/index.ts']);
  const pattern = "const quote = /'/g;\nexport { COLS } from '../maze-design/grid.ts';\n";
  assert.deepEqual(refusedImports('domain/solution-guide/solution.ts', pattern), ['../maze-design/grid.ts']);
});

test('an import inside a template interpolation is still read', () => {
  const source = "export const cols = `${(await import('../maze-design/grid.ts')).COLS}`;\n";
  assert.deepEqual(refusedImports('domain/solution-guide/probe.ts', source), ['../maze-design/grid.ts']);
});

test('a slash and star inside a pattern do not open a comment', () => {
  const source = "const slashOrStar = /[/*]/;\nimport { COLS } from '../maze-design/grid.ts';\n";
  assert.deepEqual(refusedImports('domain/solution-guide/probe.ts', source), ['../maze-design/grid.ts']);
});

test('dynamic imports are read however the module name is written', () => {
  for (const call of [
    'import(`../maze-design/grid.ts`)',
    "import('../maze-design/grid.ts',)",
    "import('../maze-design/grid.ts', { with: { type: 'json' } })",
    'import(\n  "../maze-design/grid.ts"\n)',
  ]) {
    assert.deepEqual(refusedImports('domain/solution-guide/probe.ts', `export const load = () => ${call};\n`), ['../maze-design/grid.ts'], call);
  }
});

test('division is not taken for a pattern', () => {
  const source = "const half = width / 2; const third = width / 3;\nimport { COLS } from '../maze-design/grid.ts';\n";
  assert.deepEqual(refusedImports('domain/solution-guide/probe.ts', source), ['../maze-design/grid.ts']);
});

test('a template that only mentions an import is not an import', () => {
  const source = "export const hint = `import { COLS } from '../maze-design/grid.ts'`;\n";
  assert.deepEqual(refusedImports('domain/solution-guide/probe.ts', source), []);
});

test('closing and self-closing tags in page code hide no later import on the same line', () => {
  const closing = "export const N = () => <p><b>hi</b>{go(() => import('../domain/drawer-production/index.ts'))}</p>;\n";
  assert.deepEqual(refusedImports('presentation/N.tsx', closing), ['../domain/drawer-production/index.ts']);
  const selfClosing = "export const M = () => <><X a={1} /><Y b={import('../domain/maze-design/index.ts')} /></>;\n";
  assert.deepEqual(refusedImports('presentation/M.tsx', selfClosing), ['../domain/maze-design/index.ts']);
});

test('a pattern that is the body of an arrow function opens no comment', () => {
  const source = "const trim = (p: string) => /\\/*$/.test(p);\nimport { COLS } from '../maze-design/grid.ts';\n";
  assert.deepEqual(refusedImports('domain/solution-guide/probe.ts', source), ['../maze-design/grid.ts']);
});

test('an apostrophe in page text hides no import later on the same line', () => {
  const source = "export const Note = () => <p>Don't <button onClick={() => import('../domain/drawer-production/index.ts')}>Load</button></p>;\n";
  assert.deepEqual(refusedImports('presentation/Note.tsx', source), ['../domain/drawer-production/index.ts']);
  const after = "export const Seed = () => <p>{seed}'s maze <button onClick={() => import('../domain/drawer-production/index.ts')} /></p>;\n";
  assert.deepEqual(refusedImports('presentation/Seed.tsx', after), ['../domain/drawer-production/index.ts']);
});

test("a dynamic import whose module the check can't read is refused", () => {
  for (const call of [
    "import('../maze-design/' + 'grid.ts')", "import(('../maze-design/grid.ts'))", "import('../maze-design/grid.ts' as const)",
    'import(where)', 'import(`../maze-design/${where}.ts`)',
  ]) {
    const found = checkLayers({ 'domain/solution-guide/probe.ts': `export const load = (where: string) => ${call};\n` });
    assert.equal(found.length, 1, `${call}: ${JSON.stringify(found)}`);
    assert.match(found[0].rule, /plain string|read/i, call);
  }
  assert.deepEqual(refusedImports('infrastructure/drawer-production/engine.ts', "export const load = () => import('manifold-3d');"), []);
});
