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
