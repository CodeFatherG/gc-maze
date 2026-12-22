// Drawer Production: Make Drawer. Models the drawer for an accepted maze, writes its file and runs every
// fit test; the drawer is released only if all of them pass (BR-12). Frees every kernel object it makes.
import { buildDrawer, buildShell } from './drawer.js';
import { tileShell } from './collision.js';
import { runFitTests } from './fit-tests.js';
import { toBinaryStl } from './stl.js';
import { labelText } from './label.js';
import { dispose } from './scope.js';

const FAULTS = new Set(['no-pin']);

/** The fixed box, ready for fit tests. Build once and reuse for every drawer; dispose() when done. */
export function prepareBox(M, { pin = true } = {}) {
  const parts = buildShell(M, { pin });
  const tiles = tileShell(M, parts.shell);
  return {
    shell: parts.shell,
    tiles,
    dispose() {
      tiles.dispose();
      for (const part of Object.values(parts)) dispose(part);
    },
  };
}

/**
 * maze: an accepted maze from Maze Design. options: onPhase('modelling' | 'testing'); box from
 * prepareBox() to reuse; fault: 'no-pin' (test only: test the drawer in a box without its pin).
 * → { released: true, label, wallsBlocked, stl } | { released: false, label, failedTest }
 */
export function makeDrawer(M, maze, { onPhase = () => {}, box, fault } = {}) {
  if (fault !== undefined && !FAULTS.has(fault)) throw new Error(`unknown fault "${fault}"`);
  const label = labelText(maze.seed);
  const ownBox = fault === 'no-pin' ? prepareBox(M, { pin: false }) : box ? null : prepareBox(M);
  const useBox = ownBox ?? box;

  onPhase('modelling');
  const drawer = buildDrawer(M, maze);
  try {
    const stl = toBinaryStl(M, drawer, maze.seed);
    onPhase('testing');
    const result = runFitTests(M, { maze, drawer, shell: useBox.shell, stl }, { shellTiles: useBox.tiles });
    if (!result.passed) return { released: false, label, failedTest: result.failedTest };
    return { released: true, label, wallsBlocked: result.wallsBlocked, stl };
  } finally {
    dispose(drawer);
    ownBox?.dispose();
  }
}
