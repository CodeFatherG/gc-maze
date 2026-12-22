// Runs maze requests off the page's main thread so the page stays responsive: the maze, then the drawer
// and its fit tests, then the files (drawer, solution sheet, and the zip holding both).
// In:  { seed: number, search: boolean, fault?: 'no-pin' }  (fault is test-only; the page never sends it)
// Out: { type: 'progress', seed } (throttled) · { type: 'phase', phase: 'modelling' | 'testing' }
//      … then { type: 'done', outcome } (plain data; file bytes are transferred)
import { requestMaze } from '../../site/maze/maze.js';
import { loadEngine } from '../../site/drawer/engine.js';
import { makeDrawer, prepareBox } from '../../site/drawer/make-drawer.js';
import { zipFiles } from '../../site/download/zip.js';
import { drawerFileName, bundleFileName, sheetFileName } from '../../site/session/session.js';
import { mapWalls } from '../../site/solution/solution.js';
import { sheetLayout } from '../../site/solution/sheet.js';
import { sheetPng } from '../../site/solution/paint.js';

const PROGRESS_EVERY_MS = 100;

// Warm up as soon as the worker starts: load the kernel and prepare the box, so the first run is quick.
// A failure here is silent; the next run tries again and reports it then.
let ready = null;
function warmUp() {
  if (!ready) {
    ready = loadEngine().then((M) => ({ M, box: prepareBox(M) }));
    ready.catch(() => {
      ready = null;
    });
  }
  return ready;
}
warmUp();

self.onmessage = async ({ data }) => {
  let last = performance.now();
  const onTry = (seed) => {
    const now = performance.now();
    if (now - last >= PROGRESS_EVERY_MS) {
      last = now;
      self.postMessage({ type: 'progress', seed });
    }
  };
  // Anything that throws in an async handler never reaches the page's onerror, so every failure in a run
  // is answered here; otherwise the page would wait forever with Generate disabled.
  try {
    const outcome = requestMaze({ seed: data.seed, search: data.search }, { onTry });
    if (outcome.kind !== 'accepted') {
      self.postMessage({ type: 'done', outcome: toPlain(outcome) });
      return;
    }
    const { M, box } = await warmUp();
    const onPhase = (phase) => self.postMessage({ type: 'phase', phase });
    const drawer = makeDrawer(M, outcome.maze, { onPhase, box, fault: data.fault });
    const { message, transfer } = await released(outcome, drawer);
    self.postMessage({ type: 'done', outcome: message }, transfer);
  } catch {
    self.postMessage({ type: 'done', outcome: { kind: 'error' } });
  }
};

/**
 * The accepted outcome with its drawer: the files when released, the failed test when not. The solution
 * sheet is made only for a released drawer, so it is blocked with it.
 */
async function released(outcome, drawer) {
  const message = { ...toPlain(outcome), label: drawer.label };
  if (!drawer.released) {
    message.drawer = { released: false, failedTest: drawer.failedTest };
    return { message, transfer: [] };
  }
  const seed = outcome.seedUsed;
  const stl = { kind: 'stl', name: drawerFileName(seed), bytes: drawer.stl };
  const png = { kind: 'png', name: sheetFileName(seed), bytes: await sheetPng(sheetLayout(outcome.maze, drawer.label)) };
  const zip = { kind: 'zip', name: bundleFileName(seed), bytes: zipFiles([stl, png].map(({ name, bytes }) => ({ name, bytes }))) };
  const files = [zip, stl, png].map((f) => ({ ...f, bytes: f.bytes.buffer }));
  message.drawer = { released: true, wallsBlocked: drawer.wallsBlocked, files };
  return { message, transfer: files.map((f) => f.bytes) };
}

/** Outcomes carry the maze (with its isOpen function); send only what the page shows, map included. */
function toPlain(outcome) {
  const { maze, ...rest } = outcome;
  if (!maze) return rest;
  return {
    ...rest,
    exitCol: maze.exitCol,
    moveSequence: maze.moveSequence,
    stats: { ...maze.stats },
    map: { walls: mapWalls(maze.isOpen, maze.exitCol), route: maze.route.map(([c, r]) => [c, r]), exitCol: maze.exitCol },
  };
}
