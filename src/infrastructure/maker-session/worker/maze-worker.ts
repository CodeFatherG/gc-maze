// Runs maze requests off the page's main thread so the page stays responsive: the maze, then the drawer
// and its fit tests, then the files (drawer and solution sheet).
// The messages in and out are described in protocol.ts: a run request in; the drawer phases, then the outcome out (plain data; file bytes are transferred).
import type { ManifoldToplevel } from 'manifold-3d';
import { prepareMazes, requestMaze, type MazeAccepted, type MazeOutcome } from '../../../domain/maze-design/maze.ts';
import { loadEngine } from '../../drawer-production/engine.ts';
import { DEFAULT_LABEL_STYLE, type LabelStyle } from '../../../domain/drawer-production/label.ts';
import { makeDrawer, prepareBox, type DrawerReleased, type FitTestFailed, type PreparedBox } from '../../../domain/drawer-production/make-drawer.ts';
import { sheetFileName } from '../../../domain/solution-guide/sheet.ts';
import { labelHasDots } from '../../../domain/drawer-production/label.ts';
import { mapWalls } from '../../../domain/solution-guide/solution.ts';
import { sheetLayout } from '../../../domain/solution-guide/sheet.ts';
import { sheetPng } from '../../solution-guide/paint.ts';
import { serveRuns, send } from './protocol.ts';
import type { FileKind, MazeAcceptedView, OfferedFile, RunOutcome, RunPhase } from '../../../domain/maker-session/index.ts';

// Warm up as soon as the worker starts, so the first run is quick: load the kernel and prepare the box, and while the
// kernel downloads, build what mazes are made from. A failure here is silent; the next run tries again and reports it then.
let ready: Promise<{ M: ManifoldToplevel; box: PreparedBox }> | null = null;
function loadKernel(): Promise<{ M: ManifoldToplevel; box: PreparedBox }> {
  if (!ready) {
    ready = loadEngine().then((M) => ({ M, box: prepareBox(M) }));
    ready.catch(() => {
      ready = null;
    });
  }
  return ready;
}
void loadKernel();
try {
  prepareMazes();
} catch {
  // The next run builds them again, and reports it if that fails too.
}

serveRuns(async (data) => {
  // Anything that throws in an async handler never reaches the page's onerror, so every failure in a run
  // is answered here; otherwise the page would wait forever with Generate disabled.
  try {
    const { fault, labelStyle = DEFAULT_LABEL_STYLE, ...request } = data;
    const outcome = requestMaze(request);
    if (outcome.kind !== 'accepted') {
      send({ type: 'done', outcome: toPlain(outcome) });
      return;
    }
    const { M, box } = await loadKernel();
    const onPhase = (phase: RunPhase) => send({ type: 'phase', phase });
    const drawer = makeDrawer(M, outcome.maze, { onPhase, box, fault, labelStyle });
    const { message, transfer } = await released(outcome, drawer, labelStyle);
    send({ type: 'done', outcome: message }, transfer);
  } catch {
    send({ type: 'done', outcome: { kind: 'error' } });
  }
});

/**
 * The accepted outcome with its drawer: the files when released, the failed test when not. The solution
 * sheet is made only for a released drawer, so it is blocked with it.
 */
async function released(
  outcome: MazeAccepted,
  drawer: DrawerReleased | FitTestFailed,
  labelStyle: LabelStyle,
): Promise<{ message: MazeAcceptedView; transfer: ArrayBuffer[] }> {
  const message: MazeAcceptedView = { ...acceptedView(outcome), label: drawer.label, labelStyle };
  if (!drawer.released) {
    message.drawer = { released: false, failedTest: drawer.failedTest };
    return { message, transfer: [] };
  }
  const seed = outcome.seedUsed;
  const stl: FileBytes = { kind: 'stl', name: drawer.fileName, bytes: drawer.stl };
  const png: FileBytes = { kind: 'png', name: sheetFileName(seed), bytes: await sheetPng(sheetLayout(outcome.maze, { text: drawer.label, dots: labelHasDots(labelStyle) })) };
  const [file, sheet]: OfferedFile[] = [stl, png].map((f) => ({ ...f, bytes: f.bytes.buffer }));
  message.drawer = { released: true, wallsBlocked: drawer.wallsBlocked, file };
  message.sheet = { file: sheet };
  return { message, transfer: [file.bytes, sheet.bytes] };
}

/** A file's bytes before they are handed to the page. */
interface FileBytes {
  kind: FileKind;
  name: string;
  bytes: Uint8Array<ArrayBuffer>;
}

/** Outcomes carry the maze (with its isOpen function); send only what the page shows, map included. */
function toPlain(outcome: MazeOutcome): RunOutcome {
  return outcome.kind === 'accepted' ? acceptedView(outcome) : { ...outcome };
}

function acceptedView(outcome: MazeAccepted): MazeAcceptedView {
  const { maze, ...rest } = outcome;
  return {
    ...rest,
    exitCol: maze.exitCol,
    moveSequence: maze.moveSequence,
    stats: { ...maze.stats },
    map: { walls: mapWalls(maze.isOpen, maze.exitCol), route: maze.route.map(([c, r]) => [c, r]), exitCol: maze.exitCol },
  };
}
