// Runs maze requests off the page's main thread so the page stays responsive: the maze, then the drawer
// and its fit tests, then the files (drawer, solution sheet, and the zip holding both).
// The messages in and out are described in protocol.ts: a run request in; progress (throttled), the drawer
// phases, then the outcome out (plain data; file bytes are transferred).
import type { ManifoldToplevel } from 'manifold-3d';
import { requestMaze, type MazeAccepted, type MazeOutcome } from '../maze/maze.ts';
import { loadEngine } from '../drawer/engine.ts';
import { makeDrawer, prepareBox, type DrawerReleased, type FitTestFailed, type PreparedBox } from '../drawer/make-drawer.ts';
import { zipFiles } from '../download/zip.ts';
import { drawerFileName, bundleFileName, sheetFileName } from '../session/session.ts';
import { mapWalls } from '../solution/solution.ts';
import { sheetLayout } from '../solution/sheet.ts';
import { sheetPng } from '../solution/paint.ts';
import { serveRuns, send, type DrawerFile, type FileKind, type MazeAcceptedView, type RunOutcome, type RunPhase } from './protocol.ts';

const PROGRESS_EVERY_MS = 100;

// Warm up as soon as the worker starts: load the kernel and prepare the box, so the first run is quick.
// A failure here is silent; the next run tries again and reports it then.
let ready: Promise<{ M: ManifoldToplevel; box: PreparedBox }> | null = null;
function warmUp(): Promise<{ M: ManifoldToplevel; box: PreparedBox }> {
  if (!ready) {
    ready = loadEngine().then((M) => ({ M, box: prepareBox(M) }));
    ready.catch(() => {
      ready = null;
    });
  }
  return ready;
}
warmUp();

serveRuns(async (data) => {
  let last = performance.now();
  const onTry = (seed: number) => {
    const now = performance.now();
    if (now - last >= PROGRESS_EVERY_MS) {
      last = now;
      send({ type: 'progress', seed });
    }
  };
  // Anything that throws in an async handler never reaches the page's onerror, so every failure in a run
  // is answered here; otherwise the page would wait forever with Generate disabled.
  try {
    const { fault, ...request } = data;
    const outcome = requestMaze(request, { onTry });
    if (outcome.kind !== 'accepted') {
      send({ type: 'done', outcome: toPlain(outcome) });
      return;
    }
    const { M, box } = await warmUp();
    const onPhase = (phase: RunPhase) => send({ type: 'phase', phase });
    const drawer = makeDrawer(M, outcome.maze, { firstPullRequired: outcome.firstPullRequired, onPhase, box, fault });
    const { message, transfer } = await released(outcome, drawer);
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
): Promise<{ message: MazeAcceptedView; transfer: ArrayBuffer[] }> {
  const message: MazeAcceptedView = { ...acceptedView(outcome), label: drawer.label };
  if (!drawer.released) {
    message.drawer = { released: false, failedTest: drawer.failedTest };
    return { message, transfer: [] };
  }
  const seed = outcome.seedUsed;
  const stl: FileBytes = { kind: 'stl', name: drawerFileName(seed), bytes: drawer.stl };
  const png: FileBytes = { kind: 'png', name: sheetFileName(seed), bytes: await sheetPng(sheetLayout(outcome.maze, drawer.label)) };
  const zip: FileBytes = { kind: 'zip', name: bundleFileName(seed), bytes: zipFiles([stl, png].map(({ name, bytes }) => ({ name, bytes }))) };
  const files: DrawerFile[] = [zip, stl, png].map((f) => ({ ...f, bytes: f.bytes.buffer }));
  message.drawer = { released: true, wallsBlocked: drawer.wallsBlocked, firstPullTested: drawer.firstPullTested, files };
  return { message, transfer: files.map((f) => f.bytes) };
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
