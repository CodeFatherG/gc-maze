// Drawer Production: keeps the geometry kernel and the fixed box ready, so only the first drawer waits for them, and
// releases a drawer for an accepted maze only when every fit test passes.
import {
  makeDrawer, prepareBox, type DrawerReleased, type Fault, type FitTestFailed, type LabelStyle, type MazeForDrawer,
  type PreparedBox,
} from '../../domain/drawer-production/index.ts';
import { loadEngine } from '../../infrastructure/drawer-production/index.ts';

/** The loaded kernel, as infrastructure gives it. */
type Kernel = Awaited<ReturnType<typeof loadEngine>>;

let ready: Promise<{ M: Kernel; box: PreparedBox }> | null = null;

/** The kernel and the box, loaded once. A failure is forgotten, so the next call tries again. */
function kernelAndBox(): Promise<{ M: Kernel; box: PreparedBox }> {
  if (!ready) {
    ready = loadEngine().then((M) => ({ M, box: prepareBox(M) }));
    ready.catch(() => {
      ready = null;
    });
  }
  return ready;
}

/** Load the kernel and prepare the box ahead of the first drawer. */
export async function warmUpDrawers(): Promise<void> {
  await kernelAndBox();
}

export interface ReleaseOptions {
  labelStyle?: LabelStyle;
  onPhase?: (phase: 'modelling' | 'testing') => void;
  /** Test only: see `Fault`. */
  fault?: Fault;
}

/** Model the drawer for an accepted maze and run every fit test: Drawer Released, or Fit Test Failed. */
export async function releaseDrawer(maze: MazeForDrawer, { labelStyle, onPhase, fault }: ReleaseOptions = {}): Promise<DrawerReleased | FitTestFailed> {
  const { M, box } = await kernelAndBox();
  return makeDrawer(M, maze, { box, labelStyle, onPhase, fault });
}
