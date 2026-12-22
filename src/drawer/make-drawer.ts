// Drawer Production: Make Drawer. Models the drawer for an accepted maze, writes its file and runs every
// fit test; the drawer is released only if all of them pass (BR-12). Frees every kernel object it makes.
import type { ManifoldToplevel, Manifold } from 'manifold-3d';
import { buildDrawer, buildShell, type MazeForDrawer } from './drawer.ts';
import { tileShell, type ShellTiles } from './collision.ts';
import { runFitTests, type FitTestName } from './fit-tests.ts';
import { toBinaryStl } from './stl.ts';
import { labelText } from './label.ts';
import { dispose } from './scope.ts';

/** Test only: test the drawer in a box without its pin, to prove the fit tests notice. */
export type Fault = 'no-pin';
const FAULTS = new Set<string>(['no-pin']);

/** The fixed box, cut into tiles for the fit tests. */
export interface PreparedBox {
  shell: Manifold;
  tiles: ShellTiles;
  dispose(): void;
}

/** Drawer Released: every fit test passed, so the drawer's file may be downloaded. */
export interface DrawerReleased {
  released: true;
  label: string;
  wallsBlocked: number;
  /** Whether First pull clear was one of the tests it passed. */
  firstPullTested: boolean;
  stl: Uint8Array<ArrayBuffer>;
}
/** Fit Test Failed: the drawer is not released; names the first test it failed. */
export interface FitTestFailed {
  released: false;
  label: string;
  failedTest: FitTestName;
}

export interface MakeDrawerOptions {
  /** Whether the drawer must pass First pull clear: only when the Maker asked for a first pull. Always said. */
  firstPullRequired: boolean;
  onPhase?: (phase: 'modelling' | 'testing') => void;
  box?: PreparedBox;
  fault?: Fault;
}

/** The fixed box, ready for fit tests. Build once and reuse for every drawer; dispose() when done. */
export function prepareBox(M: ManifoldToplevel, { pin = true }: { pin?: boolean } = {}): PreparedBox {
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
 * maze: an accepted maze from Maze Design. options: firstPullRequired; onPhase('modelling' | 'testing'); box from
 * prepareBox() to reuse; fault: 'no-pin' (test only: test the drawer in a box without its pin).
 * → { released: true, label, wallsBlocked, firstPullTested, stl } | { released: false, label, failedTest }
 */
export function makeDrawer(
  M: ManifoldToplevel,
  maze: MazeForDrawer,
  { firstPullRequired, onPhase = () => {}, box, fault }: MakeDrawerOptions,
): DrawerReleased | FitTestFailed {
  if (fault !== undefined && !FAULTS.has(fault)) throw new Error(`unknown fault "${fault}"`);
  const label = labelText(maze.seed);
  const ownBox = fault === 'no-pin' ? prepareBox(M, { pin: false }) : box ? null : prepareBox(M);
  const useBox = ownBox ?? box;
  if (!useBox) throw new Error('no box'); // unreachable: a box is made whenever none is given

  onPhase('modelling');
  const drawer = buildDrawer(M, maze);
  try {
    const stl = toBinaryStl(M, drawer, maze.seed);
    onPhase('testing');
    const result = runFitTests(M, { maze, drawer, shell: useBox.shell, stl }, { shellTiles: useBox.tiles, firstPullRequired });
    if (!result.passed) return { released: false, label, failedTest: result.failedTest };
    return { released: true, label, wallsBlocked: result.wallsBlocked, firstPullTested: firstPullRequired, stl };
  } finally {
    dispose(drawer);
    ownBox?.dispose();
  }
}
