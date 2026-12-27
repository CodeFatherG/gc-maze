// Drawer Production: keeps the geometry kernel and the fixed boxes ready, so only the first drawer waits for them, and
// releases a drawer for an accepted maze only when every fit test passes.
import {
  makeDrawer, prepareBox, type DrawerReleased, type Fault, type FitTestFailed, type LabelStyle, type MazeForDrawer,
  type PreparedBox,
} from '../../domain/drawer-production/index.ts';
import { DEFAULT_KIND, type MazeKind } from '../../domain/maze-design/index.ts';
import { loadEngine } from '../../infrastructure/drawer-production/index.ts';

/** The loaded kernel, as infrastructure gives it. */
type Kernel = Awaited<ReturnType<typeof loadEngine>>;

let loading: Promise<Kernel> | null = null;
const boxes: Partial<Record<MazeKind, PreparedBox>> = {};

/** The kernel, loaded once, and the box for a kind of maze, made on first use. A failure is forgotten, so the next call tries again. */
async function kernelAndBox(mazeKind: MazeKind): Promise<{ M: Kernel; box: PreparedBox }> {
  if (!loading) {
    loading = loadEngine();
    loading.catch(() => {
      loading = null;
    });
  }
  const M = await loading;
  return { M, box: (boxes[mazeKind] ??= prepareBox(M, { mazeKind })) };
}

/** Load the kernel and prepare the box for the usual kind of maze ahead of the first drawer. */
export async function warmUpDrawers(): Promise<void> {
  await kernelAndBox(DEFAULT_KIND);
}

export interface ReleaseOptions {
  labelStyle?: LabelStyle;
  onPhase?: (phase: 'modelling' | 'testing') => void;
  /** Test only: see `Fault`. */
  fault?: Fault;
}

/** Model the drawer for an accepted maze and run every fit test: Drawer Released, or Fit Test Failed. */
export async function releaseDrawer(maze: MazeForDrawer, { labelStyle, onPhase, fault }: ReleaseOptions = {}): Promise<DrawerReleased | FitTestFailed> {
  const { M, box } = await kernelAndBox(maze.mazeKind);
  return makeDrawer(M, maze, { box, labelStyle, onPhase, fault });
}
