// Drawer Production: Make Drawer. Models the drawer for an accepted maze, writes its file and runs every
// fit test; the drawer is released only if all of them pass (BR-12). Frees every kernel object it makes.
import type { ManifoldToplevel, Manifold } from 'manifold-3d';
import { buildDrawer, buildShell, type MazeForDrawer } from './drawer.ts';
import { tileShell, type ShellTiles } from './collision.ts';
import { runFitTests, type FitTestName } from './fit-tests.ts';
import { toBinaryStl } from './stl.ts';
import { labelText, type LabelStyle } from './label.ts';
import { dispose } from './scope.ts';

/** The drawer file Drawer Production publishes, named after the seed used (BR-18), so anyone can tell its maze. */
export const drawerFileName = (seed: number): string => `3_Card_drawer_seed${seed}.stl`;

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
  stl: Uint8Array<ArrayBuffer>;
  /** The name the drawer file is published under. */
  fileName: string;
}
/** Fit Test Failed: the drawer is not released; names the first test it failed. */
export interface FitTestFailed {
  released: false;
  label: string;
  failedTest: FitTestName;
}

export interface MakeDrawerOptions {
  onPhase?: (phase: 'modelling' | 'testing') => void;
  box?: PreparedBox;
  fault?: Fault;
  /** How the seed is engraved: binary dots when left out. */
  labelStyle?: LabelStyle;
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
 * maze: an accepted maze from Maze Design. options: onPhase('modelling' | 'testing'); box from
 * prepareBox() to reuse; fault: 'no-pin' (test only: test the drawer in a box without its pin); labelStyle.
 * → { released: true, label, wallsBlocked, stl, fileName } | { released: false, label, failedTest }
 */
export function makeDrawer(
  M: ManifoldToplevel,
  maze: MazeForDrawer,
  { onPhase = () => {}, box, fault, labelStyle }: MakeDrawerOptions = {},
): DrawerReleased | FitTestFailed {
  if (fault !== undefined && !FAULTS.has(fault)) throw new Error(`unknown fault "${fault}"`);
  const label = labelText(maze.seed, labelStyle);
  const ownBox = fault === 'no-pin' ? prepareBox(M, { pin: false }) : box ? null : prepareBox(M);
  const useBox = ownBox ?? box;
  if (!useBox) throw new Error('no box'); // unreachable: a box is made whenever none is given

  onPhase('modelling');
  const drawer = buildDrawer(M, maze, labelStyle);
  try {
    const stl = toBinaryStl(M, drawer, maze.seed);
    onPhase('testing');
    const result = runFitTests(M, { maze, drawer, shell: useBox.shell, stl }, { shellTiles: useBox.tiles });
    if (!result.passed) return { released: false, label, failedTest: result.failedTest };
    return { released: true, label, wallsBlocked: result.wallsBlocked, stl, fileName: drawerFileName(maze.seed) };
  } finally {
    dispose(drawer);
    ownBox?.dispose();
  }
}
